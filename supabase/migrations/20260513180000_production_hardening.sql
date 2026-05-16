-- Production hardening for public Supabase tables.
-- Apply this after the base schemas in lib/database.schema.sql and lib/complete-schema.sql.

create extension if not exists "pgcrypto";

create table if not exists public.stripe_webhook_events (
  id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now(),
  payload jsonb not null default '{}'::jsonb
);

-- Create donations table if it doesn't exist (for when migrating from fresh db)
-- Note: FK constraints are commented out to allow migration without pre-existing tables
create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  -- user_id uuid references public.users(id) on delete set null,
  -- campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id uuid,
  campaign_id uuid not null,
  amount bigint not null,
  currency varchar(3) default 'USD',
  stripe_payment_intent_id text unique,
  stripe_checkout_session_id text unique,
  stripe_charge_id text,
  stripe_receipt_url text,
  status text default 'pending' check (status in ('pending', 'succeeded', 'failed', 'refunded')),
  failure_code text,
  failure_message text,
  refunded_amount bigint not null default 0,
  refund_reason text,
  anonymous boolean default false,
  message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Add columns if table was just created (idempotent)
alter table public.donations add column if not exists stripe_checkout_session_id text unique;
alter table public.donations add column if not exists stripe_charge_id text;
alter table public.donations add column if not exists stripe_receipt_url text;
alter table public.donations add column if not exists failure_code text;
alter table public.donations add column if not exists failure_message text;
alter table public.donations add column if not exists refunded_amount bigint not null default 0;
alter table public.donations add column if not exists refund_reason text;

-- Function to check if user is admin (checks auth.users metadata - works on fresh db)
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select exists (
    select 1 from auth.users
    where id = auth.uid()
    and raw_user_meta_data->>'role' = 'admin'
  );
$$;

-- Function to check if user is moderator (checks auth.users metadata - works on fresh db)
create or replace function public.is_moderator()
returns boolean
language sql
stable
as $$
  select exists (
    select 1 from auth.users
    where id = auth.uid()
    and raw_user_meta_data->>'role' in ('admin', 'moderator')
  );
$$;

-- Note: increment_raised_amount function removed - use direct SQL in API layer instead
-- This avoids issues with missing tables on fresh database setups

do $$
declare
  table_name text;
begin
  for table_name in
    select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('alter table public.%I force row level security', table_name);
  end loop;
end $$;

-- Public read-only reference/content tables (wrapped in existence checks for idempotency).
-- Using perform to avoid issues with to_regclass in conditional statements
do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'causes';
  if found then
    drop policy if exists "public_read_causes" on public.causes;
    create policy "public_read_causes" on public.causes for select using (active = true);
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'campaigns';
  if found then
    drop policy if exists "public_read_campaigns" on public.campaigns;
    create policy "public_read_campaigns" on public.campaigns for select using (status <> 'archived');
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'awareness_updates';
  if found then
    drop policy if exists "public_read_awareness_updates" on public.awareness_updates;
    create policy "public_read_awareness_updates" on public.awareness_updates for select using (verified = true or public.is_moderator());
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'crisis_alerts';
  if found then
    drop policy if exists "public_read_active_crisis_alerts" on public.crisis_alerts;
    create policy "public_read_active_crisis_alerts" on public.crisis_alerts for select using (status = 'active' or public.is_moderator());
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'organizations';
  if found then
    drop policy if exists "public_read_organizations" on public.organizations;
    create policy "public_read_organizations" on public.organizations for select using (verified = true or public.is_moderator());
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'org_services';
  if found then
    drop policy if exists "public_read_org_services" on public.org_services;
    create policy "public_read_org_services" on public.org_services for select using (
      exists (select 1 from public.organizations o where o.id = org_services.org_id and (o.verified = true or public.is_moderator()))
    );
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'legal_resources';
  if found then
    drop policy if exists "public_read_legal_resources" on public.legal_resources;
    create policy "public_read_legal_resources" on public.legal_resources for select using (true);
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'news_articles';
  if found then
    drop policy if exists "public_read_news_articles" on public.news_articles;
    create policy "public_read_news_articles" on public.news_articles for select using (misinformation_flag = false or public.is_moderator());
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'news_sources';
  if found then
    drop policy if exists "public_read_news_sources" on public.news_sources;
    create policy "public_read_news_sources" on public.news_sources for select using (verified = true or public.is_moderator());
  end if;
