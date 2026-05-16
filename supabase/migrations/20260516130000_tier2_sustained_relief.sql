create extension if not exists "pgcrypto";

create table if not exists public.offline_sync_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  action_type text not null,
  entity_type text not null,
  entity_data jsonb not null default '{}'::jsonb,
  synced boolean not null default false,
  created_at timestamptz not null default now(),
  synced_at timestamptz
);

create table if not exists public.offline_maps_cache (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  region_name text not null,
  zoom_level int,
  geojson_data jsonb not null default '{}'::jsonb,
  downloaded_at timestamptz not null default now(),
  expires_at timestamptz
);

create table if not exists public.translation_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  document_type text not null,
  source_language text not null,
  target_language text not null,
  document_url text,
  document_content text,
  is_urgent boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'assigned', 'completed', 'rejected')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.volunteer_translators (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  languages text[] not null,
  expertise_areas text[] not null default array[]::text[],
  verified boolean not null default false,
  completed_translations int not null default 0,
  rating double precision,
  availability_status text not null default 'available',
  created_at timestamptz not null default now(),
  unique (user_id)
);

create table if not exists public.translations_completed (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.translation_requests(id) on delete cascade,
  translator_id uuid references auth.users(id),
  translated_content text,
  quality_rating int check (quality_rating is null or quality_rating between 1 and 5),
  completed_at timestamptz not null default now()
);

create table if not exists public.skill_classes (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid references auth.users(id) on delete set null,
  skill_category text not null,
  skill_name text not null,
  description text,
  language_codes text[] not null default array['en']::text[],
  is_free boolean not null default true,
  level text check (level in ('beginner', 'intermediate', 'advanced')),
  status text not null default 'published' check (status in ('draft', 'published', 'active', 'archived')),
  max_participants int check (max_participants is null or max_participants > 0),
  schedule_json jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.skill_enrollments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.skill_classes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  completion_status text not null default 'enrolled' check (completion_status in ('enrolled', 'in_progress', 'completed', 'dropped')),
  completion_percentage int not null default 0 check (completion_percentage between 0 and 100),
  enrolled_at timestamptz not null default now(),
  completed_at timestamptz,
  certificate_url text,
  unique (class_id, user_id)
);

create table if not exists public.skill_resources (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.skill_classes(id) on delete cascade,
  resource_type text not null,
  title text not null,
  content_url text,
  language_code text not null default 'en',
  order_index int,
  created_at timestamptz not null default now()
);

create table if not exists public.business_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  business_name text not null,
  business_type text not null,
  description text,
  location text,
  status text not null default 'planning' check (status in ('planning', 'active', 'suspended', 'closed')),
  estimated_beneficiaries int,
  created_at timestamptz not null default now()
);

create table if not exists public.microfinance_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business_profiles(id) on delete cascade,
  amount_requested numeric not null check (amount_requested > 0),
  currency text not null default 'USD',
  purpose text not null,
  loan_term_months int check (loan_term_months is null or loan_term_months > 0),
  status text not null default 'submitted' check (status in ('draft', 'submitted', 'approved', 'disbursed', 'repaid', 'defaulted')),
  approved_amount numeric,
  approval_date timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.equipment_lending_library (
  id uuid primary key default gen_random_uuid(),
  location_id uuid,
  equipment_type text not null,
  item_name text not null,
  description text,
  quantity_available int not null default 0 check (quantity_available >= 0),
  condition text,
  borrow_duration_days int not null default 7,
  status text not null default 'available' check (status in ('available', 'borrowed', 'maintenance')),
  created_at timestamptz not null default now()
);

create table if not exists public.equipment_loans (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment_lending_library(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  borrowed_date timestamptz not null default now(),
  return_date timestamptz,
  returned_date timestamptz,
  condition_returned text,
  approved_by uuid references auth.users(id)
);

create table if not exists public.business_mentors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expertise_areas text[] not null default array[]::text[],
  successful_businesses int,
  willing_to_mentor boolean not null default true,
  mentees_count int not null default 0,
  availability_hours int not null default 5,
  created_at timestamptz not null default now(),
  unique (user_id)
);

create table if not exists public.mentorship_relationships (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references auth.users(id) on delete cascade,
  mentee_id uuid not null references auth.users(id) on delete cascade,
  business_id uuid references public.business_profiles(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'completed', 'paused')),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (mentor_id, mentee_id, business_id)
);

