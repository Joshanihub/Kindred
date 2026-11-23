import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import { describe, expect, it } from 'vitest'

const enabled = process.env.RUN_DONATION_RLS_TEST === 'true'

describe.skipIf(!enabled)('Neon donation row isolation', () => {
  it('limits anonymous-inclusive donation reads to the active application user', async () => {
    const migrationConnectionString = process.env.DATABASE_URL_MIGRATE
    const applicationConnectionString = process.env.DONATION_RLS_APP_URL
    const expectedEndpoint = process.env.EXPECTED_DEV_DB_ENDPOINT
    const expectedRuntimeRole = process.env.EXPECTED_DB_USER
    if (!migrationConnectionString || !applicationConnectionString || !expectedEndpoint || !expectedRuntimeRole) {
      throw new Error('Set migration/app URLs, expected dev endpoint, and expected application role.')
    }
    if (expectedRuntimeRole !== 'accord_local_dev') {
      throw new Error('Donation isolation test must use accord_local_dev as the runtime role.')
    }

    const migrationEndpoint = new URL(migrationConnectionString).hostname.split('.')[0].replace(/-pooler$/, '')
    const applicationEndpoint = new URL(applicationConnectionString).hostname.split('.')[0].replace(/-pooler$/, '')
    expect(migrationEndpoint).toBe(expectedEndpoint)
    expect(applicationEndpoint).toBe(expectedEndpoint)

    const migrationPool = new Pool({ connectionString: migrationConnectionString, max: 1 })
    const applicationPool = new Pool({ connectionString: applicationConnectionString, max: 1 })
    const userA = randomUUID()
    const userB = randomUUID()
    const causeId = randomUUID()
    const campaignId = randomUUID()
    const paymentIntentA = `pi_donation_rls_${userA}`
    const paymentIntentAnonymous = `pi_donation_rls_anon_${userA}`
    const paymentIntentB = `pi_donation_rls_${userB}`
    let fixturesCreated = false
    let cleanupError: unknown

    try {
      const fixtureClient = await migrationPool.connect()
      try {
        await fixtureClient.query('BEGIN')

        await fixtureClient.query(
          `INSERT INTO public.users (id, auth_user_id, email, display_name)
           VALUES ($1, $2, $3, $4), ($5, $6, $7, $8)`,
          [
            userA, `donation-rls-auth-${userA}`, `donation-rls-a-${userA}@example.test`, 'Donation RLS A',
            userB, `donation-rls-auth-${userB}`, `donation-rls-b-${userB}@example.test`, 'Donation RLS B',
          ],
        )
        await fixtureClient.query(
          `INSERT INTO public.causes (id, slug, name)
           VALUES ($1, $2, 'Donation RLS Test')`,
          [causeId, `donation-rls-${causeId}`],
        )
        await fixtureClient.query(
          `INSERT INTO public.campaigns (id, cause_id, title, slug, status, created_by)
           VALUES ($1, $2, 'Donation RLS Test', $3, 'archived', $4)`,
          [campaignId, causeId, `donation-rls-${campaignId}`, userA],
        )
        await fixtureClient.query(
          `INSERT INTO public.donations (
             user_id, requester_user_id, campaign_id, amount, stripe_payment_intent_id,
             status, anonymous
           )
           VALUES
             ($1, $1, $3, 1000, $4, 'succeeded', false),
             (NULL, $1, $3, 1500, $5, 'succeeded', true),
             ($2, $2, $3, 2000, $6, 'succeeded', false)`,
          [userA, userB, campaignId, paymentIntentA, paymentIntentAnonymous, paymentIntentB],
        )
        await fixtureClient.query('COMMIT')
        fixturesCreated = true
      } catch (error) {
        await fixtureClient.query('ROLLBACK')
        throw error
      } finally {
        fixtureClient.release()
      }

      const readDonations = async (userId: string) => {
        const client = await applicationPool.connect()
        try {
          await client.query('BEGIN')
          const { rows: [{ role }] } = await client.query<{ role: string }>('SELECT current_user AS role')
          expect(role).toBe(expectedRuntimeRole)
          await client.query("SELECT set_config('app.user_id', $1, true)", [userId])
          const result = await client.query<{ user_id: string | null; requester_user_id: string }>(
            `SELECT user_id, requester_user_id
             FROM public.donations
             WHERE ($1::uuid IS NULL OR user_id = $1)
               AND ($2::uuid IS NULL OR campaign_id = $2)
             ORDER BY amount`,
            [null, null],
          )
          await client.query('COMMIT')
          return result.rows
        } catch (error) {
          await client.query('ROLLBACK')
          throw error
        } finally {
          client.release()
        }
      }

      const donationsA = await readDonations(userA)
      const donationsB = await readDonations(userB)

      expect(donationsA).toHaveLength(2)
      expect(donationsA.every((donation) => donation.requester_user_id === userA)).toBe(true)
      expect(donationsA.some((donation) => donation.user_id === null)).toBe(true)
      expect(donationsB).toHaveLength(1)
      expect(donationsB.every((donation) => donation.requester_user_id === userB)).toBe(true)
    } finally {
      if (fixturesCreated) {
        const cleanupClient = await migrationPool.connect()
        try {
          await cleanupClient.query('BEGIN')
          await cleanupClient.query(
            `DELETE FROM public.donations WHERE stripe_payment_intent_id = ANY($1::text[])`,
            [[paymentIntentA, paymentIntentAnonymous, paymentIntentB]],
          )
          await cleanupClient.query('DELETE FROM public.campaigns WHERE id = $1', [campaignId])
          await cleanupClient.query('DELETE FROM public.causes WHERE id = $1', [causeId])
          await cleanupClient.query('DELETE FROM public.users WHERE id = ANY($1::uuid[])', [[userA, userB]])
          await cleanupClient.query('COMMIT')
        } catch (error) {
          cleanupError = error
          try {
            await cleanupClient.query('ROLLBACK')
          } catch (rollbackError) {
            cleanupError = new AggregateError([error, rollbackError], 'Donation RLS fixture cleanup failed.')
          }
        } finally {
          cleanupClient.release()
        }
      }
      await applicationPool.end()
      await migrationPool.end()
    }

    if (cleanupError) throw cleanupError
  }, 30_000)
})