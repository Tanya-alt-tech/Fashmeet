-- =====================================================================
-- FASHMEET — database setup
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Safe to run once on a fresh project.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- PROFILES ------------------------------------------------
create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  handle          text not null unique check (handle ~ '^[a-z0-9._]{3,24}$'),
  display_name    text not null check (char_length(display_name) between 1 and 30),
  city            text check (city is null or char_length(city) <= 60),
  avatar_url      text,
  tribe           text check (tribe in ('street','y2k','old','afro','thrift','gold')),
  dna             jsonb not null default '{}'::jsonb,
  is_adult        boolean not null default false,
  onboarded       boolean not null default false,
  founding_number int,
  is_admin        boolean not null default false,
  banned          boolean not null default false,
  created_at      timestamptz not null default now()
);

-- Helper checks used by the security rules
create or replace function public.is_admin(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = uid), false)
$$;

create or replace function public.can_post(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select onboarded and is_adult and not banned from public.profiles where id = uid), false)
$$;

-- Founding numbers (first 100) and protection of admin-only columns
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare taken int;
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(7342);
    new.is_admin := false;
    new.banned := false;
    select count(*) into taken from public.profiles where founding_number is not null;
    new.founding_number := case when taken < 100 then taken + 1 else null end;
  elsif auth.uid() is not null and not public.is_admin(auth.uid()) then
    -- members can edit their own profile, but never these columns
    new.id := old.id;
    new.is_admin := old.is_admin;
    new.banned := old.banned;
    new.founding_number := old.founding_number;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.profiles_guard();

-- Create a profile automatically for every new account (email or Google)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta  jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  base  text;
  h     text;
  adult boolean := coalesce(meta->>'is_adult', '') = 'true';
begin
  base := regexp_replace(lower(coalesce(nullif(meta->>'handle',''), split_part(new.email, '@', 1), 'member')), '[^a-z0-9._]', '', 'g');
  if char_length(base) < 3 then base := base || 'fm' || substr(md5(random()::text), 1, 3); end if;
  base := left(base, 20);
  h := base;
  while exists (select 1 from public.profiles where handle = h) loop
    h := left(base, 18) || (floor(random() * 900) + 100)::int;
  end loop;

  insert into public.profiles (id, handle, display_name, city, tribe, dna, is_adult, onboarded)
  values (
    new.id,
    h,
    left(coalesce(nullif(meta->>'display_name',''), nullif(meta->>'full_name',''), nullif(meta->>'name',''), h), 30),
    nullif(left(meta->>'city', 60), ''),
    case when meta->>'tribe' in ('street','y2k','old','afro','thrift','gold') then meta->>'tribe' end,
    case when jsonb_typeof(meta->'dna') = 'object' then meta->'dna' else '{}'::jsonb end,
    adult,
    adult and nullif(meta->>'handle','') is not null
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Public counter for the landing page ("X founding spots left")
create or replace function public.founding_spots_left()
returns int language sql stable security definer set search_path = public as $$
  select greatest(0, 100 - (select count(*) from public.profiles where founding_number is not null))::int
$$;

-- ---------- FIT WALL ------------------------------------------------
create table if not exists public.posts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  image_path  text not null,
  tribe       text not null check (tribe in ('street','y2k','old','afro','thrift','gold')),
  caption     text check (caption is null or char_length(caption) <= 200),
  pieces      jsonb not null default '[]'::jsonb,   -- [{piece, source, kind, url}]
  campus      text check (campus is null or char_length(campus) <= 60),
  is_studio   boolean not null default false,       -- "Shot by Fashmeet Studio" badge (admin sets)
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at  timestamptz not null default now()
);
create index if not exists posts_status_created on public.posts (status, created_at desc);

create or replace function public.posts_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin(auth.uid()) then
    new.user_id := auth.uid();
    new.status := 'pending';
    new.is_studio := false;
  end if;
  return new;
end $$;
drop trigger if exists posts_guard on public.posts;
create trigger posts_guard before insert on public.posts
  for each row execute function public.posts_guard();