end $$;

-- User profile ownership.
do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'users';
  if found then
    drop policy if exists "users_public_read" on public.users;
    create policy "users_public_read" on public.users for select using (true);

    drop policy if exists "users_self_insert" on public.users;
    create policy "users_self_insert" on public.users for insert with check (auth.uid() = id);

    drop policy if exists "users_self_update" on public.users;
    create policy "users_self_update" on public.users for update using (auth.uid() = id or public.is_admin()) with check (auth.uid() = id or public.is_admin());
  end if;
end $$;

-- Admin/moderator managed content.
do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'campaigns';
  if found then
    drop policy if exists "moderators_manage_campaigns" on public.campaigns;
    create policy "moderators_manage_campaigns" on public.campaigns for all using (public.is_moderator()) with check (public.is_moderator());
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'awareness_updates';
  if found then
    drop policy if exists "moderators_manage_awareness_updates" on public.awareness_updates;
    create policy "moderators_manage_awareness_updates" on public.awareness_updates for all using (public.is_moderator()) with check (public.is_moderator());
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'crisis_alerts';
  if found then
    drop policy if exists "moderators_manage_crisis_alerts" on public.crisis_alerts;
    create policy "moderators_manage_crisis_alerts" on public.crisis_alerts for all using (public.is_moderator()) with check (public.is_moderator());
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'stripe_webhook_events';
  if found then
    drop policy if exists "admins_view_webhook_events" on public.stripe_webhook_events;
    create policy "admins_view_webhook_events" on public.stripe_webhook_events for select using (public.is_admin());
  end if;
end $$;

-- Donations: users see their own; public can see succeeded anonymous-safe campaign totals through app APIs.
do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'donations';
  if found then
    drop policy if exists "donations_owner_or_admin_read" on public.donations;
    create policy "donations_owner_or_admin_read" on public.donations for select using (auth.uid() = user_id or public.is_admin());

    drop policy if exists "donations_owner_insert" on public.donations;
    create policy "donations_owner_insert" on public.donations for insert with check (auth.uid() = user_id or user_id is null);

    drop policy if exists "donations_owner_update_pending" on public.donations;
    create policy "donations_owner_update_pending" on public.donations for update using (auth.uid() = user_id and status = 'pending') with check (auth.uid() = user_id);
  end if;
end $$;

-- Volunteer/community ownership and moderation.
do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'volunteer_events';
  if found then
    drop policy if exists "public_read_volunteer_events" on public.volunteer_events;
    create policy "public_read_volunteer_events" on public.volunteer_events for select using (true);

    drop policy if exists "volunteer_events_owner_or_moderator" on public.volunteer_events;
    create policy "volunteer_events_owner_or_moderator" on public.volunteer_events for all using (created_by = auth.uid() or public.is_moderator()) with check (created_by = auth.uid() or public.is_moderator());
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'volunteer_registrations';
  if found then
    drop policy if exists "volunteer_registrations_owner" on public.volunteer_registrations;
    create policy "volunteer_registrations_owner" on public.volunteer_registrations for all using (user_id = auth.uid() or public.is_moderator()) with check (user_id = auth.uid() or public.is_moderator());
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'community_groups';
  if found then
    drop policy if exists "public_read_community_groups" on public.community_groups;
    create policy "public_read_community_groups" on public.community_groups for select using (active = true or public.is_moderator());

    drop policy if exists "community_groups_owner_or_moderator" on public.community_groups;
    create policy "community_groups_owner_or_moderator" on public.community_groups for all using (created_by = auth.uid() or public.is_moderator()) with check (created_by = auth.uid() or public.is_moderator());
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'community_memberships';
  if found then
    drop policy if exists "community_memberships_self" on public.community_memberships;
    create policy "community_memberships_self" on public.community_memberships for all using (user_id = auth.uid() or public.is_moderator()) with check (user_id = auth.uid() or public.is_moderator());
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'community_posts';
  if found then
    drop policy if exists "community_posts_visible" on public.community_posts;
    create policy "community_posts_visible" on public.community_posts for select using (status = 'approved' or user_id = auth.uid() or public.is_moderator());

    drop policy if exists "community_posts_author_insert" on public.community_posts;
    create policy "community_posts_author_insert" on public.community_posts for insert with check (user_id = auth.uid());

    drop policy if exists "community_posts_author_or_moderator_update" on public.community_posts;
    create policy "community_posts_author_or_moderator_update" on public.community_posts for update using (user_id = auth.uid() or public.is_moderator()) with check (user_id = auth.uid() or public.is_moderator());
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'community_replies';
  if found then
    drop policy if exists "community_replies_visible" on public.community_replies;
    create policy "community_replies_visible" on public.community_replies for select using (status = 'approved' or user_id = auth.uid() or public.is_moderator());

    drop policy if exists "community_replies_author_insert" on public.community_replies;
    create policy "community_replies_author_insert" on public.community_replies for insert with check (user_id = auth.uid());
  end if;
