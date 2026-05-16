'use client';

// Push notification management for crisis alerts and mentor availability

interface NotificationPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  requireInteraction?: boolean;
  actions?: NotificationAction[];
  data?: Record<string, any>;
}

interface NotificationAction {
  action: string;
  title: string;
  icon?: string;
}

class PushNotificationManager {
  private serviceWorkerRegistration: ServiceWorkerRegistration | null = null;

  async init(): Promise<boolean> {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      console.warn('Push notifications not supported');
      return false;
    }

    try {
      this.serviceWorkerRegistration = await navigator.serviceWorker.register('/sw.js');
      return true;
    } catch (error) {
      console.error('Failed to register service worker:', error);
      return false;
    }
  }

  async requestPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      return 'denied';
    }

    if (Notification.permission === 'granted') {
      return 'granted';
    }

    if (Notification.permission !== 'denied') {
      return Notification.requestPermission();
    }

    return 'denied';
  }

  async sendNotification(payload: NotificationPayload): Promise<void> {
    const permission = Notification.permission;

    if (permission !== 'granted') {
      const newPermission = await this.requestPermission();
      if (newPermission !== 'granted') {
        return;
      }
    }

    if (this.serviceWorkerRegistration) {
      const options = {
          body: payload.body,
          icon: payload.icon || '/icon.png',
          badge: payload.badge || '/badge.png',
          tag: payload.tag || 'accord-notification',
          requireInteraction: payload.requireInteraction ?? false,
          actions: payload.actions,
          data: payload.data,
        } as NotificationOptions;

      await this.serviceWorkerRegistration.showNotification(payload.title, options);
    } else {
      new Notification(payload.title, {
        body: payload.body,
        icon: payload.icon,
      });
    }
  }

  async subscribeToPushNotifications(vapidPublicKey: string): Promise<PushSubscription | null> {
    if (!this.serviceWorkerRegistration) {
      return null;
    }

    try {
      const subscription = await this.serviceWorkerRegistration.pushManager.getSubscription();
      if (subscription) {
        return subscription;
      }

      return await this.serviceWorkerRegistration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlBase64ToUint8Array(vapidPublicKey),
      });
    } catch (error) {
      console.error('Failed to subscribe to push notifications:', error);
      return null;
    }
  }

  async unsubscribeFromPushNotifications(): Promise<void> {
    if (!this.serviceWorkerRegistration) {
      return;
    }

    try {
      const subscription = await this.serviceWorkerRegistration.pushManager.getSubscription();
      if (subscription) {
        await subscription.unsubscribe();
      }
    } catch (error) {
      console.error('Failed to unsubscribe from push notifications:', error);
    }
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding)
      .replace(/\-/g, '+')
      .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }

    return outputArray;
  }
}

export const pushNotifications = new PushNotificationManager();

// Crisis alert notifications
export async function sendCrisisAlert(crisisInfo: {
  title: string;
  severity: 'red' | 'yellow' | 'blue';
  location: string;
  description: string;
  crisisId: string;
}): Promise<void> {
  const severityIcons = {
    red: '/icons/crisis-red.png',
    yellow: '/icons/crisis-yellow.png',
    blue: '/icons/crisis-blue.png',
  };

  await pushNotifications.sendNotification({
    title: `CRISIS ALERT: ${crisisInfo.title}`,
    body: `${crisisInfo.location} - ${crisisInfo.description}`,
    icon: severityIcons[crisisInfo.severity],
    tag: `crisis-${crisisInfo.crisisId}`,
    requireInteraction: crisisInfo.severity === 'red',
    data: {
      type: 'crisis',
      crisisId: crisisInfo.crisisId,
      severity: crisisInfo.severity,
    },
  });
}

// Mentor availability notifications
export async function sendMentorAvailableNotification(mentorInfo: {
  mentorName: string;
  expertise: string;
  languages: string[];
}): Promise<void> {
  await pushNotifications.sendNotification({
    title: `Expert Available: ${mentorInfo.mentorName}`,
    body: `${mentorInfo.expertise} • ${mentorInfo.languages.join(', ')}`,
    tag: 'mentor-available',
    data: {
      type: 'mentor-available',
    },
  });
}

// Supply match notifications
export async function sendSupplyMatchNotification(supplyInfo: {
  supplyType: string;
  quantity: string;
  location: string;
  matchId: string;
}): Promise<void> {
  await pushNotifications.sendNotification({
    title: `Supply Match Found`,
    body: `${supplyInfo.quantity} ${supplyInfo.supplyType} available in ${supplyInfo.location}`,
    tag: `supply-match-${supplyInfo.matchId}`,
    data: {
      type: 'supply-match',
      matchId: supplyInfo.matchId,
    },
  });
}
