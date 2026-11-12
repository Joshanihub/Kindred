import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  rateLimit: vi.fn(),
  parseJson: vi.fn(),
  listCrisisAlerts: vi.fn(),
  createCrisisAlert: vi.fn(),
  createCrisisSubscription: vi.fn(),
  updateCrisisAlert: vi.fn(),
  deleteCrisisAlert: vi.fn(),
  logServerError: vi.fn(),
}))

vi.mock('@/lib/auth/application-user', () => ({
  getCurrentApplicationUser: mocks.getCurrentApplicationUser,
}))

vi.mock('@/lib/api-security', () => ({
  rateLimit: mocks.rateLimit,
  parseJson: mocks.parseJson,
}))

vi.mock('@/lib/db/crisis-alerts', () => ({
  listCrisisAlerts: mocks.listCrisisAlerts,
  createCrisisAlert: mocks.createCrisisAlert,
  createCrisisSubscription: mocks.createCrisisSubscription,
  updateCrisisAlert: mocks.updateCrisisAlert,
  deleteCrisisAlert: mocks.deleteCrisisAlert,
}))

vi.mock('@/lib/crisis-data-providers', () => ({
  fetchGdacsCrises: vi.fn(),
  fetchReliefWebCrises: vi.fn(),
}))

vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: mocks.logServerError },
}))

import { DELETE, GET, PATCH, POST } from '@/app/api/crisis-alerts/route'

describe('Neon crisis alerts API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.rateLimit.mockResolvedValue(null)
  })

  it('lists active crisis alerts from the Neon data layer', async () => {
    const alerts = [{ id: '32dbab19-1d3f-4b3b-b8ab-cf74d2639319', title: 'Flood response' }]
    mocks.listCrisisAlerts.mockResolvedValue(alerts)

    const response = await GET(new NextRequest('http://localhost/api/crisis-alerts'))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ alerts })
    expect(mocks.listCrisisAlerts).toHaveBeenCalledWith('active', undefined)
  })

  it('rejects invalid alert query parameters', async () => {
    const response = await GET(new NextRequest('http://localhost/api/crisis-alerts?severity=critical'))

    expect(response.status).toBe(400)
    expect(mocks.listCrisisAlerts).not.toHaveBeenCalled()
  })

  it('requires an authenticated user to subscribe to an alert', async () => {
    mocks.parseJson.mockResolvedValue({
      data: {
        action: 'subscribe',
        crisis_id: '32dbab19-1d3f-4b3b-b8ab-cf74d2639319',
        notification_preference: 'all',
        distance_preference: 100,
      },
      error: null,
    })
    mocks.getCurrentApplicationUser.mockResolvedValue(null)

    const response = await POST(new NextRequest('http://localhost/api/crisis-alerts', { method: 'POST' }))

    expect(response.status).toBe(401)
    expect(mocks.createCrisisSubscription).not.toHaveBeenCalled()
  })

  it('allows moderators to create alerts through the Neon data layer', async () => {
    const user = { id: '57e7aecf-1c9a-4b3d-a90e-6a1e2bb8ef22', email: 'user@example.test', role: 'moderator' }
    const alert = { id: '32dbab19-1d3f-4b3b-b8ab-cf74d2639319', title: 'Major Earthquake' }
    mocks.parseJson.mockResolvedValue({
      data: {
        title: 'Major Earthquake',
        description: 'A significant earthquake has been reported.',
        severity_level: 'red',
        location_name: 'Coastal City',
        latitude: 35,
        longitude: -120,
        crisis_type: 'earthquake',
      },
      error: null,
    })
    mocks.getCurrentApplicationUser.mockResolvedValue(user)
    mocks.createCrisisAlert.mockResolvedValue(alert)

    const response = await POST(new NextRequest('http://localhost/api/crisis-alerts', { method: 'POST' }))

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({ alert })
    expect(mocks.createCrisisAlert).toHaveBeenCalledWith(user.id, {
      title: 'Major Earthquake',
      description: 'A significant earthquake has been reported.',
      severity_level: 'red',
      location_name: 'Coastal City',
      latitude: 35,
      longitude: -120,
      crisis_type: 'earthquake',
    })
  })

  it('denies non-moderators from modifying crisis alerts', async () => {
    mocks.parseJson.mockResolvedValue({
      data: { id: '32dbab19-1d3f-4b3b-b8ab-cf74d2639319', title: 'Changed title' },
      error: null,
    })
    mocks.getCurrentApplicationUser.mockResolvedValue({
      id: '57e7aecf-1c9a-4b3d-a90e-6a1e2bb8ef22',
      email: 'user@example.test',
      role: 'user',
    })

    const response = await PATCH(new NextRequest('http://localhost/api/crisis-alerts', { method: 'PATCH' }))

    expect(response.status).toBe(403)
    expect(mocks.updateCrisisAlert).not.toHaveBeenCalled()
  })

  it('returns not found when a moderator deletes a missing alert', async () => {
    mocks.parseJson.mockResolvedValue({
      data: { id: '32dbab19-1d3f-4b3b-b8ab-cf74d2639319' },
      error: null,
    })
    mocks.getCurrentApplicationUser.mockResolvedValue({
      id: '57e7aecf-1c9a-4b3d-a90e-6a1e2bb8ef22',
      email: 'admin@example.test',
      role: 'admin',
    })
    mocks.deleteCrisisAlert.mockResolvedValue(false)

    const response = await DELETE(new NextRequest('http://localhost/api/crisis-alerts', { method: 'DELETE' }))

    expect(response.status).toBe(404)
  })
})
