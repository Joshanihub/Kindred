import 'server-only'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { errorLogger } from '@/lib/error-logger'
import { decryptJsonPayload, encryptJsonPayload, hashJsonPayload } from '@/lib/server-encryption'
import { withUserContext } from '@/lib/neon'

const phoneSchema = z.string().regex(/^\+[1-9]\d{6,14}$/)
const smsInputSchema = z.object({
  phoneNumber: phoneSchema,
  messageText: z.string().trim().min(1).max(1600),
  messageType: z.enum(['ALERT', 'REQUEST', 'CHECKIN', 'RESPONSE']),
  userId: z.string().min(1).optional(),
  idempotencyKey: z.string().trim().min(1).max(255).optional(),
}).strict()
const smsPayloadSchema = z.object({
  phoneNumber: phoneSchema,
  messageText: z.string().min(1).max(1600),
}).strict()
const userIdSchema = z.string().uuid()
const ussdSessionDataSchema = z.record(z.string(), z.string())
const twilioResponseSchema = z.object({
  sid: z.string().min(1),
  message: z.string().optional(),
})
const africasTalkingResponseSchema = z.object({
  SMSMessageData: z.object({
    Message: z.string().optional(),
    Recipients: z.array(z.object({
      messageId: z.string().optional(),
    })).optional(),
  }),
})

export interface SMSMessage {
  phoneNumber: string
  messageText: string
  messageType: 'ALERT' | 'REQUEST' | 'CHECKIN' | 'RESPONSE'
  userId?: string
  idempotencyKey?: string
}

export interface USSDMenu {
  menuId: string
  options: USSDOption[]
  headerText: string
  footerText: string
}

export interface USSDOption {
  key: string
  label: string
  action: string
}

type SMSProvider = 'TWILIO' | 'AFRICAS_TALKING' | 'AWS_SNS'
type SmsStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'FAILED'

type SmsReservation =
  | { kind: 'created'; id: string }
  | { kind: 'already_sent'; id: string; providerId: string | null }
  | { kind: 'pending' }
  | { kind: 'conflict' }

class SmsProviderError extends Error {
  constructor(
    message: string,
    readonly deliveryStatus: 'not_sent' | 'unknown',
  ) {
    super(message)
    this.name = 'SmsProviderError'
  }
}

function parseSMSProvider(value: string): SMSProvider {
  if (value === 'TWILIO' || value === 'AFRICAS_TALKING' || value === 'AWS_SNS') {
    return value
  }
  throw new Error(`Unknown SMS provider: ${value}`)
}

