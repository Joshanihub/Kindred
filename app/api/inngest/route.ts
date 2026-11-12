import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { serve } from 'inngest/next'
import { inngest } from '@/inngest/client'
import { functions } from '@/inngest/functions'

const handlers = serve({
  client: inngest,
  functions: functions,
})

function isConfigured() {
  return Boolean(process.env.INNGEST_EVENT_KEY && process.env.INNGEST_SIGNING_KEY)
}

function unavailable() {
  const requestId = randomUUID()
  return NextResponse.json(
    {
      error: 'Background processing is not configured',
      code: 'INNGEST_NOT_CONFIGURED',
      statusCode: 503,
      requestId,
    },
    { status: 503, headers: { 'X-Request-Id': requestId } },
  )
}

function withConfiguration(handler: typeof handlers.GET): typeof handlers.GET {
  return async (...args) => isConfigured() ? handler(...args) : unavailable()
}

export const GET = withConfiguration(handlers.GET)
export const POST = withConfiguration(handlers.POST)
export const PUT = withConfiguration(handlers.PUT)
