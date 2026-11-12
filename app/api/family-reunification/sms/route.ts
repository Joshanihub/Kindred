import { createHmac, timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { rateLimit } from '@/lib/api-security'
import { createSafetyCheckin, findUserIdByPhone } from '@/lib/db/family-safety'
import { z } from 'zod'

function normalizePhone(phone: string) {
  return phone.replace(/[^\d+]/g, '')
}

function parseStatus(body: string) {
  const normalized = body.trim().toLowerCase()
  if (['safe', 'ok', 'okay', 'i am safe', "i'm safe"].includes(normalized)) return 'safe'
  if (normalized.includes('help') || normalized.includes('sos') || normalized.includes('danger')) return 'needs_help'
  return 'message'
}

function twiml(message: string, status = 200) {
  const escapedMessage = message.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[character] ?? character)
  return new NextResponse(`<Response><Message>${escapedMessage}</Message></Response>`, {
    status,
    headers: { 'Content-Type': 'text/xml' },
  })
}

async function readPayload(request: NextRequest) {
  const contentType = request.headers.get('content-type') || ''

  if (!contentType.includes('application/x-www-form-urlencoded') && !contentType.includes('multipart/form-data')) {
    return { from: '', message: '', params: {} as Record<string, string> }
  }

  const form = await request.formData()
  const params = Object.fromEntries(Array.from(form.entries()).map(([key, value]) => [key, String(value)]))
  return {
    from: String(form.get('From') || form.get('from') || form.get('phoneNumber') || ''),
    message: String(form.get('Body') || form.get('body') || form.get('text') || ''),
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
  from: z.string().min(1),
  message: z.string().min(1),
  params: z.record(z.string()),
});

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'family-sms-checkin', 60)
    if (limited) return limited

    if (!process.env.TWILIO_AUTH_TOKEN) {
      return twiml('ACCORD SMS check-ins are not configured.', 503)
    }

    const rawPayload = await readPayload(request)
    const parsed = smsPayloadSchema.safeParse(rawPayload)
    
    if (!parsed.success) {
      return twiml('ACCORD could not read your phone number or message.', 400)
    }

    const payload = parsed.data
    const phone = normalizePhone(payload.from)
    const body = payload.message.trim()

    if (!/^\+[1-9]\d{6,14}$/.test(phone) || !body) {
      return twiml('ACCORD could not read your phone number or message.', 400)
    }

    if (!verifyTwilioSignature(request, payload.params)) {
      return twiml('ACCORD could not verify this SMS provider request.', 403)
    }

    const userId = await findUserIdByPhone(phone)
    if (!userId) {
      return twiml('ACCORD did not find a profile for this phone number. Sign in and add your phone number first.', 404)
    }

    await createSafetyCheckin(userId, {
      status: parseStatus(body),
      message: body,
      sentVia: 'sms',
    })

    return twiml('ACCORD received your safety check-in.')
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'family-reunification/sms', context: 'Error processing SMS check-in:' })
    if (error instanceof Error && error.message.includes('MEDICAL_RECORDS_ENCRYPTION_KEY')) {
      return twiml('ACCORD SMS check-ins are temporarily unavailable.', 503)
    }
    return twiml('ACCORD could not process your check-in right now.', 500)
  }
}
