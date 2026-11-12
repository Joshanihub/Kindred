import { createHash } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireRole, requireUser } from '@/lib/api-security'
import { z } from 'zod'
import { createUSSDSession } from '@/lib/sms-ussd-service'
import { inngest } from '@/inngest/client'
import { processVoiceCommand } from '@/lib/voice-interface'
import { findMatches } from '@/lib/ai-matching-engine'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import { monitorCrisisSources } from '@/lib/crisis-detection'
import { submitVerificationVote } from '@/lib/verification-system'
import { createNGOAPICredentials, ingestNGOData } from '@/lib/ngo-integration'
import { recordDonationOnBlockchain } from '@/lib/blockchain-transparency'
import { generateForecast } from '@/lib/resource-forecasting'
import { sendRemittance } from '@/lib/remittance-service'
import { createArticle, searchKnowledge } from '@/lib/knowledge-base'
import { enrollBiometric, verifyBiometric } from '@/lib/biometric-id'
import { submitPeerReview } from '@/lib/peer-review'
import { getDashboardData } from '@/lib/admin-analytics'
import { activateEmergencyMode, queueMessage } from '@/lib/emergency-mode'
import { predictDisplacementFlows, registerDisplacementFlow } from '@/lib/displacement-tracking'
import { isFeatureEnabled } from '@/lib/feature-flags'

const tierActions = [
  'find-matches',
  'send-sms',
  'create-ussd-session',
  'blockchain-donation',
  'ngo-credentials',
  'ingest-ngo-data',
  'enroll-biometric',
  'verify-biometric',
  'emergency-mode',
  'process-voice',
  'detect-crises',
  'submit-verification',
  'forecast-resources',
  'send-remittance',
  'create-knowledge',
  'search-knowledge',
  'submit-review',
  'admin-dashboard',
  'queue-message',
  'predict-displacement',
  'register-displacement',
] as const

const tierPayloadSchema = z.object({
  userId: z.string().min(1).optional(),
  authorId: z.string().min(1).optional(),
  senderId: z.string().min(1).optional(),
  reviewerId: z.string().min(1).optional(),
  voterId: z.string().min(1).optional(),
  phoneNumber: z.string().min(1).optional(),
  message: z.string().min(1).optional(),
  text: z.string().min(1).optional(),
  language: z.string().min(1).optional(),
  type: z.string().min(1).optional(),
  requirements: z.record(z.string(), z.unknown()).optional(),
  urgency: z.string().min(1).optional(),
  location: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
  preferences: z.record(z.string(), z.unknown()).optional(),
  organizationId: z.string().min(1).optional(),
  apiKey: z.string().min(1).optional(),
  feedType: z.enum(['AID_CENTERS', 'RESOURCES', 'PERSONNEL', 'NEEDS']).optional(),
  data: z.array(z.record(z.string(), z.unknown())).optional(),
  donationId: z.string().min(1).optional(),
  amount: z.number().finite().positive().optional(),
  network: z.string().min(1).optional(),
  regionId: z.string().min(1).optional(),
  horizonDays: z.number().int().positive().optional(),
  recipientPhone: z.string().min(1).optional(),
  recipientCountry: z.string().min(1).optional(),
  senderCurrency: z.string().min(1).optional(),
  recipientCurrency: z.string().min(1).optional(),
  title: z.string().min(1).optional(),
  content: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  query: z.string().min(1).optional(),
  faceImage: z.string().max(5_000_000).optional(),
  method: z.enum(['FACIAL', 'FINGERPRINT', 'VOICE', 'IRIS']).optional(),
  entityId: z.string().min(1).optional(),
  entityType: z.enum(['MENTOR', 'ORGANIZATION', 'AID_CENTER']).optional(),
  rating: z.number().int().min(1).max(5).optional(),
  categories: z.record(z.string(), z.number().finite()).optional(),
  reviewerStatus: z.enum(['VERIFIED_USER', 'BENEFICIARY', 'EXPERT', 'COMMUNITY_LEADER', 'REGULAR_USER']).optional(),
  modeType: z.enum(['NO_INTERNET', 'NO_POWER', 'CONFLICT', 'INFRASTRUCTURE_DOWN']).optional(),
  expectedDurationHours: z.number().finite().positive().optional(),
  recipientId: z.string().min(1).optional(),
  sourceRegionId: z.string().min(1).optional(),
  destinationRegionId: z.string().min(1).optional(),
  estimatedTravelTime: z.number().finite().positive().optional(),
  voteType: z.enum(['VERIFIED', 'UNVERIFIED', 'FLAGGED']).optional(),
  expertise: z.enum(['MEDICAL_PROFESSIONAL', 'LEGAL_EXPERT', 'COMMUNITY_LEADER', 'REGULAR_USER']).optional(),
  expertiseVerified: z.boolean().optional(),
  reason: z.string().optional(),
}).passthrough()

