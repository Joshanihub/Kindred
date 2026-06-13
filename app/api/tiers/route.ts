import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireRole, requireUser } from '@/lib/api-security'
import { z } from 'zod'
import { sendSMS, createUSSDSession } from '@/lib/sms-ussd-service'
import { inngest } from '@/inngest/client'
import { processVoiceCommand } from '@/lib/voice-interface'
import { findMatches } from '@/lib/ai-matching-engine'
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

const tierActionSchema = z.object({
  action: z.string().trim().min(2).max(80),
  payload: z.record(z.any()).optional().default({}),
})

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
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request);
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: request.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: 'POST',
    status: 'attempt',
    rlsEnforced: true,
  }));

  try {
    const limited = await rateLimit(request, 'tiers:post', 30)
    if (limited) return limited

    const parsed = await parseJson(request, tierActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const action = parsed.data.action
    const payload = parsed.data.payload ?? {}
    const auth = adminActions.has(action)
      ? await requireRole(request, supabase, ['admin', 'moderator'])
      : await requireUser(request, supabase)

    if (auth.error || !auth.user) return auth.error

    payload.userId = payload.userId || auth.user.id
    payload.authorId = payload.authorId || auth.user.id
    payload.senderId = payload.senderId || auth.user.id
    payload.reviewerId = payload.reviewerId || auth.user.id

    switch (action) {
      // TIER 3
      case 'find-matches':
        if (!(await isFeatureEnabled(request, 'tier_3_ai_matching', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleMatching(payload)

      // TIER 5
      case 'send-sms':
        if (!(await isFeatureEnabled(request, 'tier_5_sms_ussd', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleSendSMS(payload)
      case 'create-ussd-session':
        if (!(await isFeatureEnabled(request, 'tier_5_sms_ussd', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleUSSDSession(payload)
      
      // TIER 4
      case 'blockchain-donation':
        if (!(await isFeatureEnabled(request, 'tier_4_blockchain', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleBlockchainDonation(payload)

      // TIER 6
      case 'ngo-credentials':
        if (!(await isFeatureEnabled(request, 'tier_6_ngo_ingestion', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleNGOCredentials(payload)
      case 'ingest-ngo-data':
        if (!(await isFeatureEnabled(request, 'tier_6_ngo_ingestion', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleNGODataIngestion(payload)

      // TIER 7
      case 'enroll-biometric':
        if (!(await isFeatureEnabled(request, 'tier_7_biometrics', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleBiometricEnroll(payload)
      case 'verify-biometric':
        if (!(await isFeatureEnabled(request, 'tier_7_biometrics', payload.userId))) {
          return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
        }
        return await handleBiometricVerify(payload)

      // TIER 8
      case 'emergency-mode':
        if (!(await isFeatureEnabled(request, 'tier_8_emergency_mode', payload.userId))) {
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
async function handleSendSMS(payload: any) {
  await inngest.send({
    name: 'sms.bulk-send',
    data: {
      recipients: [{ phone: payload.phoneNumber }],
      message: payload.message,
    }
  })
  
  return NextResponse.json({ jobId: 'queued', status: 'processing' }, { status: 202 })
}

async function handleUSSDSession(payload: any) {
  const result = await createUSSDSession(payload.phoneNumber, payload.language || 'en')
  return NextResponse.json(result)
}

async function handleVoiceCommand(payload: any) {
  const result = await processVoiceCommand({
    text: payload.text,
    language: payload.language || 'en',
    userId: payload.userId,
  })
  return NextResponse.json(result)
}

async function handleMatching(payload: any) {
  const matches = await findMatches({
    requestType: payload.type,
    userId: payload.userId,
    requirements: payload.requirements || {},
    urgency: payload.urgency || 'MEDIUM',
    location: payload.location,
    preferences: payload.preferences,
  })
  return NextResponse.json({ matches })
}

async function handleCrisisDetection() {
  const signals = await monitorCrisisSources()
  return NextResponse.json({ signals })
}

async function handleVerification(payload: any) {
  await submitVerificationVote({
    voterId: payload.voterId,
    entityId: payload.entityId,
    voteType: payload.voteType,
    voterExpertise: payload.expertise,
    expertiseVerified: payload.expertiseVerified || false,
    reason: payload.reason,
  })
  return NextResponse.json({ success: true })
}

async function handleNGOCredentials(payload: any) {
  const creds = await createNGOAPICredentials(payload.organizationId)
  return NextResponse.json(creds)
}

async function handleNGODataIngestion(payload: any) {
  await ingestNGOData(payload.apiKey, {
    feedType: payload.feedType,
    data: payload.data,
    timestamp: new Date(),
  })
  return NextResponse.json({ success: true })
}

async function handleBlockchainDonation(payload: any) {
  const result = await recordDonationOnBlockchain(payload.donationId, payload.amount, payload.network || 'POLYGON')
  return NextResponse.json(result)
}

async function handleResourceForecast(payload: any) {
  const forecast = await generateForecast({
    regionId: payload.regionId,
    forecastType: payload.type,
    horizonDays: payload.horizonDays || 14,
  })
  return NextResponse.json(forecast)
}

async function handleRemittance(payload: any) {
  const result = await sendRemittance({
    senderId: payload.senderId,
    recipientPhone: payload.recipientPhone,
    recipientCountry: payload.recipientCountry,
    amount: payload.amount,
    senderCurrency: payload.senderCurrency,
    recipientCurrency: payload.recipientCurrency,
  })
  return NextResponse.json(result)
}

async function handleKnowledgeArticle(payload: any) {
  const articleId = await createArticle({
    title: payload.title,
    content: payload.content,
    category: payload.category,
    language: payload.language,
    authorId: payload.authorId,
  })
  return NextResponse.json({ articleId })
}

async function handleKnowledgeSearch(payload: any) {
  const results = await searchKnowledge(payload.query, payload.category, payload.language)
  return NextResponse.json({ results })
}

async function handleBiometricEnroll(payload: any) {
  const result = await enrollBiometric({
    userId: payload.userId,
    faceImage: payload.faceImage ? new Blob([Buffer.from(payload.faceImage, 'base64')]) : undefined,
  })
  return NextResponse.json(result)
}

async function handleBiometricVerify(payload: any) {
  const result = await verifyBiometric(payload.userId, { userId: payload.userId }, payload.method || 'FACIAL')
  return NextResponse.json(result)
}

async function handlePeerReview(payload: any) {
  const reviewId = await submitPeerReview({
    reviewerId: payload.reviewerId,
    entityId: payload.entityId,
    entityType: payload.entityType,
    rating: payload.rating,
    categories: payload.categories || {},
    reviewText: payload.text,
    reviewerStatus: payload.reviewerStatus || 'REGULAR_USER',
  })
  return NextResponse.json({ reviewId })
}

async function handleAdminDashboard(payload: any) {
  const dashboard = await getDashboardData(payload.regionId)
  return NextResponse.json(dashboard)
}

async function handleEmergencyMode(payload: any) {
  await activateEmergencyMode({
    regionId: payload.regionId,
    modeType: payload.modeType,
    expectedDurationHours: payload.expectedDurationHours,
  })
  return NextResponse.json({ success: true })
}

async function handleMessageQueue(payload: any) {
  const messageId = await queueMessage(payload.userId, payload.content, payload.type, payload.recipientId)
  return NextResponse.json({ messageId })
}

async function handleDisplacementPrediction() {
  const predictions = await predictDisplacementFlows()
  return NextResponse.json({ predictions })
}

async function handleDisplacementRegistration(payload: any) {
  const trackingId = await registerDisplacementFlow(
    payload.userId,
    payload.sourceRegionId,
    payload.destinationRegionId,
    payload.estimatedTravelTime
  )
  return NextResponse.json({ trackingId })
}
