'use client'

import { offlineStorage } from './offline-storage'

type QueuedApiAction = {
  url: string
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  headers?: Record<string, string>
  body: unknown
}

type SyncRegistration = ServiceWorkerRegistration & {
  sync?: {
    register: (tag: string) => Promise<void>
  }
}

export async function queueApiAction(action: QueuedApiAction) {
  const id = await offlineStorage.saveData('pendingApiActions', action)

  if ('serviceWorker' in navigator && 'SyncManager' in window) {
    const registration = await navigator.serviceWorker.ready as SyncRegistration
    await registration.sync?.register('sync-api-actions')
  }

  return id
}

export async function postJsonWithOfflineQueue(
  url: string,
  body: unknown,
  token?: string,
  method: QueuedApiAction['method'] = 'POST'
) {
  const action: QueuedApiAction = {
    url,
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body,
  }

  if (!navigator.onLine) {
    const id = await queueApiAction(action)
    return {
      queued: true,
      id,
      response: null as Response | null,
      data: { queued: true, id },
    }
  }

  try {
    const response = await fetch(url, {
      method,
      headers: action.headers,
      body: JSON.stringify(body),
    })
    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
      return { queued: false, response, data }
    }

    return { queued: false, response, data }
  } catch {
    const id = await queueApiAction(action)
    return {
      queued: true,
      id,
      response: null as Response | null,
      data: { queued: true, id },
    }
  }
}
