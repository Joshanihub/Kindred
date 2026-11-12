ALTER TABLE public.supply_matches
  ALTER COLUMN matched_by DROP NOT NULL;

ALTER TABLE public.supply_matches
  DROP CONSTRAINT IF EXISTS supply_matches_matched_by_fkey;

ALTER TABLE public.supply_matches
  ADD CONSTRAINT supply_matches_matched_by_fkey
  FOREIGN KEY (matched_by) REFERENCES public.users(id) ON DELETE SET NULL;