import 'server-only'

import { headers } from 'next/headers'
import { getAuth } from '@/lib/auth/server'
import { getApplicationUserId } from '@/lib/auth/user-id'
import { upsertApplicationUser, type ApplicationUser } from '@/lib/db/users'

export async function getCurrentApplicationUser(): Promise<ApplicationUser | null> {
  const session = await getAuth().api.getSession({ headers: await headers() })
  const authUser = session?.user
  if (!authUser?.id || !authUser.email) return null

  return upsertApplicationUser(
    { id: authUser.id, email: authUser.email, name: authUser.name },
    getApplicationUserId(authUser.id),
  )
}
