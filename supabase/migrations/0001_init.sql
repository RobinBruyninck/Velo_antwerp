-- Velo Antwerpen: tables for profiles, favourites and check-ins.
-- Run once in Supabase > SQL Editor. Every table has RLS on:
-- a user can only see and change their own rows.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  default_mode text not null default 'bike' check (default_mode in ('bike', 'slot')),
  onboarding_done boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.favourites (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  station_id text not null,
  created_at timestamptz not null default now(),
  unique (user_id, station_id)
);

create table public.checkins (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  station_id text not null,
  kind text not null check (kind in ('pickup', 'dropoff')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.favourites enable row level security;
alter table public.checkins enable row level security;

create policy "Own profile: read" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Own profile: update" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Own favourites: read" on public.favourites
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own favourites: insert" on public.favourites
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own favourites: delete" on public.favourites
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Own checkins: read" on public.checkins
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own checkins: insert" on public.checkins
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own checkins: delete" on public.checkins
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Create a profile row for every new user.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
