import { createHash, randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import {
  insertOrGetDonation,
  listDonations,
} from '@/lib/db/donations'
import { completeIdempotency, reserveIdempotency } from '@/lib/db/idempotency'
import { campaignExists } from '@/lib/db/campaigns'
import { errorLogger } from '@/lib/error-logger'
import {
  safeStripeCreatePaymentIntent,
  safeStripeRetrievePaymentIntent,
} from '@/lib/stripe'
import { logger } from '@/lib/logger'
import { parseJson, rateLimit } from '@/lib/api-security'
import type { ApplicationUser } from '@/lib/db/users'

const endpoint = '/api/donations'

const createDonationSchema = z.object({
  campaignId: z.string().uuid(),
  amount: z.coerce.number().finite().min(1).max(100_000),
  anonymous: z.boolean().optional().default(false),
  message: z.string().trim().max(500).optional().nullable(),
  donorEmail: z.string().email().optional().nullable(),
}).strict()

const querySchema = z.object({
  userId: z.string().uuid().optional(),
  campaignId: z.string().uuid().optional(),
}).strict()

const idempotencyKeySchema = z.string().trim().min(1).max(255)

function finish(
  response: NextResponse,
  requestId: string,
  method: 'GET' | 'POST',
  startTime: number,
  user?: ApplicationUser,
): NextResponse {
  response.headers.set('X-Request-Id', requestId)
  logger.apiResponse({
    requestId,
    endpoint,
    method,
    statusCode: response.status,
    durationMs: Date.now() - startTime,
    userId: user?.id,
  })
  return response
}

function errorResponse(
  message: string,
  code: string,
  statusCode: number,
  requestId: string,
): NextResponse {
  return NextResponse.json(
    { error: message, code, statusCode, requestId },
    { status: statusCode, headers: { 'X-Request-Id': requestId } },
  )
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const startTime = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()
  let applicationUser: ApplicationUser | undefined
  logger.apiRequest({
    requestId,
    endpoint,
    method: 'POST',
    rlsEnforced: true,
  })

  try {
    const limited = await rateLimit(request, 'donations:post', 10)
    if (limited) return finish(limited, requestId, 'POST', startTime)

    applicationUser = await getCurrentApplicationUser() ?? undefined
    if (!applicationUser) {
      return finish(
        errorResponse('Unauthorized', 'UNAUTHORIZED', 401, requestId),
        requestId,
        'POST',
        startTime,
      )
    }

    const parsed = await parseJson(request, createDonationSchema)
    if (parsed.error || !parsed.data) {
      return finish(
        parsed.error ?? errorResponse('Invalid request body', 'INVALID_BODY', 400, requestId),
        requestId,
        'POST',
        startTime,
        applicationUser,
      )
    }

    const keyResult = idempotencyKeySchema.safeParse(request.headers.get('idempotency-key'))
    if (!keyResult.success) {
      return finish(
        errorResponse('A valid Idempotency-Key header is required.', 'INVALID_IDEMPOTENCY_KEY', 400, requestId),
        requestId,
        'POST',
        startTime,
        applicationUser,
      )
    }

    const { campaignId, amount, message, donorEmail } = parsed.data
    const anonymous = parsed.data.anonymous ?? false
    const amountInCents = Math.round(amount * 100)
    const bodyHash = createHash('sha256').update(JSON.stringify(parsed.data)).digest('hex')
    const idempotencyKey = keyResult.data
    const reservation = await reserveIdempotency(
      applicationUser.id,
      endpoint,
      idempotencyKey,
      bodyHash,
    )

    if (reservation.kind === 'mismatch') {
      return finish(
        errorResponse(
          'This Idempotency-Key was already used with a different request.',
          'IDEMPOTENCY_KEY_REUSED',
          409,
          requestId,
        ),
        requestId,
        'POST',
        startTime,
        applicationUser,
      )
    }
    if (reservation.kind === 'replay') {
      const paymentIntentId = reservation.body.paymentIntentId
      if (typeof paymentIntentId !== 'string') {
        throw new Error('Stored donation response is missing its Stripe PaymentIntent ID.')
      }
      const paymentIntent = await safeStripeRetrievePaymentIntent(paymentIntentId)
      if (!paymentIntent.client_secret) {
        return finish(
          errorResponse(
            'Unable to initialize the payment.',
            'PAYMENT_INITIALIZATION_FAILED',
            502,
            requestId,
          ),
          requestId,
          'POST',
          startTime,
          applicationUser,
        )
      }
      return finish(
        NextResponse.json({
          donationId: reservation.body.donationId,
          clientSecret: paymentIntent.client_secret,
          amount: Number(reservation.body.amount),
          status: reservation.body.status,
        }, { status: reservation.status }),
        requestId,
        'POST',
        startTime,
        applicationUser,
      )
    }

    if (!await campaignExists(applicationUser.id, campaignId)) {
      return finish(
        errorResponse('Campaign not found', 'CAMPAIGN_NOT_FOUND', 404, requestId),
        requestId,
        'POST',
        startTime,
        applicationUser,
      )
    }

    const stripeIdempotencyKey = `accord-donation-${createHash('sha256')
      .update(`${applicationUser.id}:${endpoint}:${idempotencyKey}:${bodyHash}`)
      .digest('hex')}`
    const paymentIntent = await safeStripeCreatePaymentIntent({
      amount: amountInCents,
      currency: 'usd',
      receipt_email: anonymous ? undefined : donorEmail || undefined,
      metadata: { campaignId },
      automatic_payment_methods: { enabled: true },
      expand: ['latest_charge'],
    }, stripeIdempotencyKey)

    if (!paymentIntent.client_secret) {
      return finish(
        errorResponse('Unable to initialize the payment.', 'PAYMENT_INITIALIZATION_FAILED', 502, requestId),
        requestId,
        'POST',
        startTime,
        applicationUser,
      )
    }

    const donation = await insertOrGetDonation({
      requesterUserId: applicationUser.id,
      userId: anonymous ? null : applicationUser.id,
      campaignId,
      amount: amountInCents,
      anonymous,
      message: message || null,
      paymentIntentId: paymentIntent.id,
    })

    const responseBody = {
      donationId: donation.id,
      clientSecret: paymentIntent.client_secret,
      amount: paymentIntent.amount / 100,
      status: paymentIntent.status,
    }
    const cachedResponseBody = {
      donationId: donation.id,
      amount: paymentIntent.amount / 100,
      status: paymentIntent.status,
      paymentIntentId: paymentIntent.id,
    }
    await completeIdempotency(
      applicationUser.id,
      endpoint,
      idempotencyKey,
      200,
      cachedResponseBody,
    )

    return finish(
      NextResponse.json(responseBody),
      requestId,
      'POST',
      startTime,
      applicationUser,
    )
  } catch (error: unknown) {
    errorLogger.logServerError(error, {
      endpoint,
      method: 'POST',
      requestId,
      userId: applicationUser?.id,
    })
    return finish(
      errorResponse('Unable to create the donation.', 'DONATION_CREATE_FAILED', 500, requestId),
      requestId,
      'POST',
      startTime,
      applicationUser,
    )
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const startTime = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()
  let applicationUser: ApplicationUser | undefined
  logger.apiRequest({
    requestId,
    endpoint,
    method: 'GET',
    rlsEnforced: true,
  })

  try {
    const limited = await rateLimit(request, 'donations:get', 60)
    if (limited) return finish(limited, requestId, 'GET', startTime)

    applicationUser = await getCurrentApplicationUser() ?? undefined
    if (!applicationUser) {
      return finish(
        errorResponse('Unauthorized', 'UNAUTHORIZED', 401, requestId),
        requestId,
        'GET',
        startTime,
      )
    }

    const queryResult = querySchema.safeParse({
      ...(request.nextUrl.searchParams.has('userId')
        ? { userId: request.nextUrl.searchParams.get('userId') }
        : {}),
      ...(request.nextUrl.searchParams.has('campaignId')
        ? { campaignId: request.nextUrl.searchParams.get('campaignId') }
        : {}),
    })
    if (!queryResult.success) {
      return finish(
        errorResponse('Invalid query parameters.', 'INVALID_QUERY', 400, requestId),
        requestId,
        'GET',
        startTime,
        applicationUser,
      )
    }

    const { userId = null, campaignId = null } = queryResult.data
    if (userId && userId !== applicationUser.id && applicationUser.role !== 'admin') {
      return finish(
        errorResponse('Insufficient permissions', 'FORBIDDEN', 403, requestId),
        requestId,
        'GET',
        startTime,
        applicationUser,
      )
    }

    const donations = await listDonations(applicationUser.id, userId, campaignId)
    return finish(
      NextResponse.json(donations),
      requestId,
      'GET',
      startTime,
      applicationUser,
    )
  } catch (error: unknown) {
    errorLogger.logServerError(error, {
      endpoint,
      method: 'GET',
      requestId,
      userId: applicationUser?.id,
    })
    return finish(
      errorResponse('Unable to load donations.', 'DONATION_READ_FAILED', 500, requestId),
      requestId,
      'GET',
      startTime,
      applicationUser,
    )
  }
}
