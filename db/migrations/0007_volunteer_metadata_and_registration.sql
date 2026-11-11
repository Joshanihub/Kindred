ALTER TABLE public.volunteer_events
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS skills_required text[] NOT NULL DEFAULT ARRAY[]::text[];

CREATE OR REPLACE FUNCTION public.increment_volunteer_event_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  UPDATE public.volunteer_events
  SET confirmed_volunteers = confirmed_volunteers + 1
  WHERE id = NEW.event_id
    AND confirmed_volunteers < needed_volunteers;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'VOLUNTEER_EVENT_FULL'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_volunteer_event_count() FROM PUBLIC;

DROP TRIGGER IF EXISTS volunteer_registration_count ON public.volunteer_registrations;
CREATE TRIGGER volunteer_registration_count
  AFTER INSERT ON public.volunteer_registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.increment_volunteer_event_count();