alter table public.offline_sync_queue enable row level security;
alter table public.offline_maps_cache enable row level security;
alter table public.translation_requests enable row level security;
alter table public.volunteer_translators enable row level security;
alter table public.translations_completed enable row level security;
alter table public.skill_classes enable row level security;
alter table public.skill_enrollments enable row level security;
alter table public.skill_resources enable row level security;
alter table public.business_profiles enable row level security;
alter table public.microfinance_requests enable row level security;
alter table public.equipment_lending_library enable row level security;
alter table public.equipment_loans enable row level security;
alter table public.business_mentors enable row level security;
alter table public.mentorship_relationships enable row level security;

drop policy if exists "tier2_offline_owner" on public.offline_sync_queue;
create policy "tier2_offline_owner" on public.offline_sync_queue
for all using (user_id = auth.uid() or public.is_moderator()) with check (user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier2_offline_maps_owner" on public.offline_maps_cache;
create policy "tier2_offline_maps_owner" on public.offline_maps_cache
for all using (user_id = auth.uid() or public.is_moderator()) with check (user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier2_translation_requests_visible" on public.translation_requests;
create policy "tier2_translation_requests_visible" on public.translation_requests
for select using (status = 'pending' or user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier2_translation_requests_owner_insert" on public.translation_requests;
create policy "tier2_translation_requests_owner_insert" on public.translation_requests
for insert with check (user_id = auth.uid());

drop policy if exists "tier2_translators_visible" on public.volunteer_translators;
create policy "tier2_translators_visible" on public.volunteer_translators
for select using (verified = true or user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier2_translators_owner" on public.volunteer_translators;
create policy "tier2_translators_owner" on public.volunteer_translators
for insert with check (user_id = auth.uid());

drop policy if exists "tier2_translation_completed_owner" on public.translations_completed;
create policy "tier2_translation_completed_owner" on public.translations_completed
for all using (translator_id = auth.uid() or public.is_moderator()) with check (translator_id = auth.uid() or public.is_moderator());

drop policy if exists "tier2_public_read_skill_classes" on public.skill_classes;
create policy "tier2_public_read_skill_classes" on public.skill_classes
for select using (status in ('published', 'active') or instructor_id = auth.uid() or public.is_moderator());

drop policy if exists "tier2_skill_classes_owner" on public.skill_classes;
create policy "tier2_skill_classes_owner" on public.skill_classes
for all using (instructor_id = auth.uid() or public.is_moderator()) with check (instructor_id = auth.uid() or public.is_moderator());

drop policy if exists "tier2_skill_enrollments_owner" on public.skill_enrollments;
create policy "tier2_skill_enrollments_owner" on public.skill_enrollments
for all using (user_id = auth.uid() or public.is_moderator()) with check (user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier2_public_read_skill_resources" on public.skill_resources;
create policy "tier2_public_read_skill_resources" on public.skill_resources
for select using (true);

drop policy if exists "tier2_business_profiles_owner_public_active" on public.business_profiles;
create policy "tier2_business_profiles_owner_public_active" on public.business_profiles
for select using (status = 'active' or user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier2_business_profiles_owner_insert" on public.business_profiles;
create policy "tier2_business_profiles_owner_insert" on public.business_profiles
for insert with check (user_id = auth.uid());

drop policy if exists "tier2_microfinance_owner" on public.microfinance_requests;
create policy "tier2_microfinance_owner" on public.microfinance_requests
for all using (
  public.is_moderator()
  or exists (select 1 from public.business_profiles b where b.id = business_id and b.user_id = auth.uid())
) with check (
  public.is_moderator()
  or exists (select 1 from public.business_profiles b where b.id = business_id and b.user_id = auth.uid())
);

drop policy if exists "tier2_public_read_available_equipment" on public.equipment_lending_library;
create policy "tier2_public_read_available_equipment" on public.equipment_lending_library
for select using (status = 'available' or public.is_moderator());

drop policy if exists "tier2_equipment_loans_owner" on public.equipment_loans;
create policy "tier2_equipment_loans_owner" on public.equipment_loans
for all using (user_id = auth.uid() or public.is_moderator()) with check (user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier2_business_mentors_visible" on public.business_mentors;
create policy "tier2_business_mentors_visible" on public.business_mentors
for select using (willing_to_mentor = true or user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier2_business_mentors_owner" on public.business_mentors;
create policy "tier2_business_mentors_owner" on public.business_mentors
for insert with check (user_id = auth.uid());

drop policy if exists "tier2_mentorship_relationships_owner" on public.mentorship_relationships;
create policy "tier2_mentorship_relationships_owner" on public.mentorship_relationships
for all using (mentor_id = auth.uid() or mentee_id = auth.uid() or public.is_moderator())
with check (mentor_id = auth.uid() or mentee_id = auth.uid() or public.is_moderator());

do $$
begin
  alter publication supabase_realtime add table public.translation_requests;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.skill_classes;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.business_profiles;
exception when duplicate_object then null;
end $$;
