import { circuitBreakers } from './circuit-breaker'
import { sendSMS as originalSendSMS, SMSMessage } from './sms-ussd-service'

// 2. TWILIO / SMS
export const safeSendSMS = async (message: SMSMessage) => {
  return circuitBreakers.twilio.execute(
    async () => {
      const result = await originalSendSMS(message)
      if (!result.success) {
        throw new Error(result.error ?? 'SMS delivery failed.')
      }
      return result
    },
    async () => {
      console.warn(JSON.stringify({ event: 'sms_circuit_breaker_fallback', provider: 'sms' }))
      return { success: false, messageId: '', error: 'Circuit open; Inngest retry required.' }
    }
  )
}

// 3. MAPBOX
export const safeGetMapboxRoute = async (start: [number, number], end: [number, number]) => {
  return circuitBreakers.mapbox.execute(async () => {
    if (!process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN) throw new Error('Missing Mapbox Token')
    const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${start[0]},${start[1]};${end[0]},${end[1]}?access_token=${process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN}`
    const res = await fetch(url)
    if (!res.ok) throw new Error('Mapbox request failed')
    return res.json()
  })
}
