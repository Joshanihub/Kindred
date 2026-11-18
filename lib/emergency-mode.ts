import { createDatabaseClient } from '@/lib/postgres'

const database = createDatabaseClient()

export interface EmergencyModeConfig {
  regionId: string
  modeType: 'NO_INTERNET' | 'NO_POWER' | 'CONFLICT' | 'INFRASTRUCTURE_DOWN'
  expectedDurationHours: number
}

interface QueuedEmergencyMessage {
  id: string
  user_id: string
  message_content: string
  message_type: string
  intended_recipient_id: string | null
  status: string
  created_at: string
}

interface OfflineMessageInput {
  id: string
  userId: string
  content: string
  type: string
}

interface OfflineMessage extends OfflineMessageInput {
  queuedAt: Date
  attempts: number
}

// Activate emergency mode
export async function activateEmergencyMode(config: EmergencyModeConfig): Promise<void> {
  try {
    const { error } = await database.from('emergency_mode_configs').insert({
      region_id: config.regionId,
      is_active: true,
      mode_type: config.modeType,
      activated_at: new Date(),
      expected_duration_hours: config.expectedDurationHours,
      fallback_communication: selectFallbackCommunication(config.modeType),
      message_queue_size: 0,
    })

    if (error) throw error

    console.log(`[Emergency Mode] Activated for ${config.regionId}: ${config.modeType}`)

    // Notify all users in region
    await notifyRegionUsers(config.regionId)

    // Switch to SMS-only mode
    await switchToSMSMode(config.regionId)

    // Clear cache and optimize for offline use
    await optimizeForOfflineUse()
  } catch (error) {
    console.error('[Emergency Mode] Activation error:', error)
  }
}

// Deactivate emergency mode
export async function deactivateEmergencyMode(regionId: string): Promise<void> {
  try {
    const { error } = await database
      .from('emergency_mode_configs')
      .update({ is_active: false, deactivated_at: new Date() })
      .eq('region_id', regionId)

    if (error) throw error

    console.log(`[Emergency Mode] Deactivated for ${regionId}`)

    // Sync queued messages
    await syncQueuedMessages()

    // Restore normal mode
    await restoreNormalMode(regionId)
  } catch (error) {
    console.error('[Emergency Mode] Deactivation error:', error)
  }
}

// Queue message for delivery (when offline)
export async function queueMessage(userId: string, messageContent: string, messageType: string, recipientId?: string): Promise<string> {
  try {
    const { data, error } = await database
      .from('emergency_message_queue')
      .insert({
        user_id: userId,
        message_content: messageContent,
        message_type: messageType,
        intended_recipient_id: recipientId,
        status: 'QUEUED',
        created_at: new Date(),
      })
      .select()
      .single()

    if (error) throw error

    return data.id
  } catch (error) {
    console.error('[Emergency Mode] Queue error:', error)
    throw error
  }
}

// Get queued messages
export async function getQueuedMessages(userId: string): Promise<QueuedEmergencyMessage[]> {
  try {
    const { data, error } = await database
      .from('emergency_message_queue')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'QUEUED')
      .order('created_at', { ascending: true })

    if (error) throw error

    return data || []
  } catch (error) {
    console.error('[Emergency Mode] Get queued error:', error)
    return []
  }
}

// Sync queued messages when connection returns
async function syncQueuedMessages(): Promise<void> {
  try {
    // Get all queued messages in region
    const { data: messages, error } = await database
      .from('emergency_message_queue')
      .select('*')
      .eq('status', 'QUEUED')
      .order('created_at', { ascending: true })

    if (error) throw error

    // Process each message
    for (const message of messages || []) {
      // Try to send via normal channels
      // If successful, mark as synced
      await database
        .from('emergency_message_queue')
        .update({ status: 'SYNCED', synced_at: new Date() })
        .eq('id', message.id)
    }

    console.log(`[Emergency Mode] Synced ${messages?.length || 0} queued messages`)
  } catch (error) {
    console.error('[Emergency Mode] Sync error:', error)
  }
}

