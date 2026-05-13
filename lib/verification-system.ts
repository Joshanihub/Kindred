import { createClient } from '@supabase/supabase-js'
import { Database } from '@/lib/types'

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export interface VerificationEntity {
  id: string
  type: 'ORGANIZATION' | 'MENTOR' | 'AID_CENTER' | 'HELPER'
  name: string
  description?: string
  credentials?: string[]
}

export interface VerificationVote {
  voterId: string
  entityId: string
  voteType: 'VERIFIED' | 'UNVERIFIED' | 'FLAGGED'
  voterExpertise: 'MEDICAL_PROFESSIONAL' | 'LEGAL_EXPERT' | 'COMMUNITY_LEADER' | 'REGULAR_USER'
  expertiseVerified: boolean
  reason?: string
}

// Submit verification vote
export async function submitVerificationVote(vote: VerificationVote): Promise<void> {
  try {
    // Check if user is verified professional
    const { data: voterProfile } = await supabase
      .from('users')
      .select('expertise, credentials_verified')
      .eq('id', vote.voterId)
      .single()

    let voteWeight = 1.0

    // Professional votes have 3x weight
    if (voterProfile?.credentials_verified) {
      voteWeight = 3.0
    }

    // Insert vote
    const { error } = await supabase.from('verification_votes').insert({
      entity_id: vote.entityId,
      entity_type: vote.voteType === 'FLAGGED' ? 'ORGANIZATION' : 'MENTOR',
      voter_id: vote.voterId,
      vote_type: vote.voteType,
      vote_reason: vote.reason,
      voter_expertise: vote.voterExpertise,
      expertise_verified: voterProfile?.credentials_verified || false,
      vote_weight: voteWeight,
    })

    if (error) throw error

    // Update verification badge
    await updateVerificationBadge(vote.entityId, vote.voteType)
  } catch (error) {
    console.error('[Verification] Vote error:', error)
    throw error
  }
}

async function updateVerificationBadge(entityId: string, voteType: string): Promise<void> {
  try {
    // Count votes
    const { data: votes, error } = await supabase
      .from('verification_votes')
      .select('vote_type, vote_weight')
      .eq('entity_id', entityId)

    if (error) throw error

    // Calculate weighted scores
    let verifiedCount = 0
    let flaggedCount = 0

    for (const vote of votes || []) {
      if (vote.vote_type === 'VERIFIED') {
        verifiedCount += vote.vote_weight || 1
      } else if (vote.vote_type === 'FLAGGED') {
        flaggedCount += vote.vote_weight || 1
      }
    }

    const totalVotes = verifiedCount + flaggedCount
    const verificationScore = totalVotes > 0 ? verifiedCount / totalVotes : 0

    // Update or create badge
    const { data: existingBadge } = await supabase
      .from('verification_badges')
      .select('id')
      .eq('entity_id', entityId)
      .single()

    if (existingBadge) {
      await supabase
        .from('verification_badges')
        .update({
          verified_count: verifiedCount,
          flagged_count: flaggedCount,
          verification_score: verificationScore,
          is_active: verificationScore > 0.7, // Active if >70% verified
        })
        .eq('id', existingBadge.id)
    } else {
      await supabase.from('verification_badges').insert({
        entity_id: entityId,
        entity_type: 'MENTOR',
        badge_type: 'GENERAL_VERIFIED',
        verified_count: verifiedCount,
        flagged_count: flaggedCount,
        verification_score: verificationScore,
        is_active: verificationScore > 0.7,
      })
    }
  } catch (error) {
    console.error('[Verification] Badge update error:', error)
  }
}

// Get verification status
export async function getVerificationStatus(
  entityId: string
): Promise<{
  score: number
  badges: string[]
  isVerified: boolean
  verifiedCount: number
  flaggedCount: number
}> {
  try {
    const { data: badge, error } = await supabase
      .from('verification_badges')
      .select('*')
      .eq('entity_id', entityId)
      .single()

    if (error) {
      return {
        score: 0,
        badges: [],
        isVerified: false,
        verifiedCount: 0,
        flaggedCount: 0,
      }
    }

    return {
      score: badge.verification_score || 0,
      badges: badge.is_active ? [badge.badge_type] : [],
      isVerified: badge.is_active,
      verifiedCount: badge.verified_count || 0,
      flaggedCount: badge.flagged_count || 0,
    }
  } catch (error) {
    console.error('[Verification] Status error:', error)
    return {
      score: 0,
      badges: [],
      isVerified: false,
      verifiedCount: 0,
      flaggedCount: 0,
    }
  }
}

