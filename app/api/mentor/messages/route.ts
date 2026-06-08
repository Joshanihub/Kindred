import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedServerClient } from '@/lib/supabase'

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
    console.error('Error fetching messages:', error)
    return NextResponse.json(
      { error: 'Failed to fetch messages' },
      { status: 500 }
    )
  }
}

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
    const { connectionId, senderUserId, message, messageType = 'text' } = await req.json()

    const { data, error } = await supabase
      .from('mentor_messages')
      .insert({
        connection_id: connectionId,
        sender_user_id: senderUserId,
        message,
        message_type: messageType,
      })
      .select()

    if (error) throw error

    return NextResponse.json({ message: data[0] }, { status: 201 })
  } catch (error) {
    console.error('Error sending message:', error)
    return NextResponse.json(
      { error: 'Failed to send message' },
      { status: 500 }
    )
  }
}