type TierPayload = z.infer<typeof tierPayloadSchema>
type TierAction = typeof tierActions[number]
const forecastTypeSchema = z.enum(['SUPPLY_DEMAND', 'SHELTER_NEEDS', 'MEDICAL_SUPPLY', 'FOOD'])
const smsIdempotencyKeySchema = z.string().trim().min(1).max(255).regex(/^[A-Za-z0-9._:-]+$/)
const outboundSmsSchema = z.object({
  phoneNumber: z.string().regex(/^\+[1-9]\d{6,14}$/),
  message: z.string().trim().min(1).max(1600),
})

const requiredPayloadFields: Partial<Record<TierAction, (keyof TierPayload)[]>> = {
  'find-matches': ['type'],
  'send-sms': ['phoneNumber', 'message'],
  'create-ussd-session': ['phoneNumber'],
  'blockchain-donation': ['donationId', 'amount'],
  'ngo-credentials': ['organizationId'],
  'ingest-ngo-data': ['apiKey', 'feedType', 'data'],
  'process-voice': ['text'],
  'submit-verification': ['voterId', 'entityId', 'voteType', 'expertise'],
  'forecast-resources': ['regionId', 'type'],
  'send-remittance': ['recipientPhone', 'recipientCountry', 'amount', 'senderCurrency', 'recipientCurrency'],
  'create-knowledge': ['title', 'content', 'category', 'language'],
  'search-knowledge': ['query'],
  'submit-review': ['entityId', 'entityType', 'rating', 'text'],
  'emergency-mode': ['regionId', 'modeType', 'expectedDurationHours'],
  'queue-message': ['content', 'type'],
  'register-displacement': ['sourceRegionId', 'destinationRegionId', 'estimatedTravelTime'],
}

const tierActionSchema = z.object({
  action: z.enum(tierActions),
  payload: tierPayloadSchema.default({}),
}).superRefine(({ action, payload }, context) => {
  for (const field of requiredPayloadFields[action] ?? []) {
    const value = payload[field]
    if (value === undefined || value === null || value === '') {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['payload', field],
        message: `${field} is required for ${action}`,
      })
    }
  }
  if (action === 'forecast-resources' && !forecastTypeSchema.safeParse(payload.type).success) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['payload', 'type'],
      message: 'type is not a supported forecast type',
    })
  }
})

function required<T>(value: T | undefined, field: string): T {
  if (value === undefined) throw new Error(`Validated tier action is missing ${field}`)
  return value
}

