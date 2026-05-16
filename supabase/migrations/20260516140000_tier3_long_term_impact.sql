create extension if not exists "pgcrypto";

create table if not exists public.news_sources (
  id uuid primary key default gen_random_uuid(),
  source_name text not null,
  source_type text not null,
  country text,
  language_codes text[] not null default array['en']::text[],
  verified boolean not null default false,
  verified_by uuid references auth.users(id),
  contact_email text,
  website_url text,
  credibility_score double precision,
  created_at timestamptz not null default now()
);

create table if not exists public.news_articles (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.news_sources(id),
  title text not null,
  content text not null,
  language_code text not null default 'en',
  crisis_id uuid references public.crisis_alerts(id),
  article_url text,
  published_date timestamptz not null default now(),
  verified_at timestamptz,
  misinformation_flag boolean not null default false,
  flagged_reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.news_translations (
  id uuid primary key default gen_random_uuid(),
  article_id uuid references public.news_articles(id) on delete cascade,
  target_language text not null,
  translated_title text,
  translated_content text,
  translator_id uuid references auth.users(id),
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.checkpoint_data (
  id uuid primary key default gen_random_uuid(),
  location_name text not null,
  latitude double precision not null,
  longitude double precision not null,
  checkpoint_type text not null,
  safety_level text not null default 'unknown' check (safety_level in ('safe', 'caution', 'danger', 'unknown')),
  last_report_date timestamptz not null default now(),
  verified_by_count int not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.danger_zone_reports (
  id uuid primary key default gen_random_uuid(),
  latitude double precision not null,
  longitude double precision not null,
  radius_km double precision not null check (radius_km > 0),
  danger_type text not null,
  severity_level text not null check (severity_level in ('moderate', 'high', 'extreme')),
  reported_by uuid references auth.users(id),
  verified boolean not null default false,
  verified_by uuid references auth.users(id),
  description text,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create table if not exists public.safe_routes (
  id uuid primary key default gen_random_uuid(),
  start_location text not null,
  end_location text not null,
  geojson_path jsonb not null default '{}'::jsonb,
  description text,
  difficulty_level text check (difficulty_level in ('easy', 'moderate', 'difficult')),
  estimated_hours double precision,
  safe_stops_count int,
  verified boolean not null default false,
  verified_by uuid references auth.users(id),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.medical_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  blood_type text,
  allergies text[] not null default array[]::text[],
  chronic_conditions text[] not null default array[]::text[],
  medications text[] not null default array[]::text[],
  emergency_contacts jsonb,
  vaccination_status jsonb,
  encrypted_payload text,
  encrypted_payload_hash text,
  encryption_key_id text,
  record_encrypted boolean not null default true,
  last_updated timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id)
);

alter table public.medical_records
  add column if not exists encrypted_payload text,
  add column if not exists encrypted_payload_hash text,
  add column if not exists encryption_key_id text;

create table if not exists public.medical_access_grants (
  id uuid primary key default gen_random_uuid(),
  record_id uuid references public.medical_records(id) on delete cascade,
  doctor_id uuid references auth.users(id),
  access_level text not null check (access_level in ('view_only', 'view_edit', 'full')),
  expires_at timestamptz,
  granted_at timestamptz not null default now(),
  access_count int not null default 0,
  last_accessed timestamptz
);

create table if not exists public.medical_history_events (
  id uuid primary key default gen_random_uuid(),
  record_id uuid references public.medical_records(id) on delete cascade,
  event_type text not null,
  event_date timestamptz,
  description text,
  provider_name text,
  provider_location text,
  documents jsonb,
  encrypted_payload text,
  encrypted_payload_hash text,
  encryption_key_id text,
  created_at timestamptz not null default now()
);

alter table public.medical_history_events
  add column if not exists encrypted_payload text,
  add column if not exists encrypted_payload_hash text,
  add column if not exists encryption_key_id text;

create table if not exists public.therapist_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  professional_credentials text,
  specializations text[] not null default array[]::text[],
  languages_spoken text[] not null default array['en']::text[],
  license_verified boolean not null default false,
  provides_crisis_support boolean not null default false,
  availability_json jsonb,
  hourly_rate double precision,
  accepts_emergency_cases boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id)
);

create table if not exists public.therapy_sessions (
  id uuid primary key default gen_random_uuid(),
  therapist_id uuid references auth.users(id),
  client_id uuid references auth.users(id) on delete cascade,
  session_type text not null check (session_type in ('individual', 'group', 'crisis')),
  scheduled_at timestamptz,
  duration_minutes int not null default 60,
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled', 'no_show')),
  notes text,
  next_session_date timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.peer_support_groups (
  id uuid primary key default gen_random_uuid(),
  group_name text not null,
  support_topic text not null,
  language_codes text[] not null default array['en']::text[],
  facilitator_id uuid references auth.users(id),
  max_members int not null default 15,
  meeting_schedule_json jsonb,
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  created_at timestamptz not null default now()
);

create table if not exists public.support_group_memberships (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.peer_support_groups(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  status text not null default 'active' check (status in ('active', 'inactive', 'removed')),
  sessions_attended int not null default 0,
  unique (group_id, user_id)
);

create table if not exists public.legal_professionals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  license_number text unique,
  specialization text not null,
  country_of_practice text,
  languages_spoken text[] not null default array['en']::text[],
  verified boolean not null default false,
  verified_by uuid references auth.users(id),
  provides_pro_bono boolean not null default false,
  hourly_rate double precision,
  availability_json jsonb,
  success_rate double precision,
  created_at timestamptz not null default now(),
  unique (user_id)
);

create table if not exists public.legal_cases (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references auth.users(id) on delete cascade,
  lawyer_id uuid references auth.users(id),
  case_type text not null,
  case_status text not null default 'open' check (case_status in ('open', 'in_progress', 'resolved', 'closed')),
  country_jurisdiction text,
  urgency_level text check (urgency_level in ('low', 'medium', 'high', 'critical')),
  description text,
  documents_url text,
  case_outcome text,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.legal_resources (
  id uuid primary key default gen_random_uuid(),
  resource_type text not null,
  title text not null,
  content text,
  related_case_types text[] not null default array[]::text[],
  country_relevant text,
  languages_available text[] not null default array['en']::text[],
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.news_sources enable row level security;
alter table public.news_articles enable row level security;
alter table public.news_translations enable row level security;
alter table public.checkpoint_data enable row level security;
alter table public.danger_zone_reports enable row level security;
alter table public.safe_routes enable row level security;
alter table public.medical_records enable row level security;
alter table public.medical_access_grants enable row level security;
alter table public.medical_history_events enable row level security;
alter table public.therapist_profiles enable row level security;
alter table public.therapy_sessions enable row level security;
alter table public.peer_support_groups enable row level security;
alter table public.support_group_memberships enable row level security;
alter table public.legal_professionals enable row level security;
alter table public.legal_cases enable row level security;
alter table public.legal_resources enable row level security;

drop policy if exists "tier3_public_read_news" on public.news_articles;
create policy "tier3_public_read_news" on public.news_articles
for select using (misinformation_flag = false or public.is_moderator());

drop policy if exists "tier3_staff_manage_news" on public.news_articles;
create policy "tier3_staff_manage_news" on public.news_articles
for all using (public.is_moderator()) with check (public.is_moderator());

drop policy if exists "tier3_public_read_sources" on public.news_sources;
create policy "tier3_public_read_sources" on public.news_sources
for select using (verified = true or public.is_moderator());

drop policy if exists "tier3_public_read_routes" on public.safe_routes;
create policy "tier3_public_read_routes" on public.safe_routes
for select using (verified = true or created_by = auth.uid() or public.is_moderator());

drop policy if exists "tier3_route_reports_owner_insert" on public.safe_routes;
create policy "tier3_route_reports_owner_insert" on public.safe_routes
for insert with check (created_by = auth.uid());

drop policy if exists "tier3_public_read_checkpoints" on public.checkpoint_data;
create policy "tier3_public_read_checkpoints" on public.checkpoint_data
for select using (true);

drop policy if exists "tier3_checkpoint_reports_authenticated" on public.checkpoint_data;
create policy "tier3_checkpoint_reports_authenticated" on public.checkpoint_data
for insert with check (auth.uid() is not null);

drop policy if exists "tier3_public_read_danger_zones" on public.danger_zone_reports;
create policy "tier3_public_read_danger_zones" on public.danger_zone_reports
for select using (verified = true or reported_by = auth.uid() or public.is_moderator());

drop policy if exists "tier3_danger_reports_owner_insert" on public.danger_zone_reports;
create policy "tier3_danger_reports_owner_insert" on public.danger_zone_reports
for insert with check (reported_by = auth.uid());

drop policy if exists "tier3_medical_records_owner" on public.medical_records;
create policy "tier3_medical_records_owner" on public.medical_records
for all using (user_id = auth.uid() or public.is_moderator()) with check (user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier3_medical_history_owner" on public.medical_history_events;
create policy "tier3_medical_history_owner" on public.medical_history_events
for all using (
  public.is_moderator()
  or exists (select 1 from public.medical_records r where r.id = record_id and r.user_id = auth.uid())
) with check (
  public.is_moderator()
  or exists (select 1 from public.medical_records r where r.id = record_id and r.user_id = auth.uid())
);

drop policy if exists "tier3_medical_grants_owner" on public.medical_access_grants;
create policy "tier3_medical_grants_owner" on public.medical_access_grants
for all using (
  doctor_id = auth.uid()
  or public.is_moderator()
  or exists (select 1 from public.medical_records r where r.id = record_id and r.user_id = auth.uid())
) with check (
  public.is_moderator()
  or exists (select 1 from public.medical_records r where r.id = record_id and r.user_id = auth.uid())
);

drop policy if exists "tier3_public_read_therapists" on public.therapist_profiles;
create policy "tier3_public_read_therapists" on public.therapist_profiles
for select using (license_verified = true or user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier3_therapists_owner_insert" on public.therapist_profiles;
create policy "tier3_therapists_owner_insert" on public.therapist_profiles
for insert with check (user_id = auth.uid());

drop policy if exists "tier3_sessions_owner" on public.therapy_sessions;
create policy "tier3_sessions_owner" on public.therapy_sessions
for all using (client_id = auth.uid() or therapist_id = auth.uid() or public.is_moderator())
with check (client_id = auth.uid() or therapist_id = auth.uid() or public.is_moderator());

drop policy if exists "tier3_public_read_groups" on public.peer_support_groups;
create policy "tier3_public_read_groups" on public.peer_support_groups
for select using (status = 'active' or facilitator_id = auth.uid() or public.is_moderator());

drop policy if exists "tier3_groups_authenticated_insert" on public.peer_support_groups;
create policy "tier3_groups_authenticated_insert" on public.peer_support_groups
for insert with check (facilitator_id = auth.uid() or public.is_moderator());

drop policy if exists "tier3_group_memberships_owner" on public.support_group_memberships;
create policy "tier3_group_memberships_owner" on public.support_group_memberships
for all using (user_id = auth.uid() or public.is_moderator()) with check (user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier3_public_read_lawyers" on public.legal_professionals;
create policy "tier3_public_read_lawyers" on public.legal_professionals
for select using (verified = true or user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier3_lawyers_owner_insert" on public.legal_professionals;
create policy "tier3_lawyers_owner_insert" on public.legal_professionals
for insert with check (user_id = auth.uid());

drop policy if exists "tier3_legal_cases_owner" on public.legal_cases;
create policy "tier3_legal_cases_owner" on public.legal_cases
for all using (client_id = auth.uid() or lawyer_id = auth.uid() or public.is_moderator())
with check (client_id = auth.uid() or lawyer_id = auth.uid() or public.is_moderator());

drop policy if exists "tier3_public_read_legal_resources" on public.legal_resources;
create policy "tier3_public_read_legal_resources" on public.legal_resources
for select using (true);