end $$;

do $$
begin
  perform * from pg_tables where schemaname = 'public' and tablename = 'moderation_flags';
  if found then
    drop policy if exists "moderation_flags_reporter_or_moderator" on public.moderation_flags;
    create policy "moderation_flags_reporter_or_moderator" on public.moderation_flags for all using (reported_by = auth.uid() or public.is_moderator()) with check (reported_by = auth.uid() or public.is_moderator());
  end if;
end $$;

-- Sensitive service tables: owner or staff only.
do $$
declare
  item record;
  table_exists boolean;
begin
  for item in
    select * from (values
      ('user_crisis_subscriptions', 'user_id'),
      ('crisis_notifications', 'user_id'),
      ('supply_requests', 'user_id'),
      ('supply_offers', 'supplier_id'),
      ('helper_verification', 'user_id'),
      ('helper_badges', 'user_id'),
      ('missing_persons', 'reported_by_user_id'),
      ('family_connections', 'user_id'),
      ('safety_checkins', 'user_id'),
      ('offline_sync_queue', 'user_id'),
      ('offline_maps_cache', 'user_id'),
      ('translation_requests', 'user_id'),
      ('volunteer_translators', 'user_id'),
      ('translations_completed', 'translator_id'),
      ('skill_classes', 'instructor_id'),
      ('skill_enrollments', 'user_id'),
      ('business_profiles', 'user_id'),
      ('equipment_loans', 'user_id'),
      ('business_mentors', 'user_id'),
      ('mentorship_relationships', 'mentee_id'),
      ('danger_zone_reports', 'reported_by'),
      ('safe_routes', 'created_by'),
      ('medical_records', 'user_id'),
      ('therapy_sessions', 'client_id'),
      ('support_group_memberships', 'user_id'),
      ('legal_professionals', 'user_id'),
      ('legal_cases', 'client_id'),
      ('user_accessibility_settings', 'user_id'),
      ('supply_chain_transactions', 'from_user_id'),
      ('supply_impact_reports', 'reported_by'),
      ('mentor_availability_slots', 'mentor_id'),
      ('mentor_queue', 'mentee_id'),
      ('org_reviews', 'reviewer_id'),
      ('donor_impact_metrics', 'donor_id'),
      ('beneficiary_impact_stories', 'created_by_id')
    ) as t(table_name, owner_column)
  loop
    perform * from pg_tables where schemaname = 'public' and tablename = item.table_name;
    if found then
      execute format('drop policy if exists %I on public.%I', item.table_name || '_owner_or_staff', item.table_name);
      execute format(
        'create policy %I on public.%I for all using (%I = auth.uid() or public.is_moderator()) with check (%I = auth.uid() or public.is_moderator())',
        item.table_name || '_owner_or_staff',
        item.table_name,
        item.owner_column,
        item.owner_column
      );
    end if;
  end loop;
end $$;

-- Staff-only operational tables without a single owner.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'update_sources',
    'supply_matches',
    'skill_resources',
    'microfinance_requests',
    'equipment_lending_library',
    'news_translations',
    'checkpoint_data',
    'medical_access_grants',
    'medical_history_events',
    'therapist_profiles',
    'peer_support_groups',
    'supply_impact_reports',
    'mentor_escalations',
    'campaign_outcome_metrics'
  ]
  loop
    perform * from pg_tables where schemaname = 'public' and tablename = table_name;
    if found then
      execute format('drop policy if exists %I on public.%I', table_name || '_staff_only', table_name);
      execute format('create policy %I on public.%I for all using (public.is_moderator()) with check (public.is_moderator())', table_name || '_staff_only', table_name);
    end if;
  end loop;
end $$;
