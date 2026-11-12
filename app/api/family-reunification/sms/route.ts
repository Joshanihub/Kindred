import { randomUUID } from 'node:crypto'
import { createHmac, timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { rateLimit } from '@/lib/api-security'
import { createSafetyCheckin, findUserIdByPhone } from '@/lib/db/family-safety'
import { z } from 'zod'

function normalizePhone(phone: string) {
  return phone.replace(/[^\d+]/g, '')
}

export function parseSafetyStatus(body: string): 'safe' | 'needs_help' | 'message' {
  const normalized = body.trim().toLowerCase()
  if (['safe', 'ok', 'okay', 'i am safe', "i'm safe"].includes(normalized)) return 'safe'
  if (normalized.includes('help') || normalized.includes('sos') || normalized.includes('danger')) return 'needs_help'
  return 'message'
}

function twiml(message: string, status: number, requestId: string) {
  const escapedMessage = message.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[character] ?? character)
  return new NextResponse(`<Response><Message>${escapedMessage}</Message></Response>`, {
    status,
    headers: { 'Content-Type': 'text/xml', 'x-request-id': requestId },
  })
}

async function readPayload(request: NextRequest) {
  const contentType = (request.headers.get('content-type') || '').toLowerCase()

  if (!contentType.includes('application/x-www-form-urlencoded') && !contentType.includes('multipart/form-data')) {
    return { from: '', message: '', messageId: '', params: {} }
  }

  const form = await request.formData()
  const params = Object.fromEntries(Array.from(form.entries()).map(([key, value]) => [key, String(value)]))
  return {
    from: String(form.get('From') || form.get('from') || form.get('phoneNumber') || ''),
    message: String(form.get('Body') || form.get('body') || form.get('text') || ''),
    messageId: String(form.get('MessageSid') || form.get('SmsSid') || ''),
    params,
  }
}

function verifyTwilioSignature(request: NextRequest, params: Record<string, string>) {
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const signature = request.headers.get('x-twilio-signature')

  if (!authToken || !signature) return false

  const url = request.url
  const signed = Object.keys(params)
    .sort()
    .reduce((acc, key) => `${acc}${key}${params[key]}`, url)

  const expected = createHmac('sha1', authToken).update(signed).digest('base64')
  const actualBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)

  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer)
}

const smsPayloadSchema = z.object({
  from: z.string().trim().min(1).max(30),
  message: z.string().trim().min(1).max(1600),
  messageId: z.string().regex(/^SM[0-9a-f]{32}$/i),
  params: z.record(z.string()),
}).strict()

export async function POST(request: NextRequest) {
  const startedAt = Date.now()
  const requestId = randomUUID()
  let userId: string | null = null
  const finish = (response: NextResponse) => {
    console.info(JSON.stringify({
      timestamp: new Date().toISOString(),
      userId,
      endpoint: request.nextUrl.pathname,
      action: 'POST',
      status: response.status,
      executionTimeMs: Date.now() - startedAt,
      requestId,
    }))
    return response
  }

  try {
    const limited = await rateLimit(request, 'family-sms-checkin', 60)
    if (limited) return finish(limited)

    if (!process.env.TWILIO_AUTH_TOKEN) {
      return finish(twiml('ACCORD SMS check-ins are not configured.', 503, requestId))
    }

    const rawPayload = await readPayload(request)
    const parsed = smsPayloadSchema.safeParse(rawPayload)
    
    if (!parsed.success) {
      return finish(twiml('ACCORD could not read your phone number or message.', 400, requestId))
    }

    const payload = parsed.data
    const phone = normalizePhone(payload.from)
    const body = payload.message.trim()

    if (!/^\+[1-9]\d{6,14}$/.test(phone) || !body) {
      return finish(twiml('ACCORD could not read your phone number or message.', 400, requestId))
    }

    if (!verifyTwilioSignature(request, payload.params)) {
      return finish(twiml('ACCORD could not verify this SMS provider request.', 403, requestId))
    }

    const resolvedUserId = await findUserIdByPhone(phone)
    if (!resolvedUserId) {
      return finish(twiml('ACCORD did not find a profile for this phone number. Sign in and add your phone number first.', 404, requestId))
    }
    userId = resolvedUserId

    const checkin = await createSafetyCheckin(resolvedUserId, {
      status: parseSafetyStatus(body),
      message: body,
      sentVia: 'sms',
      providerMessageId: payload.messageId,
    })
    if (!checkin) {
      return finish(twiml('ACCORD could not process your check-in right now.', 409, requestId))
    }

    return finish(twiml('ACCORD received your safety check-in.', 200, requestId))
  } catch (error) {
    errorLogger.logServerError(error, {
      endpoint: 'family-reunification/sms',
      context: 'Error processing SMS check-in',
      requestId,
      userId: userId ?? undefined,
    })
    if (error instanceof Error && error.message.includes('MEDICAL_RECORDS_ENCRYPTION_KEY')) {
      return finish(twiml('ACCORD SMS check-ins are temporarily unavailable.', 503, requestId))
    }
    return finish(twiml('ACCORD could not process your check-in right now.', 500, requestId))
  }
}
