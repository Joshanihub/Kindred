import { getAdminClient } from '@/lib/supabase'

const supabase = getAdminClient()

export interface SMSMessage {
  phoneNumber: string
  messageText: string
  messageType: 'ALERT' | 'REQUEST' | 'CHECKIN' | 'RESPONSE'
  userId?: string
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

function parseSMSProvider(value: string): SMSProvider {
  if (value === 'TWILIO' || value === 'AFRICAS_TALKING' || value === 'AWS_SNS') {
    return value
  }
  throw new Error(`Unknown SMS provider: ${value}`)
}

// SMS Service using Twilio/AfricasTalking
export async function sendSMS(message: SMSMessage): Promise<{ success: boolean; messageId: string; error?: string }> {
  try {
    const provider = parseSMSProvider(process.env.SMS_PROVIDER || 'TWILIO')
    let result: { messageId: string }

    if (provider === 'TWILIO') {
      result = await sendTwilioSMS(message)
    } else if (provider === 'AFRICAS_TALKING') {
      result = await sendAfricasTalkingSMS(message)
    } else if (provider === 'AWS_SNS') {
      result = await sendAWSSNSSMS(message)
    } else {
      throw new Error(`Unknown SMS provider: ${provider}`)
    }

    // Log to database
    const { data, error } = await supabase
      .from('sms_messages')
      .insert({
        phone_number: message.phoneNumber,
        message_text: message.messageText,
        message_type: message.messageType,
        direction: 'OUTBOUND',
        user_id: message.userId,
        provider,
        provider_id: result.messageId,
        status: 'SENT',
      })
      .select()
      .single()

    return {
      success: !error,
      messageId: data?.id || result.messageId,
      error: error?.message,
    }
  } catch (error) {
    console.error('[SMS] Error sending SMS:', error)
    return {
      success: false,
      messageId: '',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

async function sendTwilioSMS(message: SMSMessage): Promise<{ messageId: string }> {
  // Set env: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const twilioNumber = process.env.TWILIO_PHONE_NUMBER

  if (!accountSid || !authToken || !twilioNumber) {
    throw new Error('Twilio credentials not configured')
  }

  const body = new URLSearchParams({
    To: message.phoneNumber,
    From: twilioNumber,
    Body: message.messageText,
  })

  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.message || 'Twilio SMS request failed')
  }

  return { messageId: data.sid }
}

async function sendAfricasTalkingSMS(message: SMSMessage): Promise<{ messageId: string }> {
  // Set env: AFRICAS_TALKING_API_KEY, AFRICAS_TALKING_USERNAME
  const apiKey = process.env.AFRICAS_TALKING_API_KEY
  const username = process.env.AFRICAS_TALKING_USERNAME
  const from = process.env.AFRICAS_TALKING_SENDER_ID

  if (!apiKey || !username) {
    throw new Error('AfricasTalking credentials not configured')
  }

  const body = new URLSearchParams({
    username,
    to: message.phoneNumber,
    message: message.messageText,
  })

  if (from) body.set('from', from)

  const response = await fetch('https://api.africastalking.com/version1/messaging', {
    method: 'POST',
    headers: {
      apiKey,
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.SMSMessageData?.Message || 'AfricasTalking SMS request failed')
  }

  const recipient = data.SMSMessageData?.Recipients?.[0]
  return { messageId: recipient?.messageId || data.SMSMessageData?.Message }
}

async function sendAWSSNSSMS(message: SMSMessage): Promise<{ messageId: string }> {
  void message
  throw new Error('AWS SNS SMS provider is not configured in this build')
}

// USSD Session Management
export async function createUSSDSession(
  phoneNumber: string,
  language: string = 'en'
): Promise<{ sessionId: string; menu: USSDMenu }> {
  try {
    const sessionId = `ussd_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    const { error } = await supabase
      .from('ussd_sessions')
      .insert({
        phone_number: phoneNumber,
        session_id: sessionId,
        current_menu: 'MAIN',
        language,
        status: 'ACTIVE',
        session_data: {},
      })

    if (error) throw error

    const menu = getUSSDMenu('MAIN', language)
    return { sessionId, menu }
  } catch (error) {
    console.error('[USSD] Error creating session:', error)
    throw error
  }
}

export async function updateUSSDSession(
  sessionId: string,
  menuId: string,
  userInput: string
): Promise<{ menu: USSDMenu; nextMenu: string }> {
  try {
    const { data: session, error: sessionError } = await supabase
      .from('ussd_sessions')
      .select('*')
      .eq('session_id', sessionId)
      .single()

    if (sessionError) throw sessionError

    // Process user input and determine next menu
    const nextMenu = processUSSDInput(session.current_menu, userInput)
    const menu = getUSSDMenu(nextMenu, session.language)

    // Update session
    const { error: updateError } = await supabase
      .from('ussd_sessions')
      .update({
        current_menu: nextMenu,
        session_data: { ...session.session_data, [menuId]: userInput },
        updated_at: new Date().toISOString(),
      })
      .eq('session_id', sessionId)

    if (updateError) throw updateError

    return { menu, nextMenu }
  } catch (error) {
    console.error('[USSD] Error updating session:', error)
    throw error
  }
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
  const { error } = await supabase
    .from('sms_messages')
    .update({ status: 'DELIVERED', delivered_at: new Date().toISOString() })
    .eq('provider_id', messageId)

  if (error) console.error('[SMS] Error marking as delivered:', error)
}

// Get inbound SMS
export async function handleInboundSMS(phoneNumber: string, messageText: string, provider: string): Promise<void> {
  try {
    const smsProvider = parseSMSProvider(provider)
    const { data: user } = await supabase
      .from('users')
      .select('id')
      .eq('phone', phoneNumber)
      .single()

    await supabase.from('sms_messages').insert({
      phone_number: phoneNumber,
      message_text: messageText,
      message_type: 'REQUEST',
      direction: 'INBOUND',
      user_id: user?.id,
      provider: smsProvider,
      status: 'DELIVERED',
    })
  } catch (error) {
    console.error('[SMS] Error handling inbound:', error)
  }
}
