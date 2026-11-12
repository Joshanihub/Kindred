DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.sms_messages)
     OR EXISTS (SELECT 1 FROM public.ussd_sessions) THEN
    RAISE EXCEPTION 'Export and preserve SMS and USSD records before rolling back.';
  END IF;
END
$$;
DROP TABLE IF EXISTS public.ussd_sessions;
DROP TABLE IF EXISTS public.sms_messages;
