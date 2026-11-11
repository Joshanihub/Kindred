import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { decryptJsonPayload, encryptJsonPayload } from '@/lib/server-encryption'
import { z } from 'zod'

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ]),
)

const medicalActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create_record'),
    blood_type: z.string().trim().max(12).optional().nullable(),
    allergies: jsonValueSchema.optional().nullable(),
    chronic_conditions: jsonValueSchema.optional().nullable(),
    medications: jsonValueSchema.optional().nullable(),
    emergency_contacts: jsonValueSchema.optional().nullable(),
  }),
  z.object({
    action: z.literal('add_history'),
    record_id: z.string().uuid(),
    event_type: z.string().trim().min(2).max(120),
    event_date: z.string().datetime().optional().nullable(),
    description: z.string().trim().max(3000).optional().nullable(),
    provider_name: z.string().trim().max(160).optional().nullable(),
    provider_location: z.string().trim().max(180).optional().nullable(),
    documents: jsonValueSchema.optional().nullable(),
  }),
  z.object({
    action: z.literal('grant_access'),
    record_id: z.string().uuid(),
    doctor_id: z.string().uuid(),
    access_level: z.string().trim().min(2).max(80),
    expires_at: z.string().datetime().optional().nullable(),
  }),
])

const medicalUpdateSchema = z.object({
  record_id: z.string().uuid().optional(),
  event_id: z.string().uuid().optional(),
  grant_id: z.string().uuid().optional(),
  blood_type: z.string().trim().max(12).optional(),
  allergies: jsonValueSchema.optional(),
  chronic_conditions: jsonValueSchema.optional(),
  medications: jsonValueSchema.optional(),
  emergency_contacts: jsonValueSchema.optional(),
  event_type: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(3000).optional(),
  access_level: z.string().trim().min(2).max(80).optional(),
})

