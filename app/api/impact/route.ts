import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // donor_impact, campaign_metrics, stories
    const donor_id = searchParams.get('donor_id')
    const campaign_id = searchParams.get('campaign_id')

    if (endpoint === 'donor_impact') {
      const { data, error } = await supabase
        .from('donor_impact_metrics')
        .select('*')
        .eq('donor_id', donor_id)

      if (error) throw error
      return NextResponse.json({ impact: data?.[0] || null })
    }

    if (endpoint === 'campaign_metrics') {
      const { data, error } = await supabase
        .from('campaign_outcome_metrics')
        .select('*')
        .eq('campaign_id', campaign_id)

      if (error) throw error
      return NextResponse.json({ metrics: data || [] })
    }

    if (endpoint === 'stories') {
      const { data, error } = await supabase
        .from('beneficiary_impact_stories')
        .select('*')
        .eq('approved', true)
        .limit(10)

      if (error) throw error
      return NextResponse.json({ stories: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    console.error('Error fetching impact data:', error)
    return NextResponse.json(
      { error: 'Failed to fetch impact data' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      action, // record_metric or submit_story
      campaign_id,
      metric_type,
      metric_value,
      verified_by,
      supporting_evidence,
      beneficiary_name,
      story_text,
      impact_type,
      before_photo_url,
      after_photo_url,
      created_by_id,
      consent_to_share
    } = await request.json()

    if (action === 'record_metric') {
      const { data, error } = await supabase
        .from('campaign_outcome_metrics')
        .insert([{
          campaign_id,
          metric_type,
          metric_value,
          measurement_date: new Date(),
          verified_by,
          supporting_evidence
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ metric: data?.[0] }, { status: 201 })
    }

    if (action === 'submit_story') {
      const { data, error } = await supabase
        .from('beneficiary_impact_stories')
        .insert([{
          campaign_id,
          beneficiary_name,
          story_text,
          impact_type,
          before_photo_url,
          after_photo_url,
          created_by_id,
          consent_to_share,
          approved: false
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ story: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in impact:', error)
    return NextResponse.json(
      { error: 'Failed to process impact request' },
      { status: 500 }
    )
  }
}
