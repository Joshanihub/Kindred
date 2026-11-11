DROP POLICY IF EXISTS awareness_updates_public_read ON public.awareness_updates;
CREATE POLICY awareness_updates_public_read ON public.awareness_updates
  FOR SELECT
  USING (verified OR public.is_moderator());
