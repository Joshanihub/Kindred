-- Destructive rollback for db/migrations/0014_medical_records.sql.
-- Run only with explicit approval and after preserving any medical data that must be retained.
DROP POLICY IF EXISTS medical_history_owner_delete ON public.medical_history_events;
DROP POLICY IF EXISTS medical_history_owner_or_editor_update ON public.medical_history_events;
DROP POLICY IF EXISTS medical_history_owner_or_editor_insert ON public.medical_history_events;
DROP POLICY IF EXISTS medical_history_owner_or_granted_read ON public.medical_history_events;
DROP POLICY IF EXISTS medical_access_owner_delete ON public.medical_access_grants;
DROP POLICY IF EXISTS medical_access_owner_update ON public.medical_access_grants;
DROP POLICY IF EXISTS medical_access_owner_insert ON public.medical_access_grants;
DROP POLICY IF EXISTS medical_access_owner_or_doctor_read ON public.medical_access_grants;
DROP POLICY IF EXISTS medical_records_owner_delete ON public.medical_records;
DROP POLICY IF EXISTS medical_records_owner_update ON public.medical_records;
DROP POLICY IF EXISTS medical_records_owner_insert ON public.medical_records;
DROP POLICY IF EXISTS medical_records_owner_or_granted_read ON public.medical_records;

DROP FUNCTION IF EXISTS public.record_medical_access(uuid);
DROP FUNCTION IF EXISTS public.has_medical_access(uuid, boolean);

DROP TABLE IF EXISTS public.medical_history_events;
DROP TABLE IF EXISTS public.medical_access_grants;
DROP TABLE IF EXISTS public.medical_records;
