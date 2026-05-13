import { createClient } from '@supabase/supabase-js'
import { Database } from '@/lib/types'

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export interface PeerReview {
  reviewerId: string
  entityId: string
  entityType: 'MENTOR' | 'ORGANIZATION' | 'AID_CENTER'
  rating: number // 1-5
  categories: Record<string, number>
  reviewText: string
  reviewerStatus: 'VERIFIED_USER' | 'BENEFICIARY' | 'EXPERT' | 'COMMUNITY_LEADER'
}

// Submit peer review
export async function submitPeerReview(review: PeerReview): Promise<string> {
  try {
    const { data, error } = await supabase
      .from('peer_reviews')
      .insert({
        reviewer_id: review.reviewerId,
        reviewed_entity_id: review.entityId,
        reviewed_entity_type: review.entityType,
        rating_stars: review.rating,
        review_text: review.reviewText,
        review_categories: review.categories,
        reviewer_status: review.reviewerStatus,
        status: 'PUBLISHED',
        created_at: new Date(),
      })
      .select()
      .single()

    if (error) throw error

    // Update entity rating
    await updateEntityRating(review.entityId, review.entityType)

    return data.id
  } catch (error) {
    console.error('[Peer Review] Submission error:', error)
    throw error
  }
}

// Update entity average rating
async function updateEntityRating(entityId: string, entityType: string): Promise<void> {
  try {
    // Get all reviews for entity
    const { data: reviews, error } = await supabase
      .from('peer_reviews')
      .select('rating_stars')
      .eq('reviewed_entity_id', entityId)
      .eq('reviewed_entity_type', entityType)

    if (error) throw error

    // Calculate average
    const ratings = reviews?.map((r) => r.rating_stars) || []
    const avgRating = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0

    // Update entity table
    const table = entityType === 'MENTOR' ? 'mentors' : entityType === 'ORGANIZATION' ? 'organizations' : 'aid_centers'

    await supabase
      .from(table)
      .update({ rating: avgRating })
      .eq('id', entityId)
  } catch (error) {
    console.error('[Peer Review] Rating update error:', error)
  }
}

// Get reviews for entity
export async function getEntityReviews(entityId: string, entityType: string): Promise<any[]> {
  try {
    const { data, error } = await supabase
      .from('peer_reviews')
      .select('*')
      .eq('reviewed_entity_id', entityId)
      .eq('reviewed_entity_type', entityType)
      .eq('status', 'PUBLISHED')
      .order('created_at', { ascending: false })

    if (error) throw error

    return data || []
  } catch (error) {
    console.error('[Peer Review] Get reviews error:', error)
    return []
  }
}

// Flag review as inaccurate
export async function flagReview(reviewId: string, reason: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('peer_reviews')
      .update({
        flag_count: 1, // Mark as flagged
        status: 'FLAGGED',
      })
      .eq('id', reviewId)

    if (error) throw error

    // Alert moderators if multiple flags
    console.log(`[Peer Review] Review ${reviewId} flagged: ${reason}`)
  } catch (error) {
    console.error('[Peer Review] Flag error:', error)
  }
}

// Mark review as helpful
export async function markReviewHelpful(reviewId: string): Promise<void> {
  try {
    const { data: review } = await supabase
      .from('peer_reviews')
      .select('is_helpful_count')
      .eq('id', reviewId)
      .single()

    await supabase
      .from('peer_reviews')
      .update({ is_helpful_count: (review?.is_helpful_count || 0) + 1 })
      .eq('id', reviewId)
  } catch (error) {
    console.error('[Peer Review] Helpful error:', error)
  }
}

// Get rating summary for entity
export async function getRatingSummary(entityId: string, entityType: string): Promise<any> {
  try {
    const { data: reviews, error } = await supabase
      .from('peer_reviews')
      .select('rating_stars, review_categories')
      .eq('reviewed_entity_id', entityId)
      .eq('reviewed_entity_type', entityType)

    if (error) throw error

    const ratings = reviews?.map((r) => r.rating_stars) || []
    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }

    for (const rating of ratings) {
      distribution[rating as keyof typeof distribution]++
    }

    const avgRating = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0

    // Aggregate category ratings
    const categoryAverages: Record<string, number> = {}
    for (const review of reviews || []) {
      for (const [cat, score] of Object.entries(review.review_categories || {})) {
        if (!categoryAverages[cat]) categoryAverages[cat] = []
        categoryAverages[cat].push(score)
      }
    }

    for (const [cat, scores] of Object.entries(categoryAverages)) {
      categoryAverages[cat] = scores.reduce((a: number, b: number) => a + b, 0) / scores.length
    }

    return {
      averageRating: avgRating,
      totalReviews: ratings.length,
      distribution,
      categoryAverages,
    }
  } catch (error) {
    console.error('[Peer Review] Summary error:', error)
    return null
  }
}

// Get helpful reviews
export async function getHelpfulReviews(entityId: string, limit: number = 5): Promise<any[]> {
  try {
    const { data, error } = await supabase
      .from('peer_reviews')
      .select('*')
      .eq('reviewed_entity_id', entityId)
      .eq('status', 'PUBLISHED')
      .order('is_helpful_count', { ascending: false })
      .limit(limit)

    if (error) throw error

    return data || []
  } catch (error) {
    console.error('[Peer Review] Helpful reviews error:', error)
    return []
  }
}
