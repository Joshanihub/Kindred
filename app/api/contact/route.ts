import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import { parseJson, rateLimit, verifyCsrf } from '@/lib/api-security'
import { errorLogger } from '@/lib/error-logger'
import { withUserContext } from '@/lib/neon'

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  subject: z.enum(['partnership', 'volunteer', 'verification', 'technical', 'other']),
  message: z.string().trim().min(10).max(5000),
}).strict()

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'contact:post', 10, 60_000)
    if (limited) return limited

    const csrfError = verifyCsrf(request)
    if (csrfError) return csrfError

    const parsed = await parseJson(request, contactSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const user = await getCurrentApplicationUser()

    const stored = await withUserContext(user?.id ?? null, async (client) => {
      const result = await client.query<{ id: string }>(`
        INSERT INTO public.contact_messages
          (user_id, name, email, subject, message, delivery_status)
        VALUES ($1, $2, $3, $4, $5, 'stored')
        RETURNING id
      `, [user?.id ?? null, parsed.data!.name, parsed.data!.email, parsed.data!.subject, parsed.data!.message])
      return result.rows[0]
    })

    let deliveryStatus: 'stored' | 'email_sent' | 'email_failed' = 'stored'
    let providerMessageId: string | null = null

    const resendKey = process.env.RESEND_API_KEY
    const contactFrom = process.env.CONTACT_FROM_EMAIL
    const contactTo = process.env.CONTACT_TO_EMAIL

    if (resendKey && contactFrom && contactTo) {
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: contactFrom,
            to: [contactTo],
            reply_to: parsed.data.email,
            subject: `[ACCORD Contact] ${parsed.data.subject}: ${parsed.data.name}`,
            text: `Name: ${parsed.data.name}\nEmail: ${parsed.data.email}\nSubject: ${parsed.data.subject}\n\n${parsed.data.message}`,
          }),
        })

        const result = await response.json().catch(() => ({})) as { id?: string; message?: string }
        if (!response.ok) throw new Error(result.message || `Resend returned ${response.status}`)

        deliveryStatus = 'email_sent'
        providerMessageId = result.id ?? null
      } catch (error) {
        deliveryStatus = 'email_failed'
        await withUserContext(user?.id ?? null, async (client) => {
          await client.query(`
            UPDATE public.contact_messages
            SET delivery_status = 'email_failed', delivery_error = $2
            WHERE id = $1
          `, [stored.id, error instanceof Error ? error.message : 'Email delivery failed'])
        })
      }
    }

    if (deliveryStatus === 'email_sent') {
      await withUserContext(user?.id ?? null, async (client) => {
        await client.query(`
          UPDATE public.contact_messages
          SET delivery_status = 'email_sent', provider_message_id = $2
          WHERE id = $1
        `, [stored.id, providerMessageId])
      })
    }

    return NextResponse.json({
      received: true,
      delivery: deliveryStatus,
    }, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'contact', context: 'Contact submission failed:' })
    return NextResponse.json({ error: 'Unable to store the message' }, { status: 500 })
  }
}
