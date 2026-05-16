create extension if not exists "pgcrypto";

create table if not exists public.crisis_alerts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  severity_level text not null check (severity_level in ('blue', 'yellow', 'red')),
  location_name text not null,
  latitude double precision,
  longitude double precision,
  radius_km double precision default 50,
  crisis_type text not null,
  status text not null default 'active' check (status in ('active', 'resolved', 'archived')),
  verified_by uuid references auth.users(id),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Only add phone_number column if users table exists
do $$
begin
  if to_regclass('public.users') is not null then
    alter table public.users add column if not exists phone_number text unique;
  end if;
end $$;

create table if not exists public.user_crisis_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  crisis_id uuid references public.crisis_alerts(id) on delete cascade,
  region text,
  notification_preference text not null default 'all',
  distance_preference int not null default 100,
  created_at timestamptz not null default now(),
  constraint crisis_subscription_target check (crisis_id is not null or region is not null)
);

create table if not exists public.crisis_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  crisis_id uuid references public.crisis_alerts(id) on delete cascade,
  title text not null,
  message text not null,
  read boolean not null default false,
  sent_at timestamptz not null default now(),
  read_at timestamptz
);

create table if not exists public.supply_requests (
  id uuid primary key default gen_random_uuid(),
  crisis_id uuid references public.crisis_alerts(id),
  user_id uuid references auth.users(id),
  supply_type text not null,
  quantity numeric not null check (quantity > 0),
  unit text not null,
  urgency_level text not null default 'medium' check (urgency_level in ('low', 'medium', 'high', 'critical')),
  location_name text not null,
  latitude double precision,
  longitude double precision,
  description text,
  status text not null default 'open' check (status in ('open', 'matched', 'fulfilled', 'cancelled')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.supply_offers (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid references auth.users(id),
  supply_type text not null,
  quantity numeric not null check (quantity > 0),
  unit text not null,
  location_name text not null,
  latitude double precision,
  longitude double precision,
  expiration_date timestamptz,
  description text,
  status text not null default 'available' check (status in ('available', 'matched', 'delivered', 'expired')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.supply_matches (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.supply_requests(id) on delete cascade,
  offer_id uuid not null references public.supply_offers(id) on delete cascade,
  quantity_matched numeric not null check (quantity_matched > 0),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'in_transit', 'delivered', 'cancelled')),
  matched_by uuid references auth.users(id),
  matched_at timestamptz not null default now(),
  delivered_at timestamptz,
  unique (request_id, offer_id)
);

create table if not exists public.helper_verification (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  verification_type text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'expired')),
  verified_documents jsonb not null default '[]'::jsonb,
  verifier_id uuid references auth.users(id),
  verified_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.helper_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  badge_type text not null,
  verified boolean not null default false,
  verified_at timestamptz,
  issued_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (user_id, badge_type)
);

create table if not exists public.missing_persons (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  age int check (age is null or age between 0 and 130),
  gender text,
  description text,
  last_seen_location text,
  last_seen_date timestamptz,
  photo_url text,
  reported_by_user_id uuid references auth.users(id),
  status text not null default 'missing' check (status in ('missing', 'found', 'reunited', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.family_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  family_member_id uuid not null references auth.users(id) on delete cascade,
  relation text not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  unique (user_id, family_member_id)
);

create table if not exists public.safety_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null,
  location text,
  message text,
  sent_via text not null default 'web' check (sent_via in ('web', 'sms', 'ussd')),
  created_at timestamptz not null default now()
);

alter table public.crisis_alerts enable row level security;
alter table public.user_crisis_subscriptions enable row level security;
alter table public.crisis_notifications enable row level security;
alter table public.supply_requests enable row level security;
alter table public.supply_offers enable row level security;
alter table public.supply_matches enable row level security;
alter table public.helper_verification enable row level security;
alter table public.helper_badges enable row level security;
alter table public.missing_persons enable row level security;
alter table public.family_connections enable row level security;
alter table public.safety_checkins enable row level security;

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

drop policy if exists "tier1_public_read_active_crisis" on public.crisis_alerts;
create policy "tier1_public_read_active_crisis" on public.crisis_alerts
for select using (status = 'active' or public.is_moderator());

drop policy if exists "tier1_staff_manage_crisis" on public.crisis_alerts;
create policy "tier1_staff_manage_crisis" on public.crisis_alerts
for all using (public.is_moderator()) with check (public.is_moderator());

drop policy if exists "tier1_public_read_open_supply_requests" on public.supply_requests;
create policy "tier1_public_read_open_supply_requests" on public.supply_requests
for select using (status in ('open', 'matched') or created_by = auth.uid() or public.is_moderator());

drop policy if exists "tier1_public_read_available_supply_offers" on public.supply_offers;
create policy "tier1_public_read_available_supply_offers" on public.supply_offers
for select using (status in ('available', 'matched') or created_by = auth.uid() or supplier_id = auth.uid() or public.is_moderator());

drop policy if exists "tier1_supply_requests_owner_insert" on public.supply_requests;
create policy "tier1_supply_requests_owner_insert" on public.supply_requests
for insert with check (created_by = auth.uid() and user_id = auth.uid());

drop policy if exists "tier1_supply_offers_owner_insert" on public.supply_offers;
create policy "tier1_supply_offers_owner_insert" on public.supply_offers
for insert with check (created_by = auth.uid() and supplier_id = auth.uid());

drop policy if exists "tier1_supply_matches_user_access" on public.supply_matches;
create policy "tier1_supply_matches_user_access" on public.supply_matches
for all using (
  matched_by = auth.uid()
  or public.is_moderator()
  or exists (select 1 from public.supply_requests r where r.id = request_id and r.created_by = auth.uid())
  or exists (select 1 from public.supply_offers o where o.id = offer_id and (o.created_by = auth.uid() or o.supplier_id = auth.uid()))
) with check (matched_by = auth.uid() or public.is_moderator());

drop policy if exists "tier1_helper_verification_owner" on public.helper_verification;
create policy "tier1_helper_verification_owner" on public.helper_verification
for all using (user_id = auth.uid() or public.is_moderator()) with check (user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier1_public_read_verified_badges" on public.helper_badges;
create policy "tier1_public_read_verified_badges" on public.helper_badges
for select using (verified = true or user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier1_staff_manage_badges" on public.helper_badges;
create policy "tier1_staff_manage_badges" on public.helper_badges
for all using (public.is_moderator()) with check (public.is_moderator());

drop policy if exists "tier1_public_read_missing" on public.missing_persons;
create policy "tier1_public_read_missing" on public.missing_persons
for select using (status = 'missing' or reported_by_user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier1_missing_owner_insert" on public.missing_persons;
create policy "tier1_missing_owner_insert" on public.missing_persons
for insert with check (reported_by_user_id = auth.uid());

drop policy if exists "tier1_family_connections_owner" on public.family_connections;
create policy "tier1_family_connections_owner" on public.family_connections
for all using (user_id = auth.uid() or family_member_id = auth.uid() or public.is_moderator())
with check (user_id = auth.uid() or public.is_moderator());

drop policy if exists "tier1_safety_checkins_owner" on public.safety_checkins;
create policy "tier1_safety_checkins_owner" on public.safety_checkins
for all using (user_id = auth.uid() or public.is_moderator()) with check (user_id = auth.uid() or public.is_moderator());

do $$
begin
  alter publication supabase_realtime add table public.crisis_alerts;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.supply_requests;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.supply_offers;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.safety_checkins;
exception when duplicate_object then null;
end $$;
