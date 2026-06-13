-- Migration: auto-create public.users profile row when a new auth user is created.
-- This is the canonical Supabase pattern for profile creation.
-- It avoids the RLS chicken-and-egg problem where auth.uid() is NULL
-- immediately after signUp() when email confirmation is required.

-- 1. Function runs as the DB owner (SECURITY DEFINER), bypassing RLS.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, display_name, role, created_at, updated_at)
  values (
    new.id,
    new.email,
    coalesce(
      new.raw_user_meta_data->>'display_name',
      new.raw_user_meta_data->>'full_name',
      split_part(new.email, '@', 1)
    ),
    'user',
    now(),
    now()
  )
  on conflict (id) do nothing;  -- idempotent: re-running is safe
  return new;
end;
$$;

-- 2. Trigger fires after every new row in auth.users.
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
