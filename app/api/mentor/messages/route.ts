import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

// GET: Fetch messages for a connection
export async function GET(req: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(req);
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: req.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: 'GET',
    status: 'attempt',
    rlsEnforced: true,
  }));

  try {
    const auth = await requireUser(req, supabase)
    if (auth.error || !auth.user) return auth.error

    const { searchParams } = new URL(req.url)
    const connectionId = searchParams.get('connectionId')

    if (!connectionId) {
      return NextResponse.json(
        { error: 'Connection ID is required' },
        { status: 400 }
      )
    }

    const { data, error } = await supabase
      .from('mentor_messages')
      .select('*')
      .eq('connection_id', connectionId)
      .order('created_at', { ascending: true })

    if (error) throw error

    return NextResponse.json({ messages: data }, { status: 200 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'mentor/messages', context: 'Error fetching messages:' })
    return NextResponse.json(
      { error: 'Failed to fetch messages' },
      { status: 500 }
    )
  }
}

const sendMessageSchema = z.object({
  connectionId: z.string().uuid(),
  message: z.string().trim().min(1).max(5000),
  messageType: z.enum(['text', 'image', 'system']).default('text'),
});

// POST: Send a message
export async function POST(req: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(req);
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: req.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: 'POST',
    status: 'attempt',
    rlsEnforced: true,
  }));

  try {
    const limited = await rateLimit(req, 'mentor-messages:post', 60)
    if (limited) return limited

    const auth = await requireUser(req, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(req, sendMessageSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { connectionId, message, messageType } = parsed.data

    const { data, error } = await supabase
      .from('mentor_messages')
      .insert({
        connection_id: connectionId,
        sender_user_id: auth.user.id,
        message,
        message_type: messageType,
      })
      .select()

    if (error) throw error

    return NextResponse.json({ message: data[0] }, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'mentor/messages', context: 'Error sending message:' })
    return NextResponse.json(
      { error: 'Failed to send message' },
      { status: 500 }
    )
  }
}
