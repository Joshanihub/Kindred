import { withUserContext } from '@/lib/neon'
import type { Cause, VolunteerEvent, VolunteerRegistration } from '@/lib/types'

export type VolunteerEventRecord = VolunteerEvent & {
  category: string | null
  skills_required: string[]
  cause: Cause | null
}

export type VolunteerRegistrationRecord = VolunteerRegistration & {
  event: VolunteerEventRecord
}

type EventFilter = {
  eventId?: string
  causeId?: string
}

type RegistrationOutcome =
  | { kind: 'created'; registration: VolunteerRegistration }
  | { kind: 'not_found' }
  | { kind: 'event_closed' }
  | { kind: 'already_registered' }
  | { kind: 'event_full' }

export async function getVolunteerEvents(
  filter: EventFilter = {},
): Promise<VolunteerEventRecord[]> {
  return withUserContext(null, async (client) => {
    const result = await client.query<{ event: VolunteerEventRecord }>(
      `SELECT to_jsonb(event) || jsonb_build_object('cause', to_jsonb(cause)) AS event
       FROM public.volunteer_events AS event
       LEFT JOIN public.causes AS cause ON cause.id = event.cause_id
       WHERE ($1::uuid IS NULL OR event.id = $1)
         AND ($2::uuid IS NULL OR event.cause_id = $2)
         AND ($1::uuid IS NOT NULL OR event.event_date >= now())
       ORDER BY event.event_date ASC NULLS LAST`,
      [filter.eventId ?? null, filter.causeId ?? null],
    )
    return result.rows.map(({ event }) => event)
  })
}

export async function getUserVolunteerRegistrations(
  userId: string,
): Promise<VolunteerRegistrationRecord[]> {
  return withUserContext(userId, async (client) => {
    const result = await client.query<{ registration: VolunteerRegistrationRecord }>(
      `SELECT to_jsonb(registration) || jsonb_build_object(
         'event',
         to_jsonb(event) || jsonb_build_object('cause', to_jsonb(cause))
       ) AS registration
       FROM public.volunteer_registrations AS registration
       JOIN public.volunteer_events AS event ON event.id = registration.event_id
       LEFT JOIN public.causes AS cause ON cause.id = event.cause_id
       WHERE registration.user_id = $1
       ORDER BY registration.created_at DESC`,
      [userId],
    )
    return result.rows.map(({ registration }) => registration)
  })
}

export async function createVolunteerEvent(input: {
  userId: string
  causeId: string
  title: string
  description: string | null
  location: string | null
  eventDate: string
  durationMinutes: number | null
  neededVolunteers: number
  impactDescription: string | null
  category: string | null
  skillsRequired: string[]
}): Promise<VolunteerEvent | undefined> {
  return withUserContext(input.userId, async (client) => {
    const result = await client.query<VolunteerEvent>(
      `INSERT INTO public.volunteer_events (
         cause_id, title, description, location, event_date, duration_minutes,
         needed_volunteers, impact_description, created_by, category, skills_required
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        input.causeId,
        input.title,
        input.description,
        input.location,
        input.eventDate,
        input.durationMinutes,
        input.neededVolunteers,
        input.impactDescription,
        input.userId,
        input.category,
        input.skillsRequired,
      ],
    )
    return result.rows[0]
  })
}

export async function registerForVolunteerEvent(
  userId: string,
  eventId: string,
): Promise<RegistrationOutcome> {
  return withUserContext(userId, async (client) => {
    const event = await client.query<{
      id: string
      event_date: string | null
      needed_volunteers: number
      confirmed_volunteers: number
    }>(
      `SELECT id, event_date::text AS event_date, needed_volunteers, confirmed_volunteers
       FROM public.volunteer_events
       WHERE id = $1
       FOR UPDATE`,
      [eventId],
    )
    const eventRow = event.rows[0]
    if (!eventRow) return { kind: 'not_found' }
    if (!eventRow.event_date || Date.parse(eventRow.event_date) <= Date.now()) {
      return { kind: 'event_closed' }
    }

    const existing = await client.query<{ id: string }>(
      `SELECT id
       FROM public.volunteer_registrations
       WHERE event_id = $1 AND user_id = $2`,
      [eventId, userId],
    )
    if (existing.rows.length > 0) return { kind: 'already_registered' }
    if (eventRow.confirmed_volunteers >= eventRow.needed_volunteers) {
      return { kind: 'event_full' }
    }

    const inserted = await client.query<VolunteerRegistration>(
      `INSERT INTO public.volunteer_registrations (event_id, user_id, status)
       VALUES ($1, $2, 'registered')
       ON CONFLICT (event_id, user_id) DO NOTHING
       RETURNING *`,
      [eventId, userId],
    )
    const registration = inserted.rows[0]
    return registration
      ? { kind: 'created', registration }
      : { kind: 'already_registered' }
  })
}

export async function logVolunteerHours(input: {
  userId: string
  registrationId: string
  hours: number
}): Promise<VolunteerRegistration | undefined> {
  return withUserContext(input.userId, async (client) => {
    const result = await client.query<VolunteerRegistration>(
      `UPDATE public.volunteer_registrations
       SET hours_logged = $3, status = 'attended'
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [input.registrationId, input.userId, input.hours],
    )
    return result.rows[0]
  })
}
