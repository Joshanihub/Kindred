CREATE TABLE IF NOT EXISTS public.skill_classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  skill_category text NOT NULL CHECK (length(trim(skill_category)) BETWEEN 2 AND 80),
  skill_name text NOT NULL CHECK (length(trim(skill_name)) BETWEEN 2 AND 160),
  description text,
  language_codes text[] NOT NULL DEFAULT ARRAY['en']::text[],
  is_free boolean NOT NULL DEFAULT true,
  level text CHECK (level IS NULL OR level IN ('beginner', 'intermediate', 'advanced')),
  status text NOT NULL DEFAULT 'published'
    CHECK (status IN ('draft', 'published', 'active', 'archived')),
  max_participants integer CHECK (max_participants IS NULL OR max_participants > 0),
  schedule_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.skill_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.skill_classes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  completion_status text NOT NULL DEFAULT 'enrolled'
    CHECK (completion_status IN ('enrolled', 'in_progress', 'completed', 'dropped')),
  completion_percentage integer NOT NULL DEFAULT 0
    CHECK (completion_percentage BETWEEN 0 AND 100),
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  certificate_url text,
  UNIQUE (class_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_skill_classes_public
  ON public.skill_classes(status, skill_category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_skill_classes_instructor
  ON public.skill_classes(instructor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_skill_enrollments_user
  ON public.skill_enrollments(user_id, enrolled_at DESC);

ALTER TABLE public.skill_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_classes FORCE ROW LEVEL SECURITY;
ALTER TABLE public.skill_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_enrollments FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS skill_classes_read ON public.skill_classes;
CREATE POLICY skill_classes_read ON public.skill_classes
  FOR SELECT USING (
    status IN ('published', 'active')
    OR instructor_id = public.current_user_id()
    OR public.is_moderator()
  );
DROP POLICY IF EXISTS skill_classes_insert ON public.skill_classes;
CREATE POLICY skill_classes_insert ON public.skill_classes
  FOR INSERT WITH CHECK (
    instructor_id = public.current_user_id()
    OR public.is_moderator()
  );
DROP POLICY IF EXISTS skill_classes_update ON public.skill_classes;
CREATE POLICY skill_classes_update ON public.skill_classes
  FOR UPDATE USING (
    instructor_id = public.current_user_id()
    OR public.is_moderator()
  )
  WITH CHECK (
    instructor_id = public.current_user_id()
    OR public.is_moderator()
  );
DROP POLICY IF EXISTS skill_classes_delete ON public.skill_classes;
CREATE POLICY skill_classes_delete ON public.skill_classes
  FOR DELETE USING (
    instructor_id = public.current_user_id()
    OR public.is_moderator()
  );

DROP POLICY IF EXISTS skill_enrollments_read ON public.skill_enrollments;
CREATE POLICY skill_enrollments_read ON public.skill_enrollments
  FOR SELECT USING (
    user_id = public.current_user_id()
    OR public.is_moderator()
  );
DROP POLICY IF EXISTS skill_enrollments_insert ON public.skill_enrollments;
CREATE POLICY skill_enrollments_insert ON public.skill_enrollments
  FOR INSERT WITH CHECK (
    user_id = public.current_user_id()
    AND EXISTS (
      SELECT 1 FROM public.skill_classes class_row
      WHERE class_row.id = class_id
        AND class_row.status IN ('published', 'active')
    )
  );
DROP POLICY IF EXISTS skill_enrollments_update ON public.skill_enrollments;
CREATE POLICY skill_enrollments_update ON public.skill_enrollments
  FOR UPDATE USING (
    user_id = public.current_user_id()
    OR public.is_moderator()
  )
  WITH CHECK (
    user_id = public.current_user_id()
    OR public.is_moderator()
  );
DROP POLICY IF EXISTS skill_enrollments_delete ON public.skill_enrollments;
CREATE POLICY skill_enrollments_delete ON public.skill_enrollments
  FOR DELETE USING (
    user_id = public.current_user_id()
    OR public.is_moderator()
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accord_local_dev') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE
      ON public.skill_classes, public.skill_enrollments TO accord_local_dev;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accord_preview_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE
      ON public.skill_classes, public.skill_enrollments TO accord_preview_app;
  END IF;
END
$$;
