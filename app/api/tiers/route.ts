import { NextRequest, NextResponse } from 'next/server'
import { getServerSupabase } from '@/lib/supabase'
import { parseJson, rateLimit, requireRole, requireUser } from '@/lib/api-security'
import { z } from 'zod'
import { sendSMS, createUSSDSession } from '@/lib/sms-ussd-service'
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

const supabase = getServerSupabase()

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

// TIER 5: SMS/USSD
export async function POST(request: NextRequest) {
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
      case 'send-sms':
        return await handleSendSMS(payload)
      case 'create-ussd-session':
        return await handleUSSDSession(payload)
      case 'process-voice':
        return await handleVoiceCommand(payload)
      case 'find-matches':
        return await handleMatching(payload)
      case 'detect-crises':
        return await handleCrisisDetection()
      case 'submit-verification':
        return await handleVerification(payload)

      // TIER 6
      case 'ngo-credentials':
        return await handleNGOCredentials(payload)
      case 'ingest-ngo-data':
        return await handleNGODataIngestion(payload)
      case 'blockchain-donation':
        return await handleBlockchainDonation(payload)
      case 'forecast-resources':
        return await handleResourceForecast(payload)
      case 'send-remittance':
        return await handleRemittance(payload)
      case 'create-knowledge':
        return await handleKnowledgeArticle(payload)
      case 'search-knowledge':
        return await handleKnowledgeSearch(payload)

      // TIER 7
      case 'enroll-biometric':
        return await handleBiometricEnroll(payload)
      case 'verify-biometric':
        return await handleBiometricVerify(payload)
      case 'submit-review':
        return await handlePeerReview(payload)
      case 'admin-dashboard':
        return await handleAdminDashboard(payload)

      // TIER 8
      case 'emergency-mode':
        return await handleEmergencyMode(payload)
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
    console.error('[API] Error:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 })
  }
}

// Handlers
async function handleSendSMS(payload: any) {
  const result = await sendSMS({
    phoneNumber: payload.phoneNumber,
    messageText: payload.message,
    messageType: payload.type || 'ALERT',
    userId: payload.userId,
  })
  return NextResponse.json(result)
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
