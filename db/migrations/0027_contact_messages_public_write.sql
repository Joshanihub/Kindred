ALTER TABLE public.contact_messages DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS contact_messages_public_insert ON public.contact_messages;
DROP POLICY IF EXISTS contact_messages_admin_read ON public.contact_messages;
DROP POLICY IF EXISTS contact_messages_runtime_insert ON public.contact_messages;

REVOKE ALL ON TABLE public.contact_messages FROM PUBLIC;
GRANT INSERT ON TABLE public.contact_messages TO PUBLIC;
