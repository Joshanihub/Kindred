import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET: Fetch messages for a connection
export async function GET(req: NextRequest) {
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
