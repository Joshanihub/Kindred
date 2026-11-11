DROP TRIGGER IF EXISTS volunteer_registration_count ON public.volunteer_registrations;
DROP FUNCTION IF EXISTS public.increment_volunteer_event_count();

ALTER TABLE public.volunteer_events
  DROP COLUMN IF EXISTS category,
  DROP COLUMN IF EXISTS skills_required;
