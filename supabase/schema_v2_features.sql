-- =====================================================================
-- FASHMEET v2 — Fit of the Day, Twin Fits Challenge, Campus vs Campus,
-- Connect (1-on-1 chats), blocks. Run AFTER schema.sql.
-- =====================================================================

-- ---------- helpers ----------
create or replace function public.ist_today()
returns date language sql stable set search_path = public as $$ select (now() at time zone 'Asia/Kolkata')::date $$;
create or replace function public.ist_week()
returns date language sql stable set search_path = public as $$ select date_trunc('week', now() at time zone 'Asia/Kolkata')::date $$;

-- campus you "rep"
alter table public.profiles add column if not exists campus text check (campus is null or char_length(campus) <= 60);

-- reports can now point at DMs and Twin Fits entries too
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check check (target_type in ('post','message','profile','dm','twin'));

-- ---------- FIT OF THE DAY ----------
create table if not exists public.fotd_votes (
  voter      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  vote_date  date not null default public.ist_today(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (voter, vote_date)
);

create or replace function public.fotd_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then new.voter := auth.uid(); end if;
  new.vote_date := public.ist_today();
  if not exists (select 1 from public.posts where id = new.post_id and status = 'approved') then
    raise exception 'You can only vote for approved fits';
  end if;
  return new;
end $$;
drop trigger if exists fotd_guard on public.fotd_votes;
create trigger fotd_guard before insert or update on public.fotd_votes
  for each row execute function public.fotd_guard();

-- today's crown = most-voted fit from yesterday's voting (falls back to the most-loved fit of the last week)
create or replace function public.fotd_crown()
returns table (post_id uuid, votes bigint) language sql stable security definer set search_path = public as $$
  (select v.post_id, count(*) from public.fotd_votes v join public.posts p on p.id = v.post_id and p.status = 'approved'
    where v.vote_date = public.ist_today() - 1 group by v.post_id order by count(*) desc, min(v.created_at) limit 1)
  union all
  (select p.id, 0::bigint from public.posts p left join public.reactions r on r.post_id = p.id
    where p.status = 'approved' and p.created_at > now() - interval '7 days'
      and not exists (select 1 from public.fotd_votes v where v.vote_date = public.ist_today() - 1)
    group by p.id order by count(r.*) desc, p.created_at desc limit 1)
  limit 1
$$;

-- how many days someone's fit wore the crown (for the badge)
create or replace function public.fotd_wins(uid uuid)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from (
    select v.vote_date, v.post_id, rank() over (partition by v.vote_date order by count(*) desc) as r
    from public.fotd_votes v where v.vote_date < public.ist_today() group by v.vote_date, v.post_id
  ) x join public.posts p on p.id = x.post_id where x.r = 1 and p.user_id = uid
$$;

-- ---------- TWIN FITS CHALLENGE ----------
create table if not exists public.twin_entries (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  team_name      text not null check (char_length(team_name) between 2 and 24),
  partner_handle text check (partner_handle is null or partner_handle ~ '^[a-z0-9._]{3,24}$'),
  image_path     text not null,
  week           date not null default public.ist_week(),
  status         text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at     timestamptz not null default now(),
  unique (user_id, week)
);

create or replace function public.twin_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin(auth.uid()) then
    new.user_id := auth.uid();
    new.status := 'pending';
    new.week := public.ist_week();
  end if;
  return new;
end $$;
drop trigger if exists twin_guard on public.twin_entries;
create trigger twin_guard before insert on public.twin_entries
  for each row execute function public.twin_guard();

create table if not exists public.twin_votes (
  voter      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  winner     uuid not null references public.twin_entries (id) on delete cascade,
  loser      uuid not null references public.twin_entries (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (winner <> loser)
);
create unique index if not exists twin_votes_once on public.twin_votes (voter, least(winner, loser), greatest(winner, loser));

create or replace function public.twin_vote_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then new.voter := auth.uid(); end if;
  if (select count(*) from public.twin_entries e where e.id in (new.winner, new.loser) and e.status = 'approved' and e.week = public.ist_week()) <> 2 then
    raise exception 'That matchup is closed';
  end if;
  if exists (select 1 from public.twin_entries e where e.id in (new.winner, new.loser)
             and (e.user_id = new.voter or e.partner_handle = (select handle from public.profiles where id = new.voter))) then
    raise exception 'You can''t vote in your own matchup';
  end if;
  return new;
end $$;
drop trigger if exists twin_vote_guard on public.twin_votes;
create trigger twin_vote_guard before insert on public.twin_votes
  for each row execute function public.twin_vote_guard();

create or replace function public.twin_leaderboard(wk date default null)
returns table (entry_id uuid, wins bigint, battles bigint) language sql stable security definer set search_path = public as $$
  select e.id,
    (select count(*) from public.twin_votes v where v.winner = e.id),
    (select count(*) from public.twin_votes v where v.winner = e.id or v.loser = e.id)
  from public.twin_entries e
  where e.status = 'approved' and e.week = coalesce(wk, public.ist_week())
$$;

-- ---------- CAMPUS VS CAMPUS ----------
create or replace function public.campus_scores(since timestamptz default date_trunc('month', now()))
returns table (campus text, fits bigint, reactions bigint, score bigint) language sql stable security definer set search_path = public as $$
  select (array_agg(trim(p.campus) order by p.created_at))[1], count(distinct p.id), count(r.*), count(distinct p.id) * 10 + count(r.*)
  from public.posts p left join public.reactions r on r.post_id = p.id
  where p.status = 'approved' and p.campus is not null and char_length(trim(p.campus)) > 0 and p.created_at >= since
  group by lower(trim(p.campus))
  order by 4 desc
  limit 20
$$;

create or replace function public.campus_mvp(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  with mine as (select lower(trim(campus)) c from public.profiles where id = uid and campus is not null),
  counts as (
    select p.user_id, count(*) n from public.posts p, mine
    where p.status = 'approved' and lower(trim(p.campus)) = mine.c and p.created_at >= date_trunc('month', now())
    group by p.user_id
  )
  select coalesce((select user_id = uid from counts order by n desc limit 1), false)
$$;

-- ---------- CONNECT (private 1-on-1 chats, both people must accept) ----------
create table if not exists public.blocks (
  blocker    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

create table if not exists public.connections (
  id         uuid primary key default gen_random_uuid(),
  requester  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  addressee  uuid not null references public.profiles (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);
create unique index if not exists connections_pair on public.connections (least(requester, addressee), greatest(requester, addressee));
create index if not exists connections_addressee on public.connections (addressee);
create index if not exists connections_requester on public.connections (requester);

create or replace function public.is_blocked(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a))
$$;

create or replace function public.connection_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.requester := auth.uid(); end if;
    new.status := 'pending';
    if public.is_blocked(new.requester, new.addressee) then raise exception 'You can''t connect with this person'; end if;
  else
    new.requester := old.requester; new.addressee := old.addressee; new.created_at := old.created_at;
    if auth.uid() is not null and auth.uid() <> old.addressee and not public.is_admin(auth.uid()) then
      raise exception 'Only the person you asked can accept';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists connection_guard on public.connections;
create trigger connection_guard before insert or update on public.connections
  for each row execute function public.connection_guard();

-- blocking someone ends any connection between you
create or replace function public.block_cleanup()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.connections where (requester = new.blocker and addressee = new.blocked) or (requester = new.blocked and addressee = new.blocker);
  return new;
end $$;
drop trigger if exists block_cleanup on public.blocks;
create trigger block_cleanup after insert on public.blocks
  for each row execute function public.block_cleanup();

create table if not exists public.dms (
  id            bigint generated always as identity primary key,
  connection_id uuid not null references public.connections (id) on delete cascade,
  sender        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body          text not null check (char_length(body) between 1 and 1000),
  created_at    timestamptz not null default now()
);
create index if not exists dms_conn_created on public.dms (connection_id, created_at desc);
create index if not exists dms_sender on public.dms (sender);

create or replace function public.in_connection(cid uuid, uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.connections c where c.id = cid and uid in (c.requester, c.addressee))
$$;
create or replace function public.can_dm(cid uuid, uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.connections c where c.id = cid and c.status = 'accepted' and uid in (c.requester, c.addressee)
    and not public.is_blocked(c.requester, c.addressee))
$$;

-- ---------- SECURITY RULES ----------
alter table public.fotd_votes   enable row level security;
alter table public.twin_entries enable row level security;
alter table public.twin_votes   enable row level security;
alter table public.blocks       enable row level security;
alter table public.connections  enable row level security;
alter table public.dms          enable row level security;

drop policy if exists fotd_select on public.fotd_votes;
create policy fotd_select on public.fotd_votes for select to authenticated using (voter = (select auth.uid()));
drop policy if exists fotd_insert on public.fotd_votes;
create policy fotd_insert on public.fotd_votes for insert to authenticated with check (voter = (select auth.uid()) and public.can_post((select auth.uid())));
drop policy if exists fotd_update on public.fotd_votes;
create policy fotd_update on public.fotd_votes for update to authenticated using (voter = (select auth.uid())) with check (voter = (select auth.uid()));
drop policy if exists fotd_delete on public.fotd_votes;
create policy fotd_delete on public.fotd_votes for delete to authenticated using (voter = (select auth.uid()));

drop policy if exists twin_select on public.twin_entries;
create policy twin_select on public.twin_entries for select to authenticated
  using (status = 'approved' or user_id = (select auth.uid()) or public.is_admin((select auth.uid())));
drop policy if exists twin_insert on public.twin_entries;
create policy twin_insert on public.twin_entries for insert to authenticated with check (user_id = (select auth.uid()) and public.can_post((select auth.uid())));
drop policy if exists twin_update on public.twin_entries;
create policy twin_update on public.twin_entries for update to authenticated using (public.is_admin((select auth.uid()))) with check (public.is_admin((select auth.uid())));
drop policy if exists twin_delete on public.twin_entries;
create policy twin_delete on public.twin_entries for delete to authenticated using (user_id = (select auth.uid()) or public.is_admin((select auth.uid())));

drop policy if exists tv_select on public.twin_votes;
create policy tv_select on public.twin_votes for select to authenticated using (voter = (select auth.uid()));
drop policy if exists tv_insert on public.twin_votes;
create policy tv_insert on public.twin_votes for insert to authenticated with check (voter = (select auth.uid()) and public.can_post((select auth.uid())));

drop policy if exists blocks_select on public.blocks;
create policy blocks_select on public.blocks for select to authenticated using (blocker = (select auth.uid()));
drop policy if exists blocks_insert on public.blocks;
create policy blocks_insert on public.blocks for insert to authenticated with check (blocker = (select auth.uid()));
drop policy if exists blocks_delete on public.blocks;
create policy blocks_delete on public.blocks for delete to authenticated using (blocker = (select auth.uid()));

drop policy if exists conn_select on public.connections;
create policy conn_select on public.connections for select to authenticated using ((select auth.uid()) in (requester, addressee));
drop policy if exists conn_insert on public.connections;
create policy conn_insert on public.connections for insert to authenticated with check (requester = (select auth.uid()) and public.can_post((select auth.uid())));
drop policy if exists conn_update on public.connections;
create policy conn_update on public.connections for update to authenticated using ((select auth.uid()) = addressee) with check ((select auth.uid()) = addressee);
drop policy if exists conn_delete on public.connections;
create policy conn_delete on public.connections for delete to authenticated using ((select auth.uid()) in (requester, addressee));

drop policy if exists dms_select on public.dms;
create policy dms_select on public.dms for select to authenticated
  using (public.in_connection(connection_id, (select auth.uid()))
    or (public.is_admin((select auth.uid())) and exists (select 1 from public.reports r where r.target_type = 'dm' and r.target_id = dms.id::text)));
drop policy if exists dms_insert on public.dms;
create policy dms_insert on public.dms for insert to authenticated
  with check (sender = (select auth.uid()) and public.can_post((select auth.uid())) and public.can_dm(connection_id, (select auth.uid())));
drop policy if exists dms_delete on public.dms;
create policy dms_delete on public.dms for delete to authenticated using (sender = (select auth.uid()) or public.is_admin((select auth.uid())));

-- realtime for private chats and connection requests
do $$ begin alter publication supabase_realtime add table public.dms; exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.connections; exception when duplicate_object then null; when undefined_object then null; end $$;

-- photo storage: Twin Fits entries live in the fits bucket under your own folder (existing rules cover it)

-- ---------- function access ----------
revoke execute on function public.fotd_guard(), public.twin_guard(), public.twin_vote_guard(), public.connection_guard(), public.block_cleanup() from public, anon, authenticated;
revoke execute on function public.fotd_crown(), public.fotd_wins(uuid), public.twin_leaderboard(date), public.campus_scores(timestamptz), public.campus_mvp(uuid),
  public.is_blocked(uuid, uuid), public.in_connection(uuid, uuid), public.can_dm(uuid, uuid) from public, anon;
grant execute on function public.fotd_crown(), public.fotd_wins(uuid), public.twin_leaderboard(date), public.campus_scores(timestamptz), public.campus_mvp(uuid),
  public.is_blocked(uuid, uuid), public.in_connection(uuid, uuid), public.can_dm(uuid, uuid) to authenticated;