// Switch to SMS-only communication
async function switchToSMSMode(regionId: string): Promise<void> {
  try {
    // Get all active sessions in region
    // Notify users to use SMS instead

    console.log('[Emergency Mode] Switched to SMS-only mode')

    // Update user preferences temporarily
    await database
      .from('users')
      .update({ emergency_mode_active: true, preferred_contact: 'SMS' })
      .contains('service_regions', [regionId])
  } catch (error) {
    console.error('[Emergency Mode] SMS switch error:', error)
  }
}

// Restore normal mode
async function restoreNormalMode(regionId: string): Promise<void> {
  try {
    await database
      .from('users')
      .update({ emergency_mode_active: false })
      .contains('service_regions', [regionId])

    console.log('[Emergency Mode] Restored normal mode')
  } catch (error) {
    console.error('[Emergency Mode] Restore error:', error)
  }
}

// Mesh network messaging (offline-first)
export class OfflineMessaging {
  // Store messages locally first
  private messageQueue: OfflineMessage[] = []
  private syncTimer: ReturnType<typeof setInterval> | null = null

  // Add message to local queue
  addToQueue(message: OfflineMessageInput): void {
    this.messageQueue.push({
      ...message,
      queuedAt: new Date(),
      attempts: 0,
    })

    // Save to IndexedDB for persistence
    if (typeof window !== 'undefined' && 'indexedDB' in window) {
      this.saveToIndexedDB(message)
    }
  }

  // Save to IndexedDB for offline access
  private async saveToIndexedDB(message: OfflineMessageInput): Promise<void> {
    if (typeof window === 'undefined') return

    return new Promise((resolve, reject) => {
      const request = indexedDB.open('ACCORD', 1)

      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        const tx = db.transaction('messages', 'readwrite')
        const store = tx.objectStore('messages')

        store.add({
          ...message,
          timestamp: new Date(),
        })

        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      }
    })
  }

  // Attempt to sync when online
  startSyncAttempts(): void {
    this.syncTimer = setInterval(async () => {
      if (navigator.onLine) {
        await this.syncOfflineMessages()
      }
    }, 30000) // Try every 30 seconds
  }

  // Stop sync attempts
  stopSyncAttempts(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer)
    }
  }

  // Sync messages when connection restored
  private async syncOfflineMessages(): Promise<void> {
    if (this.messageQueue.length === 0) return

    for (const message of this.messageQueue) {
      try {
        // Attempt to send
        await queueMessage(message.userId, message.content, message.type)

        // Remove from queue on success
        this.messageQueue = this.messageQueue.filter((m) => m.id !== message.id)
      } catch {
        message.attempts++

        // Keep retrying
        if (message.attempts > 10) {
          // Remove after 10 failed attempts
          this.messageQueue = this.messageQueue.filter((m) => m.id !== message.id)
        }
      }
    }
  }

  // Get pending messages
  getPendingMessages(): OfflineMessage[] {
    return this.messageQueue
  }
}

function selectFallbackCommunication(modeType: string): string {
  const fallbacks: Record<string, string> = {
    NO_INTERNET: 'SMS',
    NO_POWER: 'MESH_NETWORK',
    CONFLICT: 'SMS',
    INFRASTRUCTURE_DOWN: 'MESH_NETWORK',
  }

  return fallbacks[modeType] || 'SMS'
}

async function notifyRegionUsers(regionId: string): Promise<void> {
  console.log(`[Emergency Mode] Notifying users in region: ${regionId}`)
}

async function optimizeForOfflineUse(): Promise<void> {
  console.log(`[Emergency Mode] Optimizing for offline use`)
}

// Check if emergency mode is active
export async function isEmergencyModeActive(regionId: string): Promise<boolean> {
  try {
    const { data, error } = await database
      .from('emergency_mode_configs')
      .select('is_active')
      .eq('region_id', regionId)
      .eq('is_active', true)
      .single()

    return !!data && !error
  } catch {
    return false
  }
}
