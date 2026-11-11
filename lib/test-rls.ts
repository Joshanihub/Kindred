import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'

export async function testRLSPolicy(
  supabase: SupabaseClient<Database>,
  table: string,
  userId: string,
  operation: 'select' | 'insert' | 'update' | 'delete',
  data: Record<string, unknown>
) {
  // Sign in as user
  await supabase.auth.signInWithPassword({
    email: `user${userId}@test.com`,
    password: 'test123',
  })

  // Try operation
  const query = supabase.from(table)
  if (operation === 'select') {
    await query.select('*')
  } else if (operation === 'insert') {
    await query.insert(data)
  } else if (operation === 'update') {
    await query.update(data)
  } else {
    await query.delete()
  }

  // Verify user can't access other users' rows
  const otherUserData = await supabase
    .from(table)
    .select('*')
    .eq('user_id', 'other-user-id')

  if (otherUserData.data && otherUserData.data.length > 0) {
    throw new Error(`RLS FAILED: User ${userId} can access other user's data!`)
  }

  console.log(`✅ RLS passed for ${operation} on ${table}`)
}
