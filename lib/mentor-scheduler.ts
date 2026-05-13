// Advanced mentor scheduling and queue management

export interface MentorSession {
  id: string;
  mentorId: string;
  userId: string;
  startTime: Date;
  endTime: Date;
  expertise: string;
  status: 'scheduled' | 'in-progress' | 'completed' | 'cancelled';
  isCrisis?: boolean;
}

export interface MentorQueue {
  id: string;
  userId: string;
  expertise: string;
  language: string;
  isCrisis: boolean;
  joinedAt: Date;
  estimatedWaitTime: number; // in minutes
  position: number;
}

export interface MentorAvailability {
  mentorId: string;
  dayOfWeek: number; // 0-6
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  timezone: string;
  isAvailable: boolean;
}

class MentorScheduler {
  private queues: Map<string, MentorQueue[]> = new Map();
  private sessions: Map<string, MentorSession[]> = new Map();

  // Add user to queue
  addToQueue(queueKey: string, user: Omit<MentorQueue, 'position' | 'joinedAt'>): MentorQueue {
    if (!this.queues.has(queueKey)) {
      this.queues.set(queueKey, []);
    }

    const queue = this.queues.get(queueKey)!;
    const position = queue.length + 1;
    const queueItem: MentorQueue = {
      ...user,
      id: this.generateId(),
      joinedAt: new Date(),
      position,
      estimatedWaitTime: this.calculateWaitTime(queue.length),
    };

    queue.push(queueItem);
    return queueItem;
  }

  // Get queue position
  getQueuePosition(queueKey: string, userId: string): MentorQueue | null {
    const queue = this.queues.get(queueKey);
    return queue?.find(item => item.userId === userId) || null;
  }

  // Assign mentor to next user in queue
  assignMentor(queueKey: string, mentorId: string, sessionDuration: number = 30): MentorSession | null {
    const queue = this.queues.get(queueKey);
    if (!queue || queue.length === 0) return null;

    const nextUser = queue.shift()!;
    const now = new Date();
    const sessionStart = new Date(now.getTime() + 5 * 60000); // Start in 5 minutes
    const sessionEnd = new Date(sessionStart.getTime() + sessionDuration * 60000);

    const session: MentorSession = {
      id: this.generateId(),
      mentorId,
      userId: nextUser.userId,
      startTime: sessionStart,
      endTime: sessionEnd,
      expertise: nextUser.expertise,
      status: 'scheduled',
      isCrisis: nextUser.isCrisis,
    };

    const mentorKey = `mentor-${mentorId}`;
    if (!this.sessions.has(mentorKey)) {
      this.sessions.set(mentorKey, []);
    }
    this.sessions.get(mentorKey)!.push(session);

    // Update queue positions
    queue.forEach((item, index) => {
      item.position = index + 1;
      item.estimatedWaitTime = this.calculateWaitTime(index);
    });

    return session;
  }

  // Get mentor's upcoming sessions
  getMentorSessions(mentorId: string): MentorSession[] {
    const key = `mentor-${mentorId}`;
    const sessions = this.sessions.get(key) || [];
    return sessions.filter(s => s.status !== 'cancelled').sort(
      (a, b) => a.startTime.getTime() - b.startTime.getTime()
    );
  }

  // Check mentor availability
  isMentorAvailable(
    mentorId: string,
    startTime: Date,
    duration: number = 30
  ): boolean {
    const sessions = this.getMentorSessions(mentorId);
    const endTime = new Date(startTime.getTime() + duration * 60000);

    return !sessions.some(session => {
      if (session.status === 'cancelled') return false;
      return (
        (startTime < session.endTime && endTime > session.startTime)
      );
    });
  }

  // Cancel session
  cancelSession(sessionId: string): boolean {
    for (const sessions of this.sessions.values()) {
      const session = sessions.find(s => s.id === sessionId);
      if (session) {
        session.status = 'cancelled';
        return true;
      }
    }
    return false;
  }

  // Get crisis queue (priority queue)
  getCrisisQueue(): MentorQueue[] {
    const crisisQueues: MentorQueue[] = [];
    for (const [, queue] of this.queues) {
      crisisQueues.push(...queue.filter(item => item.isCrisis));
    }
    return crisisQueues.sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime());
  }

  // Calculate estimated wait time based on queue length
  private calculateWaitTime(queueLength: number): number {
    const avgSessionDuration = 30; // minutes
    const availableMentors = 10; // This should come from database
    const mentorsPerQueue = Math.ceil(queueLength / availableMentors);
    return Math.max(5, mentorsPerQueue * avgSessionDuration);
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Get queue stats
  getQueueStats(queueKey: string) {
    const queue = this.queues.get(queueKey) || [];
    return {
      totalInQueue: queue.length,
      averageWaitTime: queue.length > 0 ? Math.round(queue.reduce((sum, item) => sum + item.estimatedWaitTime, 0) / queue.length) : 0,
      crisisCount: queue.filter(item => item.isCrisis).length,
    };
  }
}

export const mentorScheduler = new MentorScheduler();