// Verify mentor credentials
export async function verifyMentorCredentials(mentorId: string, credentialType: string, issuer: string): Promise<boolean> {
  try {
    // In production: Verify with actual credential issuer (medical board, bar association, etc)

    const { error } = await supabase
      .from('mentors')
      .update({
        credentials_verified: true,
        credentials: [{ type: credentialType, issuer, verifiedAt: new Date() }],
      })
      .eq('id', mentorId)

    if (error) throw error

    // Auto-create medical/legal badge if verified
    await supabase.from('verification_badges').insert({
      entity_id: mentorId,
      entity_type: 'MENTOR',
      badge_type: credentialType === 'MD' ? 'MEDICAL_VERIFIED' : 'LEGAL_VERIFIED',
      verified_count: 3, // Bootstrap with credibility
      verification_score: 1.0,
      is_active: true,
    })

    return true
  } catch (error) {
    console.error('[Verification] Credential error:', error)
    return false
  }
}

// Flag suspicious entity
export async function flagEntity(
  entityId: string,
  entityType: string,
  reason: string,
  reportedBy: string
): Promise<void> {
  try {
    // Create flag record
    const { error } = await supabase.from('verification_votes').insert({
      entity_id: entityId,
      entity_type: entityType,
      voter_id: reportedBy,
      vote_type: 'FLAGGED',
      vote_reason: reason,
      voter_expertise: 'REGULAR_USER',
      expertise_verified: false,
      vote_weight: 1.0,
    })

    if (error) throw error

    // Update badge
    await updateVerificationBadge(entityId, 'FLAGGED')

    // Alert moderators if multiple flags
    const { data: flagCount } = await supabase
      .from('verification_votes')
      .select('id', { count: 'exact' })
      .eq('entity_id', entityId)
      .eq('vote_type', 'FLAGGED')

    if ((flagCount?.length || 0) > 3) {
      await notifyModerators(entityId, entityType, reason)
    }
  } catch (error) {
    console.error('[Verification] Flag error:', error)
  }
}

async function notifyModerators(entityId: string, entityType: string, reason: string): Promise<void> {
  // Get moderators
  const { data: moderators } = await supabase.from('users').select('id, email').eq('role', 'MODERATOR')

  // Send notifications
  console.log(`[Verification] Alerting ${moderators?.length || 0} moderators`)
}

// Verification badge display component data
export async function getVerificationBadges(entityId: string): Promise<string[]> {
  try {
    const { data: badges, error } = await supabase
      .from('verification_badges')
      .select('badge_type')
      .eq('entity_id', entityId)
      .eq('is_active', true)

    if (error) return []

    return badges?.map((b) => b.badge_type) || []
  } catch {
    return []
  }
}

// Batch verification for organizations
export async function verifyOrganization(
  orgId: string,
  credentials: {
    registrationNumber: string
    country: string
    registrationDate: string
  }
): Promise<boolean> {
  try {
    // Verify with official registration databases
    // This is a placeholder - real implementation would check:
    // - NGO registration databases
    // - Charity commissions
    // - UN recognized organizations

    const isValid = await validateRegistration(credentials)

    if (isValid) {
      await supabase
        .from('organizations')
        .update({
          verified: true,
          verification_source: 'OFFICIAL_REGISTRATION',
        })
        .eq('id', orgId)

      // Create badge
      await supabase.from('verification_badges').insert({
        entity_id: orgId,
        entity_type: 'ORGANIZATION',
        badge_type: 'ORGANIZATION_VERIFIED',
        verified_count: 5, // Official verification
        verification_score: 1.0,
        is_active: true,
      })

      return true
    }

    return false
  } catch (error) {
    console.error('[Verification] Org verification error:', error)
    return false
  }
}

async function validateRegistration(credentials: any): Promise<boolean> {
  // Placeholder for official registration validation
  // In production, would call:
  // - UN NGO registration
  // - Charity Commission APIs
  // - Country-specific NGO databases

  return true
}

// Verification score calculation
export function calculateVerificationScore(verifiedVotes: number, flaggedVotes: number): number {
  const total = verifiedVotes + flaggedVotes
  if (total === 0) return 0

  const verificationRatio = verifiedVotes / total
  const confidence = Math.min(total / 10, 1) // Boost confidence with more votes

  return verificationRatio * confidence
}

// Reputation system
export async function updateReputation(userId: string, change: number): Promise<void> {
  try {
    const { data: user } = await supabase.from('users').select('reputation').eq('id', userId).single()

    const newReputation = (user?.reputation || 0) + change

    await supabase.from('users').update({ reputation: newReputation }).eq('id', userId)
  } catch (error) {
    console.error('[Verification] Reputation error:', error)
  }
}
