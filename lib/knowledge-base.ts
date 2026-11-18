import { createDatabaseClient } from '@/lib/postgres'

const database = createDatabaseClient()

export interface KnowledgeArticle {
  title: string
  content: string
  category: string
  language: string
  authorId: string
  expertVerified?: boolean
}

export interface KnowledgeArticleRecord {
  id: string
  title: string
  content: string
  category: string
  language: string
  status: string
  view_count?: number | null
  helpful_count?: number | null
  [key: string]: unknown
}

// Create knowledge article
export async function createArticle(article: KnowledgeArticle): Promise<string> {
  try {
    const { data, error } = await database
      .from('knowledge_articles')
      .insert({
        title: article.title,
        content: article.content,
        category: article.category,
        language: article.language,
        author_id: article.authorId,
        status: 'DRAFT',
        expert_verified: false,
      })
      .select()
      .single()

    if (error) throw error

    return data.id
  } catch (error) {
    console.error('[Knowledge Base] Creation error:', error)
    throw error
  }
}

// Search knowledge base
export async function searchKnowledge(query: string, category?: string, language?: string): Promise<KnowledgeArticleRecord[]> {
  try {
    let qb = database
      .from('knowledge_articles')
      .select('*')
      .eq('status', 'PUBLISHED')
      .textSearch('title', query, { type: 'websearch' })

    if (category) {
      qb = qb.eq('category', category)
    }

    if (language) {
      qb = qb.eq('language', language)
    }

    const { data, error } = await qb.order('view_count', { ascending: false }).limit(10)

    if (error) throw error

    return data || []
  } catch (error) {
    console.error('[Knowledge Base] Search error:', error)
    return []
  }
}

// Get article by ID
export async function getArticle(articleId: string): Promise<KnowledgeArticleRecord | null> {
  try {
    const { data, error } = await database
      .from('knowledge_articles')
      .select('*')
      .eq('id', articleId)
      .single()

    if (error) throw error
    if (!data) return null

    // Increment view count
    await database
      .from('knowledge_articles')
      .update({ view_count: (data.view_count || 0) + 1 })
      .eq('id', articleId)

    return data
  } catch (error) {
    console.error('[Knowledge Base] Get article error:', error)
    return null
  }
}

// Vote on article helpfulness
export async function voteArticle(articleId: string, userId: string, isHelpful: boolean): Promise<void> {
  try {
    const voteType = isHelpful ? 'HELPFUL' : 'NOT_HELPFUL'

    // Check if already voted
    const { data: existingVote } = await database
      .from('knowledge_votes')
      .select('id')
      .eq('article_id', articleId)
      .eq('user_id', userId)
      .single()

    if (existingVote) {
      // Update existing vote
      await database.from('knowledge_votes').update({ vote_type: voteType }).eq('id', existingVote.id)
    } else {
      // Create new vote
      await database.from('knowledge_votes').insert({
        article_id: articleId,
        user_id: userId,
        vote_type: voteType,
      })
    }

    // Update article helpful count
    const { data: article } = await database
      .from('knowledge_articles')
      .select('helpful_count')
      .eq('id', articleId)
      .single()

    const newCount = (article?.helpful_count || 0) + (isHelpful ? 1 : 0)

    await database.from('knowledge_articles').update({ helpful_count: newCount }).eq('id', articleId)
  } catch (error) {
    console.error('[Knowledge Base] Vote error:', error)
  }
}

// Get articles by category
export async function getArticlesByCategory(category: string, language?: string, limit: number = 20): Promise<KnowledgeArticleRecord[]> {
  try {
    let qb = database
      .from('knowledge_articles')
      .select('*')
      .eq('category', category)
      .eq('status', 'PUBLISHED')

    if (language) {
      qb = qb.eq('language', language)
    }

    const { data, error } = await qb.order('helpful_count', { ascending: false }).limit(limit)

    if (error) throw error

    return data || []
  } catch (error) {
    console.error('[Knowledge Base] Get by category error:', error)
    return []
  }
}

// Expert verify article
export async function verifyArticleAsExpert(articleId: string, expertId: string, approved: boolean, notes?: string): Promise<void> {
  try {
    const { error } = await database
      .from('knowledge_articles')
      .update({
        expert_verified: approved,
        expert_id: expertId,
        verification_notes: notes,
        status: approved ? 'PUBLISHED' : 'DRAFT',
      })
      .eq('id', articleId)

    if (error) throw error
  } catch (error) {
    console.error('[Knowledge Base] Verification error:', error)
  }
}

// Default knowledge base articles (seeding)
export async function seedKnowledgeBase(): Promise<void> {
  const articles = [
    {
      title: 'How to Stay Safe During a Conflict',
      content: `1. Know the danger zones in your area
2. Have an emergency kit ready
3. Listen to local authorities
4. Keep your family together
5. Have a communication plan`,
      category: 'SURVIVAL',
      language: 'en',
      author_id: 'admin',
    },
    {
      title: 'Basic First Aid for Wounds',
      content: `1. Stop the bleeding with clean cloth
2. Clean the wound with water
3. Apply antiseptic if available
4. Cover with sterile bandage
5. Seek medical help if severe`,
      category: 'MEDICAL',
      language: 'en',
      author_id: 'admin',
    },
    {
      title: 'Mental Health Support Resources',
      content: `If you are experiencing trauma or mental health challenges:
- Talk to someone you trust
- Call our mental health hotline
- Join a support group
- Practice self-care
- Seek professional help when needed`,
      category: 'MENTAL_HEALTH',
      language: 'en',
      author_id: 'admin',
    },
    {
      title: 'How to Request Asylum',
      content: `1. Contact UNHCR office in your location
2. Gather documentation
3. Apply at immigration authority
4. Attend interview
5. Receive decision`,
      category: 'LEGAL',
      language: 'en',
      author_id: 'admin',
    },
    {
      title: 'Finding Clean Water Sources',
      content: `If safe water is not available:
- Boil water for 1 minute
- Use water purification tablets
- Store in clean containers
- Use less than 3 minutes old
- Drink regularly to stay healthy`,
      category: 'SURVIVAL',
      language: 'en',
      author_id: 'admin',
    },
  ]

  try {
    for (const article of articles) {
      const { error } = await database
        .from('knowledge_articles')
        .insert({
          ...article,
          status: 'PUBLISHED',
          expert_verified: true,
          created_at: new Date(),
        })
        .select()

      if (error && error.code !== '23505') {
        // 23505 = unique constraint, skip duplicates
        console.error('[Knowledge Base] Seed error:', error)
      }
    }

    console.log('[Knowledge Base] Seeded default articles')
  } catch (error) {
    console.error('[Knowledge Base] Seeding error:', error)
  }
}

// Get trending articles
export async function getTrendingArticles(language?: string, limit: number = 10): Promise<KnowledgeArticleRecord[]> {
  try {
    let qb = database
      .from('knowledge_articles')
      .select('*')
      .eq('status', 'PUBLISHED')

    if (language) {
      qb = qb.eq('language', language)
    }

    const { data, error } = await qb.order('view_count', { ascending: false }).limit(limit)

    if (error) throw error

    return data || []
  } catch (error) {
    console.error('[Knowledge Base] Trending error:', error)
    return []
  }
}
