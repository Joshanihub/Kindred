'use client';

// Real-time WebSocket management for mentor chat, crisis alerts, live updates

type RealtimeCallback = (data: unknown) => void;
type RealtimeEventType =
  | 'mentor:message'
  | 'crisis:alert'
  | 'supply:match'
  | 'family:found'
  | 'mentor:available'
  | 'organization:update';

class RealtimeManager {
  private ws: WebSocket | null = null;
  private url: string;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private listeners: Map<RealtimeEventType, Set<RealtimeCallback>> = new Map();
  private messageQueue: string[] = [];
  private isConnected = false;

  constructor(url: string) {
    this.url = url;
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        // Use HTTP fallback if WebSocket not available
        const protocol = this.url.startsWith('https') ? 'wss' : 'ws';
        const wsUrl = this.url.replace(/^https?:/, protocol + ':');

        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
          this.isConnected = true;
          this.reconnectAttempts = 0;
          this.flushMessageQueue();
          resolve();
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event.data);
        };

        this.ws.onerror = (error) => {
          console.error('[Realtime] WebSocket error:', error);
          this.isConnected = false;
          reject(error);
        };

        this.ws.onclose = () => {
          this.isConnected = false;
          this.attemptReconnect();
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  private handleMessage(data: string) {
    try {
      const message: unknown = JSON.parse(data)
      if (!message || typeof message !== 'object' || !('type' in message) || !('payload' in message)) return
      const { type, payload } = message
      if (typeof type !== 'string' || !this.isRealtimeEventType(type)) return

      if (this.listeners.has(type)) {
        this.listeners.get(type)?.forEach(callback => {
          try {
            callback(payload);
          } catch (error) {
            console.error(`[Realtime] Error in callback for ${type}:`, error);
          }
        });
      }
    } catch (error) {
      console.error('[Realtime] Failed to parse message:', error);
    }
  }

  on(eventType: RealtimeEventType, callback: RealtimeCallback) {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    this.listeners.get(eventType)?.add(callback);

    return () => {
      this.listeners.get(eventType)?.delete(callback);
    };
  }

  emit(eventType: RealtimeEventType, data: unknown) {
    const message = JSON.stringify({ type: eventType, payload: data });

    if (this.isConnected && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(message);
    } else {
      this.messageQueue.push(message);
    }
  }

  private isRealtimeEventType(value: string): value is RealtimeEventType {
    return [
      'mentor:message',
      'crisis:alert',
      'supply:match',
      'family:found',
      'mentor:available',
      'organization:update',
    ].includes(value);
  }

  private flushMessageQueue() {
    while (this.messageQueue.length > 0 && this.isConnected) {
      const message = this.messageQueue.shift();
      if (message !== undefined && this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(message);
      } else if (message !== undefined) {
        this.messageQueue.unshift(message);
        break;
      }
    }
  }

  private attemptReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
      console.log(`[Realtime] Reconnecting in ${delay}ms...`);

      setTimeout(() => {
        this.connect().catch(error => {
          console.error('[Realtime] Reconnection failed:', error);
        });
      }, delay);
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
    }
  }

  isConnectedStatus(): boolean {
    return this.isConnected;
  }
}

// Singleton instance
let realtimeInstance: RealtimeManager | null = null;

export function getRealtimeClient(url?: string): RealtimeManager {
  if (!realtimeInstance) {
    const wsUrl = url || process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3001';
    realtimeInstance = new RealtimeManager(wsUrl);
  }
  return realtimeInstance;
}
