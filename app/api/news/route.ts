import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const crisis_id = searchParams.get('crisis_id')
    const language = searchParams.get('language') || 'en'

    let query = supabase
      .from('news_articles')
      .select('*')
      .eq('language_code', language)

    if (crisis_id) {
      query = query.eq('crisis_id', crisis_id)
    }

    const { data, error } = await query.order('published_date', { ascending: false })

    if (error) throw error

    return NextResponse.json({ articles: data || [] })
  } catch (error) {
    console.error('Error fetching news:', error)
    return NextResponse.json(
      { error: 'Failed to fetch news' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      action, // post_article, flag_misinformation
      source_id,
      title,
      content,
      language_code,
      crisis_id,
      article_url,
      published_date,
      article_id,
      flagged_reason
    } = await request.json()

    if (action === 'post_article') {
      const { data, error } = await supabase
        .from('news_articles')
        .insert([{
          source_id,
          title,
          content,
          language_code,
          crisis_id,
          article_url,
          published_date: published_date || new Date()
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ article: data?.[0] }, { status: 201 })
    }

    if (action === 'flag_misinformation') {
      const { data, error } = await supabase
        .from('news_articles')
        .update({
          misinformation_flag: true,
          flagged_reason
        })
        .eq('id', article_id)
        .select()

      if (error) throw error
      return NextResponse.json({ article: data?.[0] })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in news:', error)
    return NextResponse.json(
      { error: 'Failed to process news request' },
      { status: 500 }
    )
  }
}
