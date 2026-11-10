import { withUserContext } from '@/lib/neon'

export type ApplicationRole = 'user' | 'moderator' | 'admin'

export type ApplicationUser = {
  id: string
  email: string
  role: ApplicationRole
}

export async function upsertApplicationUser(
  user: { id: string; email: string; name?: string | null },
  applicationUserId: string,
): Promise<ApplicationUser> {
  return withUserContext(applicationUserId, async (client) => {
    const result = await client.query<ApplicationUser>(
      `INSERT INTO public.users (id, auth_user_id, email, display_name)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (auth_user_id) DO UPDATE
       SET email = EXCLUDED.email,
           display_name = COALESCE(public.users.display_name, EXCLUDED.display_name),
           updated_at = now()
       RETURNING id, email, role`,
      [applicationUserId, user.id, user.email, user.name ?? null],
    )

    const profile = result.rows[0]
    if (!profile || !['user', 'moderator', 'admin'].includes(profile.role)) {
      throw new Error('Neon did not return a valid application user profile.')
    }

    return profile
  })
}