async function reserveSmsMessage(
  message: z.infer<typeof smsInputSchema>,
  provider: SMSProvider,
  idempotencyKey: string,
): Promise<SmsReservation> {
  const encrypted = encryptJsonPayload(smsPayloadSchema.parse({
    phoneNumber: message.phoneNumber,
    messageText: message.messageText,
  }))
  const phoneHash = hashJsonPayload({ phoneNumber: message.phoneNumber })

  return withUserContext(null, async (client) => {
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO public.sms_messages
         (user_id, phone_hash, encrypted_details, details_hash, message_type, direction,
          provider, idempotency_key, status)
       VALUES ($1, $2, $3, $4, $5, 'OUTBOUND', $6, $7, 'PENDING')
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING id`,
      [
        message.userId ?? null,
        phoneHash,
        encrypted.encryptedPayload,
        encrypted.hash,
        message.messageType,
        provider,
        idempotencyKey,
      ],
    )
    const created = inserted.rows[0]
    if (created) return { kind: 'created', id: created.id }

    const existing = await client.query<{
      id: string
      details_hash: string
      provider_id: string | null
      status: SmsStatus
    }>(
      `SELECT id, details_hash, provider_id, status
       FROM public.sms_messages
       WHERE idempotency_key = $1
       FOR UPDATE`,
      [idempotencyKey],
    )
    const record = existing.rows[0]
    if (!record) throw new Error('Unable to retrieve the SMS idempotency record.')
    if (record.details_hash !== encrypted.hash) return { kind: 'conflict' }
    if (record.status === 'SENT' || record.status === 'DELIVERED') {
      return { kind: 'already_sent', id: record.id, providerId: record.provider_id }
    }
    if (record.status === 'PENDING') return { kind: 'pending' }

    const retried = await client.query<{ id: string }>(
      `UPDATE public.sms_messages
       SET status = 'PENDING', created_at = now(), delivered_at = NULL
       WHERE id = $1 AND status = 'FAILED'
       RETURNING id`,
      [record.id],
    )
    return retried.rows[0]
      ? { kind: 'created', id: retried.rows[0].id }
      : { kind: 'pending' }
  })
}

async function updateSmsStatus(
  id: string,
  status: SmsStatus,
  providerId?: string,
): Promise<void> {
  await withUserContext(null, async (client) => {
    const result = await client.query(
      `UPDATE public.sms_messages
       SET status = $2,
           provider_id = COALESCE($3, provider_id),
           delivered_at = CASE WHEN $2 = 'DELIVERED' THEN now() ELSE delivered_at END
       WHERE id = $1`,
      [id, status, providerId ?? null],
    )
    if (result.rowCount !== 1) throw new Error('Unable to update the SMS delivery record.')
  })
}

export async function sendSMS(
  message: SMSMessage,
): Promise<{ success: boolean; messageId: string; error?: string }> {
  const requestId = randomUUID()
  try {
    const input = smsInputSchema.parse(message)
    const provider = parseSMSProvider(process.env.SMS_PROVIDER || 'TWILIO')
    const idempotencyKey = input.idempotencyKey ?? requestId
    const reservation = await reserveSmsMessage(input, provider, idempotencyKey)
    if (reservation.kind === 'already_sent') {
      return {
        success: true,
        messageId: reservation.providerId ?? reservation.id,
      }
    }
    if (reservation.kind === 'pending') {
      return { success: false, messageId: '', error: 'A prior SMS delivery is still being reconciled.' }
    }
    if (reservation.kind === 'conflict') {
      return { success: false, messageId: '', error: 'The idempotency key was already used for a different message.' }
    }

    let result: { messageId: string }
    try {
      if (provider === 'TWILIO') {
        result = await sendTwilioSMS(input)
      } else if (provider === 'AFRICAS_TALKING') {
        result = await sendAfricasTalkingSMS(input)
      } else {
        result = await sendAWSSNSSMS(input)
      }
    } catch (error) {
      if (error instanceof SmsProviderError && error.deliveryStatus === 'not_sent') {
        await updateSmsStatus(reservation.id, 'FAILED')
      }
      errorLogger.logServerError(error, {
        endpoint: 'sms-provider',
        context: 'SMS provider delivery failed',
        requestId,
        provider,
      })
      return {
        success: false,
        messageId: '',
        error: error instanceof SmsProviderError && error.deliveryStatus === 'unknown'
          ? 'Delivery outcome is unknown; retry is paused to prevent duplicate messages.'
          : 'SMS delivery failed.',
      }
    }

    await updateSmsStatus(reservation.id, 'SENT', result.messageId)
    return { success: true, messageId: result.messageId }
  } catch (error) {
    errorLogger.logServerError(error, {
      endpoint: 'sms-provider',
      context: 'Unable to prepare SMS delivery',
      requestId,
    })
    return {
      success: false,
      messageId: '',
      error: 'SMS delivery could not be completed.',
    }
  }
}

async function sendTwilioSMS(message: SMSMessage): Promise<{ messageId: string }> {
  // Set env: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const twilioNumber = process.env.TWILIO_PHONE_NUMBER

  if (!accountSid || !authToken || !twilioNumber) {
    throw new SmsProviderError('Twilio credentials not configured.', 'not_sent')
  }

  const body = new URLSearchParams({
    To: message.phoneNumber,
    From: twilioNumber,
    Body: message.messageText,
  })

  let response: Response
  try {
    response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    throw new SmsProviderError('Twilio request failed before a response was received.', 'unknown')
  }

  if (!response.ok) {
    throw new SmsProviderError(
      'Twilio rejected the SMS request.',
      response.status >= 500 ? 'unknown' : 'not_sent',
    )
  }

  let data: z.infer<typeof twilioResponseSchema>
  try {
    data = twilioResponseSchema.parse(await response.json())
  } catch {
    throw new SmsProviderError('Twilio response could not be verified.', 'unknown')
  }
  return { messageId: data.sid }
}

async function sendAfricasTalkingSMS(message: SMSMessage): Promise<{ messageId: string }> {
  // Set env: AFRICAS_TALKING_API_KEY, AFRICAS_TALKING_USERNAME
  const apiKey = process.env.AFRICAS_TALKING_API_KEY
  const username = process.env.AFRICAS_TALKING_USERNAME
  const from = process.env.AFRICAS_TALKING_SENDER_ID

  if (!apiKey || !username) {
    throw new SmsProviderError('AfricasTalking credentials not configured.', 'not_sent')
  }

  const body = new URLSearchParams({
    username,
    to: message.phoneNumber,
    message: message.messageText,
  })

  if (from) body.set('from', from)

  let response: Response
  try {
    response = await fetch('https://api.africastalking.com/version1/messaging', {
      method: 'POST',
      headers: {
        apiKey,
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    throw new SmsProviderError('AfricasTalking request failed before a response was received.', 'unknown')
  }

  if (!response.ok) {
    throw new SmsProviderError(
      'AfricasTalking rejected the SMS request.',
      response.status >= 500 ? 'unknown' : 'not_sent',
    )
  }

  let data: z.infer<typeof africasTalkingResponseSchema>
  try {
    data = africasTalkingResponseSchema.parse(await response.json())
  } catch {
    throw new SmsProviderError('AfricasTalking response could not be verified.', 'unknown')
  }
  const recipient = data.SMSMessageData.Recipients?.[0]
  const messageId = recipient?.messageId || data.SMSMessageData.Message
  if (!messageId) throw new SmsProviderError('AfricasTalking response did not include a message ID.', 'unknown')
  return { messageId }
}

async function sendAWSSNSSMS(message: SMSMessage): Promise<{ messageId: string }> {
  void message
  throw new SmsProviderError('AWS SNS SMS provider is not configured in this build.', 'not_sent')
}

// USSD Session Management
export async function createUSSDSession(
  phoneNumber: string,
  language: string = 'en',
  userId?: string,
): Promise<{ sessionId: string; menu: USSDMenu }> {
  const phone = phoneSchema.parse(phoneNumber)
  const normalizedLanguage = z.string().trim().min(2).max(5).parse(language)
  const validatedUserId = userId === undefined ? null : userIdSchema.parse(userId)
  const sessionId = `ussd_${randomUUID()}`
  const encryptedPhone = encryptJsonPayload({ phoneNumber: phone })
  const encryptedSessionData = encryptJsonPayload(ussdSessionDataSchema.parse({}))
  const phoneHash = hashJsonPayload({ phoneNumber: phone })

  await withUserContext(null, async (client) => {
    const result = await client.query(
      `INSERT INTO public.ussd_sessions
         (session_id, user_id, phone_hash, encrypted_phone_number, encrypted_session_data,
          session_data_hash, current_menu, language, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'MAIN', $7, 'ACTIVE')`,
      [
        sessionId,
        validatedUserId,
        phoneHash,
        encryptedPhone.encryptedPayload,
        encryptedSessionData.encryptedPayload,
        encryptedSessionData.hash,
        normalizedLanguage,
      ],
    )
    if (result.rowCount !== 1) throw new Error('Neon did not persist the USSD session.')
  })

  return { sessionId, menu: getUSSDMenu('MAIN', normalizedLanguage) }
}

export async function updateUSSDSession(
  sessionId: string,
  menuId: string,
  userInput: string
): Promise<{ menu: USSDMenu; nextMenu: string }> {
  const input = z.object({
    sessionId: z.string().trim().min(1).max(100),
    menuId: z.string().trim().min(1).max(80),
    userInput: z.string().trim().max(500),
  }).parse({ sessionId, menuId, userInput })

  return withUserContext(null, async (client) => {
    const result = await client.query<{
      encrypted_session_data: string
      current_menu: string
      language: string
      status: 'ACTIVE' | 'COMPLETED' | 'EXPIRED'
    }>(
      `SELECT encrypted_session_data, current_menu, language, status
       FROM public.ussd_sessions
       WHERE session_id = $1
       LIMIT 1`,
      [input.sessionId],
    )
    const session = result.rows[0]
    if (!session || session.status !== 'ACTIVE') {
      throw new Error('Active USSD session was not found.')
    }

    const currentData = ussdSessionDataSchema.parse(
      decryptJsonPayload(session.encrypted_session_data),
    )
    const nextMenu = processUSSDInput(session.current_menu, input.userInput)
    const menu = getUSSDMenu(nextMenu, session.language)
    const encryptedSessionData = encryptJsonPayload(ussdSessionDataSchema.parse({
      ...currentData,
      [input.menuId]: input.userInput,
    }))
    const updated = await client.query(
      `UPDATE public.ussd_sessions
       SET current_menu = $2, encrypted_session_data = $3,
           session_data_hash = $4, updated_at = now()
       WHERE session_id = $1 AND status = 'ACTIVE'`,
      [input.sessionId, nextMenu, encryptedSessionData.encryptedPayload, encryptedSessionData.hash],
    )
    if (updated.rowCount !== 1) throw new Error('Unable to update the USSD session.')
    return { menu, nextMenu }
  })
}

function getUSSDMenu(menuId: string, language: string): USSDMenu {
  const menus: Record<string, Record<string, USSDMenu>> = {
    en: {
      MAIN: {
        menuId: 'MAIN',
        headerText: 'ACCORD - Get Help Now',
        options: [
          { key: '1', label: 'I need help', action: 'HELP_MENU' },
          { key: '2', label: 'Crisis Alerts', action: 'CRISIS_ALERTS' },
          { key: '3', label: 'Find Services', action: 'FIND_SERVICES' },
          { key: '4', label: 'Safety Check-in', action: 'CHECKIN' },
        ],
        footerText: 'Reply with number',
      },
      HELP_MENU: {
        menuId: 'HELP_MENU',
        headerText: 'What do you need?',
        options: [
          { key: '1', label: 'Medical help', action: 'MEDICAL_REQUEST' },
          { key: '2', label: 'Food/Water', action: 'SUPPLY_REQUEST' },
          { key: '3', label: 'Shelter', action: 'SHELTER_REQUEST' },
          { key: '4', label: 'Talk to someone', action: 'MENTOR_CONNECT' },
        ],
        footerText: 'Choose option',
      },
      CHECKIN: {
        menuId: 'CHECKIN',
        headerText: 'Are you safe?',
        options: [
          { key: '1', label: 'Yes, I am safe', action: 'CHECKIN_SAFE' },
          { key: '2', label: 'No, I need help', action: 'EMERGENCY' },
        ],
        footerText: 'Reply 1 or 2',
      },
    },
    es: {
      MAIN: {
        menuId: 'MAIN',
        headerText: 'ACCORD - Obtén ayuda ahora',
        options: [
          { key: '1', label: 'Necesito ayuda', action: 'HELP_MENU' },
          { key: '2', label: 'Crisis Alerts', action: 'CRISIS_ALERTS' },
          { key: '3', label: 'Buscar servicios', action: 'FIND_SERVICES' },
          { key: '4', label: 'Check-in de seguridad', action: 'CHECKIN' },
        ],
        footerText: 'Responde con número',
      },
    },
    ar: {
      MAIN: {
        menuId: 'MAIN',
        headerText: 'ACCORD - احصل على المساعدة الآن',
        options: [
          { key: '1', label: 'أحتاج إلى مساعدة', action: 'HELP_MENU' },
          { key: '2', label: 'تنبيهات الأزمات', action: 'CRISIS_ALERTS' },
          { key: '3', label: 'البحث عن الخدمات', action: 'FIND_SERVICES' },
          { key: '4', label: 'فحص السلامة', action: 'CHECKIN' },
        ],
        footerText: 'رد برقم',
      },
    },
  }

  return menus[language]?.[menuId] || menus.en[menuId]
}

function processUSSDInput(currentMenu: string, input: string): string {
  const transitions: Record<string, Record<string, string>> = {
    MAIN: { '1': 'HELP_MENU', '2': 'CRISIS_ALERTS', '3': 'FIND_SERVICES', '4': 'CHECKIN' },
    HELP_MENU: { '1': 'MEDICAL_REQUEST', '2': 'SUPPLY_REQUEST', '3': 'SHELTER_REQUEST', '4': 'MENTOR_CONNECT' },
    CHECKIN: { '1': 'CHECKIN_SAFE', '2': 'EMERGENCY' },
  }

  return transitions[currentMenu]?.[input] || 'MAIN'
}

// Mark SMS as delivered
export async function markSMSDelivered(messageId: string): Promise<void> {
  try {
    const providerId = z.string().trim().min(1).max(255).parse(messageId)
    await withUserContext(null, async (client) => {
      await client.query(
        `UPDATE public.sms_messages
         SET status = 'DELIVERED', delivered_at = now()
         WHERE provider_id = $1 AND status IN ('SENT', 'DELIVERED')`,
        [providerId],
      )
    })
  } catch (error) {
    errorLogger.logServerError(error, {
      endpoint: 'sms-delivery-status',
      context: 'Unable to update SMS delivery status',
    })
    throw error
  }
}

// Get inbound SMS
export async function handleInboundSMS(phoneNumber: string, messageText: string, provider: string): Promise<void> {
  const phone = phoneSchema.parse(phoneNumber)
  const text = z.string().trim().min(1).max(1600).parse(messageText)
  const smsProvider = parseSMSProvider(provider)
  const encrypted = encryptJsonPayload(smsPayloadSchema.parse({
    phoneNumber: phone,
    messageText: text,
  }))
  const phoneHash = hashJsonPayload({ phoneNumber: phone })

  try {
    await withUserContext(null, async (client) => {
      const users = await client.query<{ id: string }>(
        `SELECT id FROM public.users WHERE phone_number = $1 LIMIT 2`,
        [phone],
      )
      const userId = users.rows.length === 1 ? users.rows[0]?.id ?? null : null
      const result = await client.query(
        `INSERT INTO public.sms_messages
           (user_id, phone_hash, encrypted_details, details_hash, message_type,
            direction, provider, idempotency_key, status, delivered_at)
         VALUES ($1, $2, $3, $4, 'REQUEST', 'INBOUND', $5, $6, 'DELIVERED', now())`,
        [
          userId,
          phoneHash,
          encrypted.encryptedPayload,
          encrypted.hash,
          smsProvider,
          randomUUID(),
        ],
      )
      if (result.rowCount !== 1) throw new Error('Neon did not persist the inbound SMS.')
    })
  } catch (error) {
    errorLogger.logServerError(error, {
      endpoint: 'sms-inbound',
      context: 'Unable to persist inbound SMS',
    })
    throw error
  }
}
