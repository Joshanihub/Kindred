-- Destructive rollback for db/migrations/0001_core.sql.
-- Run only after explicit approval and only when dependent migrations/data can be discarded.
DROP TABLE IF EXISTS public.moderation_flags;
DROP TABLE IF EXISTS public.community_replies;
DROP TABLE IF EXISTS public.community_posts;
DROP TABLE IF EXISTS public.community_memberships;
DROP TABLE IF EXISTS public.community_groups;
DROP TABLE IF EXISTS public.volunteer_registrations;
DROP TABLE IF EXISTS public.volunteer_events;
DROP TABLE IF EXISTS public.donations;
DROP TABLE IF EXISTS public.awareness_updates;
DROP TABLE IF EXISTS public.update_sources;
DROP TABLE IF EXISTS public.campaigns;
DROP TABLE IF EXISTS public.causes;
DROP TABLE IF EXISTS public.users;
DROP FUNCTION IF EXISTS public.is_moderator();
DROP FUNCTION IF EXISTS public.is_admin();
DROP FUNCTION IF EXISTS public.current_user_id();
