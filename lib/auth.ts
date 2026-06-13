import { createClient } from '@/lib/supabase/client'
import { User } from './types'

const supabase = createClient()

/**
 * Normalises any thrown value (including Supabase AuthApiError /
 * PostgrestError which have non-enumerable properties) into a proper Error
 * so callers always receive `err.message`.
 */
function toError(err: unknown): Error {
  if (err instanceof Error) return err
  if (err && typeof err === 'object') {
    // Supabase errors store the human-readable message in `.message`
    const msg =
      (err as Record<string, unknown>).message ||
      (err as Record<string, unknown>).error_description ||
      (err as Record<string, unknown>).details ||
      (err as Record<string, unknown>).hint
    if (msg) return new Error(String(msg))
    // Last-resort: try JSON serialisation with a replacer that includes
    // non-enumerable own properties
    try {
      const json = JSON.stringify(err, Object.getOwnPropertyNames(err))
      if (json && json !== '{}') return new Error(json)
    } catch {
      // ignore
    }
  }
  return new Error(String(err))
}

export async function signUp(email: string, password: string, displayName: string) {
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: displayName,
        },
      },
    })

    if (error) throw error

    // Profile row is created automatically by the on_auth_user_created
    // DB trigger (see migration 20260608204000_user_profile_trigger.sql).
    // display_name is passed via raw_user_meta_data so the trigger can use it.

    return { success: true, user: data.user }
  } catch (err) {
    const error = toError(err)
    console.error('Sign up error:', error.message)
    throw error
  }
}

export async function signIn(email: string, password: string) {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) throw error

    return { success: true, user: data.user, session: data.session }
  } catch (err) {
    const error = toError(err)
    console.error('Sign in error:', error.message)
    throw error
  }
}

export async function signOut() {
  try {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    return { success: true }
  } catch (err) {
    const error = toError(err)
    console.error('Sign out error:', error.message)
    throw error
  }
}

export async function getCurrentUser(): Promise<User | null> {
  try {
    const { data, error } = await supabase.auth.getUser()
    if (error || !data.user) return null

    const { data: profile, error: profileError } = await supabase
      .from('users')
      .select('*')
      .eq('id', data.user.id)
      .single()

    if (profileError) return null

    return profile
  } catch (err) {
    console.error('Get current user error:', toError(err).message)
    return null
  }
}

export async function updateProfile(userId: string, updates: Partial<User>) {
  try {
    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select()
      .single()

    if (error) throw error

    return { success: true, user: data }
  } catch (err) {
    const error = toError(err)
    console.error('Update profile error:', error.message)
    throw error
  }
}

export async function resetPassword(email: string) {
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/reset-password`,
    })

    if (error) throw error

    return { success: true }
  } catch (err) {
    const error = toError(err)
    console.error('Reset password error:', error.message)
    throw error
  }
}

export async function getSession() {
  try {
    const { data, error } = await supabase.auth.getSession()
    if (error) throw error
    return data.session
  } catch (err) {
    console.error('Get session error:', toError(err).message)
    return null
  }
}