create table if not exists public.reactions (
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       smallint not null check (kind between 0 and 2),  -- 0 Hard fit, 1 Need the details, 2 Inspired
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- ---------- TRIBE ROOMS (group chat) --------------------------------
create table if not exists public.messages (
  id         bigint generated always as identity primary key,
  room       text not null check (room in ('street','y2k','old','afro','thrift','gold')),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists messages_room_created on public.messages (room, created_at desc);

-- ---------- STYLE CIRCLES (events) ----------------------------------
create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  dress_code  text,
  description text,
  starts_at   timestamptz not null,
  venue       text not null,
  city        text,
  capacity    int check (capacity is null or capacity > 0),
  image_url   text,
  created_at  timestamptz not null default now()
);

create table if not exists public.rsvps (
  event_id   uuid not null references public.events (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create or replace function public.rsvp_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare cap int; st timestamptz; going int;
begin
  select capacity, starts_at into cap, st from public.events where id = new.event_id for update;
  if st is null then raise exception 'Circle not found'; end if;
  if st < now() then raise exception 'This Circle has already happened'; end if;
  select count(*) into going from public.rsvps where event_id = new.event_id;
  if cap is not null and going >= cap then raise exception 'This Circle is full'; end if;
  if auth.uid() is not null then new.user_id := auth.uid(); end if;
  return new;
end $$;
drop trigger if exists rsvp_guard on public.rsvps;
create trigger rsvp_guard before insert on public.rsvps
  for each row execute function public.rsvp_guard();

-- How many people are going (without revealing who)
create or replace function public.event_going(ids uuid[])
returns table (event_id uuid, going bigint) language sql stable security definer set search_path = public as $$
  select r.event_id, count(*) from public.rsvps r where r.event_id = any(ids) group by r.event_id
$$;

-- ---------- STUDIO BOOKINGS -----------------------------------------
create table if not exists public.bookings (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  package        text not null check (package in ('solo','twin','circle')),
  name           text not null check (char_length(name) between 1 and 60),
  contact        text not null check (char_length(contact) between 5 and 80),
  preferred_date date,
  location       text check (location in ('street','studio','circle')),
  notes          text check (notes is null or char_length(notes) <= 300),
  status         text not null default 'requested' check (status in ('requested','confirmed','done','cancelled')),
  created_at     timestamptz not null default now()
);

create or replace function public.bookings_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin(auth.uid()) then
    new.user_id := auth.uid();
    new.status := 'requested';
  end if;
  return new;
end $$;
drop trigger if exists bookings_guard on public.bookings;
create trigger bookings_guard before insert on public.bookings
  for each row execute function public.bookings_guard();

-- ---------- REPORTS -------------------------------------------------
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post','message','profile')),
  target_id   text not null,
  reason      text not null check (char_length(reason) between 1 and 300),
  status      text not null default 'open' check (status in ('open','closed')),
  created_at  timestamptz not null default now()
);

-- ---------- SECURITY RULES (Row Level Security) ---------------------
alter table public.profiles  enable row level security;
alter table public.posts     enable row level security;
alter table public.reactions enable row level security;
alter table public.messages  enable row level security;
alter table public.events    enable row level security;
alter table public.rsvps     enable row level security;
alter table public.bookings  enable row level security;
alter table public.reports   enable row level security;

-- profiles: members see each other; you edit only yourself
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (true);
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin(auth.uid()))
  with check (id = auth.uid() or public.is_admin(auth.uid()));

-- posts: approved fits are visible to members; yours always; admins see all
drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts for select to authenticated
  using (status = 'approved' or user_id = auth.uid() or public.is_admin(auth.uid()));
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated
  with check (user_id = auth.uid() and public.can_post(auth.uid()));
drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));

-- reactions
drop policy if exists reactions_select on public.reactions;
create policy reactions_select on public.reactions for select to authenticated using (true);
drop policy if exists reactions_insert on public.reactions;
create policy reactions_insert on public.reactions for insert to authenticated with check (user_id = auth.uid());
drop policy if exists reactions_update on public.reactions;
create policy reactions_update on public.reactions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists reactions_delete on public.reactions;
create policy reactions_delete on public.reactions for delete to authenticated using (user_id = auth.uid());

-- messages
drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select to authenticated using (true);
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
  with check (user_id = auth.uid() and public.can_post(auth.uid()));
drop policy if exists messages_delete on public.messages;
create policy messages_delete on public.messages for delete to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));

-- events: anyone can see upcoming Circles; only admins create them
drop policy if exists events_select on public.events;
create policy events_select on public.events for select to anon, authenticated using (true);
drop policy if exists events_admin on public.events;
create policy events_admin on public.events for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- rsvps: you see your own; admins see the guest list
drop policy if exists rsvps_select on public.rsvps;
create policy rsvps_select on public.rsvps for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));
drop policy if exists rsvps_insert on public.rsvps;
create policy rsvps_insert on public.rsvps for insert to authenticated
  with check (user_id = auth.uid() and public.can_post(auth.uid()));
drop policy if exists rsvps_delete on public.rsvps;
create policy rsvps_delete on public.rsvps for delete to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));

-- bookings
drop policy if exists bookings_select on public.bookings;
create policy bookings_select on public.bookings for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));
drop policy if exists bookings_insert on public.bookings;
create policy bookings_insert on public.bookings for insert to authenticated with check (user_id = auth.uid());
drop policy if exists bookings_update on public.bookings;
create policy bookings_update on public.bookings for update to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- reports
drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated with check (reporter = auth.uid());
drop policy if exists reports_admin on public.reports;
create policy reports_admin on public.reports for select to authenticated using (public.is_admin(auth.uid()));
drop policy if exists reports_admin_update on public.reports;
create policy reports_admin_update on public.reports for update to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- functions the website calls
grant execute on function public.founding_spots_left() to anon, authenticated;
grant execute on function public.event_going(uuid[]) to anon, authenticated;

-- ---------- REALTIME (live tribe-room chat) -------------------------
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; when undefined_object then null;
end $$;

-- ---------- PHOTO STORAGE -------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/webp','image/jpeg','image/png']),
  ('fits',    'fits',    true, 8388608, array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;

drop policy if exists fm_upload_own on storage.objects;
create policy fm_upload_own on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars','fits') and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists fm_update_own on storage.objects;
create policy fm_update_own on storage.objects for update to authenticated
  using (bucket_id in ('avatars','fits') and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists fm_delete_own on storage.objects;
create policy fm_delete_own on storage.objects for delete to authenticated
  using (bucket_id in ('avatars','fits') and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin(auth.uid())));

-- ---------- LOCK DOWN INTERNAL HELPERS -----------------------------
revoke execute on function public.profiles_guard(), public.handle_new_user(), public.posts_guard(), public.rsvp_guard(), public.bookings_guard() from public, anon, authenticated;
revoke execute on function public.is_admin(uuid), public.can_post(uuid) from public, anon;
grant execute on function public.is_admin(uuid), public.can_post(uuid) to authenticated;

-- =====================================================================
-- AFTER you sign up on your own site, make yourself admin:
--   update public.profiles set is_admin = true where handle = 'your.handle';
-- =====================================================================
