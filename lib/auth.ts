'use client'

import { authClient } from '@/lib/auth/client'
import type { User } from '@/lib/types'

export type AppAuthSession = {
  user: {
    id: string
    email: string
    name: string
    emailVerified: boolean
  }
  access_token: string
}

export async function signUp(email: string, password: string, displayName: string) {
  const { data, error } = await authClient.signUp.email({
    email,
    password,
    name: displayName,
  })

  if (error) throw new Error(error.message)
  return { success: true, user: data?.user ?? null }
}

export async function signIn(email: string, password: string) {
  const { data, error } = await authClient.signIn.email({ email, password })

  if (error) throw new Error(error.message)
  return { success: true, user: data?.user ?? null, session: data }
}

export async function signOut() {
  const { error } = await authClient.signOut()
  if (error) throw new Error(error.message)
  return { success: true }
}

export async function getSession(): Promise<AppAuthSession | null> {
  const { data, error } = await authClient.getSession()
  if (error) throw new Error(error.message)
  if (!data?.user) return null

  const tokenResult = await authClient.token()
  if (tokenResult.error || !tokenResult.data?.token) {
    throw new Error(tokenResult.error?.message ?? 'Unable to retrieve an access token.')
  }

  return {
    user: {
      id: data.user.id,
      email: data.user.email,
      name: data.user.name,
      emailVerified: data.user.emailVerified,
    },
    access_token: tokenResult.data.token,
  }
}

export async function getCurrentUser(): Promise<User | null> {
  const response = await fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' })
  if (response.status === 401) return null
  if (!response.ok) throw new Error('Failed to load the account profile.')
  return response.json() as Promise<User>
}

export async function updateProfile(updates: Partial<User>) {
  const response = await fetch('/api/me', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  })
  if (!response.ok) throw new Error('Failed to update the account profile.')
  return { success: true, user: await response.json() as User }
}

export async function resetPassword(email: string) {
  const { error } = await authClient.requestPasswordReset({
    email,
    redirectTo: `${window.location.origin}/auth/reset-password`,
  })
  if (error) throw new Error(error.message)
  return { success: true }
}