const adminActions = new Set([
  'send-sms',
  'detect-crises',
  'submit-verification',
  'ngo-credentials',
  'ingest-ngo-data',
  'blockchain-donation',
  'forecast-resources',
  'create-knowledge',
  'admin-dashboard',
  'emergency-mode',
  'predict-displacement',
])

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'tiers:post', 30)
    if (limited) return limited

    const parsed = await parseJson(request, tierActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const action = parsed.data.action
    const payload = parsed.data.payload ?? {}

    if (action === 'find-matches') {
      const user = await getCurrentApplicationUser()
      if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      if (!(await isFeatureEnabled('tier_3_ai_matching', user.id))) {
        return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
      }
      return await handleMatching(payload, user.id)
    }

    const { client: supabase } = await getAuthenticatedServerClient(request)
    const auth = adminActions.has(action)
      ? await requireRole(request, supabase, ['admin', 'moderator'])
      : await requireUser(request, supabase)

    if (auth.error || !auth.user) return auth.error

    const smsIdempotencyKey = action === 'send-sms'
      ? smsIdempotencyKeySchema.safeParse(request.headers.get('idempotency-key'))
      : null
    if (action === 'send-sms' && smsIdempotencyKey && !smsIdempotencyKey.success) {
      return NextResponse.json({ error: 'A valid idempotency-key header is required' }, { status: 400 })
    }

    payload.userId = payload.userId || auth.user.id
    payload.authorId = payload.authorId || auth.user.id
    payload.senderId = payload.senderId || auth.user.id
    payload.reviewerId = payload.reviewerId || auth.user.id

    switch (action) {
      // TIER 3
      // TIER 5
      case 'send-sms':
        if (!(await isFeatureEnabled('tier_5_sms_ussd', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleSendSMS(payload, auth.user.id, required(smsIdempotencyKey?.data, 'idempotency-key'))
      case 'create-ussd-session':
        if (!(await isFeatureEnabled('tier_5_sms_ussd', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleUSSDSession(payload)
      
      // TIER 4
      case 'blockchain-donation':
        if (!(await isFeatureEnabled('tier_4_blockchain', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleBlockchainDonation(payload)

      // TIER 6
      case 'ngo-credentials':
        if (!(await isFeatureEnabled('tier_6_ngo_ingestion', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleNGOCredentials(payload)
      case 'ingest-ngo-data':
        if (!(await isFeatureEnabled('tier_6_ngo_ingestion', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleNGODataIngestion(payload)

      // TIER 7
      case 'enroll-biometric':
        if (!(await isFeatureEnabled('tier_7_biometrics', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleBiometricEnroll(payload)
      case 'verify-biometric':
        if (!(await isFeatureEnabled('tier_7_biometrics', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleBiometricVerify(payload)

      // TIER 8
      case 'emergency-mode':
        if (!(await isFeatureEnabled('tier_8_emergency_mode', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleEmergencyMode(payload)

      case 'process-voice':
        return await handleVoiceCommand(payload)
      case 'detect-crises':
        return await handleCrisisDetection()
      case 'submit-verification':
        return await handleVerification(payload)
      case 'forecast-resources':
        return await handleResourceForecast(payload)
      case 'send-remittance':
        return await handleRemittance(payload)
      case 'create-knowledge':
        return await handleKnowledgeArticle(payload)
      case 'search-knowledge':
        return await handleKnowledgeSearch(payload)
      case 'submit-review':
        return await handlePeerReview(payload)
      case 'admin-dashboard':
        return await handleAdminDashboard(payload)
      case 'queue-message':
        return await handleMessageQueue(payload)
      case 'predict-displacement':
        return await handleDisplacementPrediction()
      case 'register-displacement':
        return await handleDisplacementRegistration(payload)

      default:
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
    }
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'tiers', context: '[API] Error:' })
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 })
  }
}

// Handlers
async function handleSendSMS(payload: TierPayload, actorUserId: string, idempotencyKey: string) {
  const sms = outboundSmsSchema.parse({
    phoneNumber: required(payload.phoneNumber, 'phoneNumber'),
    message: required(payload.message, 'message'),
  })
  const eventId = createHash('sha256')
    .update(JSON.stringify({ actorUserId, idempotencyKey, ...sms }))
    .digest('hex')
  const sent = await inngest.send({
    id: `sms_${eventId}`,
    name: 'sms.bulk-send',
    data: {
      recipients: [{ phone: sms.phoneNumber }],
      message: sms.message,
      idempotencyKey: eventId,
      attempt: 0,
    }
  })
  
  return NextResponse.json({ jobId: sent.ids[0] ?? `sms_${eventId}`, status: 'processing' }, { status: 202 })
}

async function handleUSSDSession(payload: TierPayload) {
  const result = await createUSSDSession(required(payload.phoneNumber, 'phoneNumber'), payload.language || 'en')
  return NextResponse.json(result)
}

async function handleVoiceCommand(payload: TierPayload) {
  const result = await processVoiceCommand({
    text: required(payload.text, 'text'),
    language: payload.language || 'en',
    userId: required(payload.userId, 'userId'),
  })
  return NextResponse.json(result)
}

async function handleMatching(payload: TierPayload, applicationUserId: string) {
  const matches = await findMatches(
    {
      requestType: required(payload.type, 'type'),
      userId: applicationUserId,
      requirements: payload.requirements || {},
      urgency: payload.urgency || 'MEDIUM',
      location: payload.location,
      preferences: payload.preferences,
    },
  )
  return NextResponse.json({ matches })
}

async function handleCrisisDetection() {
  const signals = await monitorCrisisSources()
  return NextResponse.json({ signals })
}

async function handleVerification(payload: TierPayload) {
  await submitVerificationVote({
    voterId: required(payload.voterId, 'voterId'),
    entityId: required(payload.entityId, 'entityId'),
    voteType: required(payload.voteType, 'voteType'),
    voterExpertise: required(payload.expertise, 'expertise'),
    expertiseVerified: payload.expertiseVerified || false,
    reason: payload.reason,
  })
  return NextResponse.json({ success: true })
}

async function handleNGOCredentials(payload: TierPayload) {
  const creds = await createNGOAPICredentials(required(payload.organizationId, 'organizationId'))
  return NextResponse.json(creds)
}

async function handleNGODataIngestion(payload: TierPayload) {
  await ingestNGOData(required(payload.apiKey, 'apiKey'), {
    feedType: required(payload.feedType, 'feedType'),
    data: required(payload.data, 'data'),
    timestamp: new Date(),
  })
  return NextResponse.json({ success: true })
}

async function handleBlockchainDonation(payload: TierPayload) {
  const result = await recordDonationOnBlockchain(
    required(payload.donationId, 'donationId'),
    required(payload.amount, 'amount'),
    payload.network || 'POLYGON',
  )
  return NextResponse.json(result)
}

async function handleResourceForecast(payload: TierPayload) {
  const forecast = await generateForecast({
    regionId: required(payload.regionId, 'regionId'),
    forecastType: forecastTypeSchema.parse(required(payload.type, 'type')),
    horizonDays: payload.horizonDays || 14,
  })
  return NextResponse.json(forecast)
}

async function handleRemittance(payload: TierPayload) {
  const result = await sendRemittance({
    senderId: required(payload.senderId, 'senderId'),
    recipientPhone: required(payload.recipientPhone, 'recipientPhone'),
    recipientCountry: required(payload.recipientCountry, 'recipientCountry'),
    amount: required(payload.amount, 'amount'),
    senderCurrency: required(payload.senderCurrency, 'senderCurrency'),
    recipientCurrency: required(payload.recipientCurrency, 'recipientCurrency'),
  })
  return NextResponse.json(result)
}

async function handleKnowledgeArticle(payload: TierPayload) {
  const articleId = await createArticle({
    title: required(payload.title, 'title'),
    content: required(payload.content, 'content'),
    category: required(payload.category, 'category'),
    language: required(payload.language, 'language'),
    authorId: required(payload.authorId, 'authorId'),
  })
  return NextResponse.json({ articleId })
}

async function handleKnowledgeSearch(payload: TierPayload) {
  const results = await searchKnowledge(required(payload.query, 'query'), payload.category, payload.language)
  return NextResponse.json({ results })
}

async function handleBiometricEnroll(payload: TierPayload) {
  const result = await enrollBiometric({
    userId: required(payload.userId, 'userId'),
    faceImage: payload.faceImage ? new Blob([Buffer.from(payload.faceImage, 'base64')]) : undefined,
  })
  return NextResponse.json(result)
}

async function handleBiometricVerify(payload: TierPayload) {
  const userId = required(payload.userId, 'userId')
  const result = await verifyBiometric(userId, { userId }, payload.method || 'FACIAL')
  return NextResponse.json(result)
}

async function handlePeerReview(payload: TierPayload) {
  const reviewId = await submitPeerReview({
    reviewerId: required(payload.reviewerId, 'reviewerId'),
    entityId: required(payload.entityId, 'entityId'),
    entityType: required(payload.entityType, 'entityType'),
    rating: required(payload.rating, 'rating'),
    categories: payload.categories || {},
    reviewText: required(payload.text, 'text'),
    reviewerStatus: payload.reviewerStatus || 'REGULAR_USER',
  })
  return NextResponse.json({ reviewId })
}

async function handleAdminDashboard(payload: TierPayload) {
  const dashboard = await getDashboardData(payload.regionId)
  return NextResponse.json(dashboard)
}

async function handleEmergencyMode(payload: TierPayload) {
  await activateEmergencyMode({
    regionId: required(payload.regionId, 'regionId'),
    modeType: required(payload.modeType, 'modeType'),
    expectedDurationHours: required(payload.expectedDurationHours, 'expectedDurationHours'),
  })
  return NextResponse.json({ success: true })
}

async function handleMessageQueue(payload: TierPayload) {
  const messageId = await queueMessage(
    required(payload.userId, 'userId'),
    required(payload.content, 'content'),
    required(payload.type, 'type'),
    payload.recipientId,
  )
  return NextResponse.json({ messageId })
}

async function handleDisplacementPrediction() {
  const predictions = await predictDisplacementFlows()
  return NextResponse.json({ predictions })
}

async function handleDisplacementRegistration(payload: TierPayload) {
  const trackingId = await registerDisplacementFlow(
    required(payload.userId, 'userId'),
    required(payload.sourceRegionId, 'sourceRegionId'),
    required(payload.destinationRegionId, 'destinationRegionId'),
    required(payload.estimatedTravelTime, 'estimatedTravelTime'),
  )
  return NextResponse.json({ trackingId })
}
