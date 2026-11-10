import 'server-only'

import { getAuth } from '@/lib/auth/server'
import { getApplicationUserId } from '@/lib/auth/user-id'
import { upsertApplicationUser, type ApplicationUser } from '@/lib/db/users'

export async function getCurrentApplicationUser(): Promise<ApplicationUser | null> {
  const { data, error } = await getAuth().getSession()
  const authUser = data?.user
  if (error || !authUser?.id || !authUser.email) return null

  return upsertApplicationUser(
    { id: authUser.id, email: authUser.email, name: authUser.name },
    getApplicationUserId(authUser.id),
  )
}
