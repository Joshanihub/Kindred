CREATE OR REPLACE FUNCTION public.get_public_campaign_donation_count(p_campaign_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT count(*)::integer
  FROM public.donations
  WHERE campaign_id = p_campaign_id
    AND status = 'succeeded'
$$;

REVOKE ALL ON FUNCTION public.get_public_campaign_donation_count(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_campaign_donation_count(uuid) TO accord_local_dev;
