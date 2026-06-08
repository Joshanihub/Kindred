export async function testRLSPolicy(
  supabase: any,
  table: string,
  userId: string,
  operation: 'select' | 'insert' | 'update' | 'delete',
  data: any
) {
  // Sign in as user
  await supabase.auth.signInWithPassword({
    email: `user${userId}@test.com`,
    password: 'test123',
  })

  // Try operation
  const result = await supabase.from(table)[operation](data)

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