export async function GET(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request);
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: request.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: 'GET',
    status: 'attempt',
    rlsEnforced: true,
  }));

  try {
    const limited = await rateLimit(request, 'medical:get', 30)
    if (limited) return limited

    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // records, history
    if (endpoint === 'records') {
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('medical_records')
        .select('*')
        .eq('user_id', auth.user.id)

      if (error) throw error
      const record = data?.[0] || null
      return NextResponse.json({
        records: record ? {
          ...record,
          decrypted: decryptJsonPayload(record.encrypted_payload),
        } : null,
      })
    }

    if (endpoint === 'history') {
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error
      const recordId = searchParams.get('record_id')
      if (!recordId) return NextResponse.json({ error: 'record_id is required' }, { status: 400 })

      const { data: record } = await supabase
        .from('medical_records')
        .select('id')
        .eq('id', recordId)
        .eq('user_id', auth.user.id)
        .single()

      if (!record) return NextResponse.json({ error: 'Record not found' }, { status: 404 })

      const { data, error } = await supabase
        .from('medical_history_events')
        .select('*')
        .eq('record_id', recordId)
        .order('event_date', { ascending: false })

      if (error) throw error
      return NextResponse.json({
        history: (data || []).map((event) => ({
          ...event,
          decrypted: decryptJsonPayload(event.encrypted_payload),
        })),
      })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'medical', context: 'Error fetching medical data:' })
    return NextResponse.json(
      { error: 'Failed to fetch medical data' },
      { status: 500 }
    )
  }
}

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
    const limited = await rateLimit(request, 'medical:post', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, medicalActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'create_record') {
      const encrypted = encryptJsonPayload({
        blood_type: parsed.data.blood_type,
        allergies: parsed.data.allergies,
        chronic_conditions: parsed.data.chronic_conditions,
        medications: parsed.data.medications,
        emergency_contacts: parsed.data.emergency_contacts,
      })

      const { data, error } = await supabase
        .from('medical_records')
        .insert([{
          user_id: auth.user.id,
          blood_type: null,
          allergies: [],
          chronic_conditions: [],
          medications: [],
          emergency_contacts: null,
          encrypted_payload: encrypted.encryptedPayload,
          encrypted_payload_hash: encrypted.hash,
          encryption_key_id: encrypted.keyId,
          record_encrypted: true
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ record: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'add_history') {
      const encrypted = encryptJsonPayload({
        event_type: parsed.data.event_type,
        event_date: parsed.data.event_date || new Date().toISOString(),
        description: parsed.data.description,
        provider_name: parsed.data.provider_name,
        provider_location: parsed.data.provider_location,
        documents: parsed.data.documents,
      })

      const { data, error } = await supabase
        .from('medical_history_events')
        .insert([{
          record_id: parsed.data.record_id,
          event_type: parsed.data.event_type,
          event_date: parsed.data.event_date || new Date(),
          description: null,
          provider_name: null,
          provider_location: null,
          documents: null,
          encrypted_payload: encrypted.encryptedPayload,
          encrypted_payload_hash: encrypted.hash,
          encryption_key_id: encrypted.keyId
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ event: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'grant_access') {
      const { data, error } = await supabase
        .from('medical_access_grants')
        .insert([{
          record_id: parsed.data.record_id,
          doctor_id: parsed.data.doctor_id,
          access_level: parsed.data.access_level,
          expires_at: parsed.data.expires_at || new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ grant: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'medical', context: 'Error in medical:' })
    return NextResponse.json(
      { error: 'Failed to process medical request' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  const { client: supabase } = await getAuthenticatedServerClient(request);

  try {
    const limited = await rateLimit(request, 'medical:patch', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, medicalUpdateSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { record_id, event_id, grant_id, blood_type, allergies, chronic_conditions, medications, emergency_contacts, event_type, description, access_level } = parsed.data

    if (record_id) {
      // Verify ownership
      const { data: existing, error: fetchError } = await supabase
        .from('medical_records')
        .select('user_id')
        .eq('id', record_id)
        .single()

      if (fetchError || existing?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const encrypted = encryptJsonPayload({
        blood_type,
        allergies,
        chronic_conditions,
        medications,
        emergency_contacts,
      })

      const updateData: Record<string, JsonValue> = {}
      if (blood_type) updateData.blood_type = blood_type
      if (allergies) updateData.allergies = allergies
      if (chronic_conditions) updateData.chronic_conditions = chronic_conditions
      if (medications) updateData.medications = medications
      if (emergency_contacts) updateData.emergency_contacts = emergency_contacts
      if (encrypted.encryptedPayload) updateData.encrypted_payload = encrypted.encryptedPayload
      if (encrypted.hash) updateData.encrypted_payload_hash = encrypted.hash

      const { data, error } = await supabase
        .from('medical_records')
        .update(updateData)
        .eq('id', record_id)
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ record: data })
    }

    if (event_id) {
      // Verify through record ownership
      const { data: event, error: eventError } = await supabase
        .from('medical_history_events')
        .select('record_id')
        .eq('id', event_id)
        .single()

      if (eventError || !event) throw eventError ?? new Error('Medical history event was not found.')

      const { data: record, error: recordError } = await supabase
        .from('medical_records')
        .select('user_id')
        .eq('id', event.record_id)
        .single()

      if (recordError || record?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const encrypted = encryptJsonPayload({
        event_type,
        description,
      })

      const updateData: Record<string, JsonValue> = {}
      if (event_type) updateData.event_type = event_type
      if (description) updateData.description = description
      if (encrypted.encryptedPayload) updateData.encrypted_payload = encrypted.encryptedPayload
      if (encrypted.hash) updateData.encrypted_payload_hash = encrypted.hash

      const { data, error } = await supabase
        .from('medical_history_events')
        .update(updateData)
        .eq('id', event_id)
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ event: data })
    }

    if (grant_id) {
      // Verify through record ownership
      const { data: grant, error: grantError } = await supabase
        .from('medical_access_grants')
        .select('record_id')
        .eq('id', grant_id)
        .single()

      if (grantError || !grant) throw grantError ?? new Error('Medical access grant was not found.')

      const { data: record, error: recordError } = await supabase
        .from('medical_records')
        .select('user_id')
        .eq('id', grant.record_id)
        .single()

      if (recordError || record?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const updateData: Record<string, JsonValue> = {}
      if (access_level) updateData.access_level = access_level

      const { data, error } = await supabase
        .from('medical_access_grants')
        .update(updateData)
        .eq('id', grant_id)
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ grant: data })
    }

    return NextResponse.json({ error: 'Missing required ID parameter' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'medical', context: 'Error updating medical:' })
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid payload', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update medical' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const { client: supabase } = await getAuthenticatedServerClient(request);

  try {
    const limited = await rateLimit(request, 'medical:delete', 10)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') // record, event, grant
    const id = searchParams.get('id')

    if (!type || !id) {
      return NextResponse.json({ error: 'Missing type or id parameter' }, { status: 400 })
    }

    if (type === 'record') {
      // Verify ownership
      const { data: existing, error: fetchError } = await supabase
        .from('medical_records')
        .select('user_id')
        .eq('id', id)
        .single()

      if (fetchError || existing?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const { error } = await supabase
        .from('medical_records')
        .delete()
        .eq('id', id)

      if (error) throw error
      return NextResponse.json({ success: true })
    }

    if (type === 'event') {
      // Verify through record ownership
      const { data: event, error: eventError } = await supabase
        .from('medical_history_events')
        .select('record_id')
        .eq('id', id)
        .single()

      if (eventError || !event) throw eventError ?? new Error('Medical history event was not found.')

      const { data: record, error: recordError } = await supabase
        .from('medical_records')
        .select('user_id')
        .eq('id', event.record_id)
        .single()

      if (recordError || record?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const { error } = await supabase
        .from('medical_history_events')
        .delete()
        .eq('id', id)

      if (error) throw error
      return NextResponse.json({ success: true })
    }

    if (type === 'grant') {
      // Verify through record ownership
      const { data: grant, error: grantError } = await supabase
        .from('medical_access_grants')
        .select('record_id')
        .eq('id', id)
        .single()

      if (grantError || !grant) throw grantError ?? new Error('Medical access grant was not found.')

      const { data: record, error: recordError } = await supabase
        .from('medical_records')
        .select('user_id')
        .eq('id', grant.record_id)
        .single()

      if (recordError || record?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const { error } = await supabase
        .from('medical_access_grants')
        .delete()
        .eq('id', id)

      if (error) throw error
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Invalid type' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'medical', context: 'Error deleting medical:' })
    return NextResponse.json({ error: 'Failed to delete medical' }, { status: 500 })
  }
}
