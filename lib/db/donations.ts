import { withUserContext } from '@/lib/neon'

export type DonationRow = {
  id: string
  user_id: string | null
  requester_user_id?: string | null
  campaign_id: string
  amount: string | number
  currency: string
  status: string
  anonymous: boolean
  message: string | null
  stripe_receipt_url: string | null
  failure_code: string | null
  failure_message: string | null
  refunded_amount: string | number
  refund_reason: string | null
  created_at: string
  updated_at: string
}

const donationColumns = `
  id, user_id, campaign_id, amount, currency, status, anonymous, message,
  stripe_receipt_url, failure_code, failure_message, refunded_amount,
  refund_reason, created_at, updated_at`

export async function insertOrGetDonation(input: {
  requesterUserId: string
  userId: string | null
  campaignId: string
  amount: number
  anonymous: boolean
  message: string | null
  paymentIntentId: string
}): Promise<DonationRow> {
  return withUserContext(input.requesterUserId, async (client) => {
    const inserted = await client.query<DonationRow>(
      `INSERT INTO public.donations (
         user_id, requester_user_id, campaign_id, amount, currency,
         stripe_payment_intent_id, status, anonymous, message
       )
       VALUES ($1, $2, $3, $4, 'USD', $5, 'pending', $6, $7)
       ON CONFLICT (stripe_payment_intent_id) DO NOTHING
       RETURNING ${donationColumns}, requester_user_id`,
      [
        input.userId,
        input.requesterUserId,
        input.campaignId,
        input.amount,
        input.paymentIntentId,
        input.anonymous,
        input.message,
      ],
    )
    if (inserted.rows[0]) return inserted.rows[0]

    const existing = await client.query<DonationRow>(
      `SELECT ${donationColumns}, requester_user_id
       FROM public.donations
       WHERE stripe_payment_intent_id = $1`,
      [input.paymentIntentId],
    )
    const donation = existing.rows[0]
    if (
      !donation ||
      donation.campaign_id !== input.campaignId ||
      Number(donation.amount) !== input.amount ||
      donation.requester_user_id !== input.requesterUserId ||
      donation.user_id !== input.userId ||
      donation.anonymous !== input.anonymous ||
      donation.message !== input.message
    ) {
      throw new Error('The Stripe PaymentIntent is already associated with a different donation.')
    }

    return donation
  })
}

export async function listDonations(
  requesterId: string,
  userId: string | null,
  campaignId: string | null,
): Promise<DonationRow[]> {
  return withUserContext(requesterId, async (client) => {
    const result = await client.query<DonationRow>(
      `SELECT ${donationColumns}
       FROM public.donations
       WHERE ($1::uuid IS NULL OR user_id = $1)
         AND ($2::uuid IS NULL OR campaign_id = $2)
       ORDER BY created_at DESC`,
      [userId, campaignId],
    )
    return result.rows
  })
}
