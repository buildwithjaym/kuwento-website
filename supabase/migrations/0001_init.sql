-- ============================================================================
-- KWENTO — 0001_init.sql
-- Anonymous Filipino storytelling map · Supabase / PostgreSQL schema
-- ----------------------------------------------------------------------------
-- HOW TO RUN
--   1. Open your Supabase project → SQL Editor → New query.
--   2. Paste this entire file and press Run.
--   It is safe to run on a fresh project. Re-running is safe for most objects
--   (tables use IF NOT EXISTS, policies/functions/views are replaced).
--
-- SECURITY MODEL (short version)
--   • Public reads go through the `public_stories` and `public_profiles` views.
--     They never expose emails, admin flags, submitter hashes, exact GPS, or
--     non-approved stories.
--   • Direct table access is revoked from `anon`. `authenticated` can only read
--     their own profile + moderation tables if `is_admin()` is true (RLS).
--   • All writes (submit story, submit report, moderate, resolve report) go
--     through SECURITY DEFINER functions with server-side validation and
--     privacy-preserving rate limits. No service-role key is needed in the app.
--   • Sharing requires a signed-in account (auth.uid()). New stories are
--     auto-approved and published immediately; moderators can still remove
--     anything that breaks the Community Guidelines from /admin.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

-- Public identities. One row per auth user. Email lives ONLY in auth.users.
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  username      text not null unique
                check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name  text check (display_name is null or char_length(display_name) <= 50),
  bio           text check (bio is null or char_length(bio) <= 200),
  is_admin      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.profiles is 'Public identities for authenticated accounts. Never contains email or password data.';

-- Stories submitted anonymously or by a signed-in storyteller.
create table if not exists public.stories (
  id                uuid primary key default gen_random_uuid(),
  title             text check (title is null or char_length(title) <= 100),
  message           text not null check (char_length(btrim(message)) between 10 and 1500),
  emotion           text not null check (
                      emotion in (
                        'happy', 'grateful', 'hopeful', 'lonely', 'peaceful',
                        'reflective', 'missing_someone', 'inspired', 'other'
                      )
                    ),
  custom_emotion    text check (custom_emotion is null or char_length(custom_emotion) <= 30),
  city              text check (city is null or char_length(city) <= 80),
  province          text check (province is null or char_length(province) <= 80),
  -- Stored APPROXIMATE coordinates only (rounded to ~1 km). Never raw GPS.
  latitude          double precision
                    check (latitude is null or (latitude between 4 and 22)),
  longitude         double precision
                    check (longitude is null or (longitude between 116 and 128)),
  author_id         uuid references public.profiles (id) on delete set null,
  -- Salted hash of submitter fingerprint, used ONLY for rate limiting. Never public.
  anonymous_user_id text check (anonymous_user_id is null or char_length(anonymous_user_id) <= 128),
  -- Auto-approved: new stories are public immediately. Moderators can still
  -- reject or remove them afterwards.
  status            text not null default 'approved'
                    check (status in ('pending', 'approved', 'rejected', 'removed')),
  created_at        timestamptz not null default now(),
  approved_at       timestamptz default now(),
  -- Generated full-text search vector (title + message).
  search_vector     tsvector generated always as (
                      to_tsvector(
                        'simple',
                        coalesce(title, '') || ' ' || coalesce(message, '')
                      )
                    ) stored,
  constraint stories_coords_pair check (
    (latitude is null) = (longitude is null)
  ),
  constraint stories_other_emotion check (
    emotion <> 'other' or (custom_emotion is not null and char_length(btrim(custom_emotion)) > 0)
  )
);

comment on table public.stories is 'Anonymous stories. Public can only read approved rows through the public_stories view.';
comment on column public.stories.latitude is 'Approximate latitude rounded to 2 decimals (~1.1 km). Exact GPS is never stored.';
comment on column public.stories.longitude is 'Approximate longitude rounded to 2 decimals (~1.1 km). Exact GPS is never stored.';
comment on column public.stories.anonymous_user_id is 'Internal pseudonymous hash for rate limiting. Not exposed publicly.';

-- Upgrade existing projects (from the earlier pending-review flow):
-- 1) Direct inserts (e.g. added by hand in the Supabase Table Editor) publish
--    immediately by default, matching auto-approved submissions from the app.
alter table public.stories alter column status set default 'approved';
alter table public.stories alter column approved_at set default now();

-- 2) One-time backfill: publish anything still waiting in the retired pending
--    queue so older submissions appear on the map right away. Moderators can
--    still remove anything that breaks the guidelines from /admin.
update public.stories
   set status = 'approved',
       approved_at = coalesce(approved_at, created_at, now())
 where status = 'pending';

-- Visitor reports on published stories. Reporter identity is never stored raw.
create table if not exists public.reports (
  id            uuid primary key default gen_random_uuid(),
  story_id      uuid not null references public.stories (id) on delete cascade,
  reason        text not null check (
                  reason in ('inappropriate', 'harassment', 'spam', 'personal_info', 'other')
                ),
  details       text check (details is null or char_length(details) <= 300),
  -- Salted hash for rate limiting / duplicate reports. Never public.
  reporter_hash text check (reporter_hash is null or char_length(reporter_hash) <= 128),
  status        text not null default 'pending'
                check (status in ('pending', 'reviewed', 'resolved', 'dismissed')),
  created_at    timestamptz not null default now(),
  resolved_at   timestamptz
);

-- Audit trail of every moderation decision.
create table if not exists public.moderation_logs (
  id            uuid primary key default gen_random_uuid(),
  story_id      uuid references public.stories (id) on delete set null,
  moderator_id  uuid references public.profiles (id) on delete set null,
  action        text not null check (action in ('approved', 'rejected', 'removed')),
  notes         text check (notes is null or char_length(notes) <= 500),
  created_at    timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. INDEXES (status, emotion, location, publication date, search, rate limit)
-- ----------------------------------------------------------------------------
create index if not exists stories_status_created_idx
  on public.stories (status, created_at desc);

create index if not exists stories_status_emotion_created_idx
  on public.stories (status, emotion, created_at desc);

create index if not exists stories_approved_publication_idx
  on public.stories (approved_at desc nulls last)
  where status = 'approved';

create index if not exists stories_approved_emotion_publication_idx
  on public.stories (emotion, approved_at desc nulls last)
  where status = 'approved';

create index if not exists stories_approved_location_idx
  on public.stories (latitude, longitude)
  where status = 'approved' and latitude is not null;

create index if not exists stories_author_status_created_idx
  on public.stories (author_id, status, created_at desc)
  where author_id is not null;

create index if not exists stories_pending_queue_idx
  on public.stories (created_at asc)
  where status = 'pending';

create index if not exists stories_anonymous_rate_idx
  on public.stories (anonymous_user_id, created_at desc)
  where anonymous_user_id is not null;

create index if not exists stories_search_vector_idx
  on public.stories using gin (search_vector);

create index if not exists reports_status_created_idx
  on public.reports (status, created_at desc);

create index if not exists reports_story_id_idx
  on public.reports (story_id);

create index if not exists reports_reporter_rate_idx
  on public.reports (reporter_hash, created_at desc)
  where reporter_hash is not null;

create index if not exists moderation_logs_created_idx
  on public.moderation_logs (created_at desc);

create index if not exists moderation_logs_story_id_idx
  on public.moderation_logs (story_id);

create index if not exists moderation_logs_moderator_id_idx
  on public.moderation_logs (moderator_id);

create index if not exists profiles_username_lower_idx
  on public.profiles (lower(username));

-- ----------------------------------------------------------------------------
-- 3. HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

-- True when the current JWT belongs to an admin profile.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

-- Keeps profiles.updated_at fresh.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Auto-creates a profile whenever someone signs up with email + password.
-- Username comes from raw_user_meta_data.username (validated in the app) and
-- falls back to a safe generated handle if it is missing or taken.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base     text;
  v_username text;
  v_suffix   integer := 0;
  v_reserved text[] := array[
    'admin','administrator','api','auth','about','explore','guidelines','home',
    'how-it-works','kwento','login','logout','map','moderator','more','official',
    'privacy','random','report','settings','share','signin','signout','signup',
    'stories','story','support','system','null','undefined','new','root','www'
  ];
begin
  v_base := lower(coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'username'), ''),
    split_part(coalesce(new.email, ''), '@', 1)
  ));
  v_base := regexp_replace(v_base, '[^a-z0-9_]', '', 'g');
  v_base := left(v_base, 20);

  if v_base = '' or v_base = any (v_reserved) or char_length(v_base) < 3 then
    v_base := 'kw_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  v_username := v_base;
  while exists (select 1 from public.profiles p where p.username = v_username) loop
    v_suffix := v_suffix + 1;
    v_username := left(v_base, greatest(1, 24 - char_length(v_suffix::text) - 1))
                  || '_' || v_suffix::text;
  end loop;

  insert into public.profiles (id, username)
  values (new.id, v_username)
  on conflict (id) do nothing;

  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. WRITE RPCs (called from Server Actions — no service-role key required)
-- ----------------------------------------------------------------------------

-- Submit a story. Signed-in accounts only (checked via auth.uid()).
-- Auto-approved: the story is publicly visible immediately (status = 'approved',
-- approved_at = now()). Moderators can still remove it later.
-- Rate limit: 5 per hour per fingerprint and 10 per hour per account.
create or replace function public.submit_story(
  p_message        text,
  p_emotion        text,
  p_title          text default null,
  p_custom_emotion text default null,
  p_city           text default null,
  p_province       text default null,
  p_latitude       double precision default null,
  p_longitude      double precision default null,
  p_submitter_hash text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id      uuid;
  v_uid     uuid := auth.uid();
  v_recent  integer;
  v_by_user integer;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles p where p.id = v_uid) then
    raise exception 'PROFILE_REQUIRED' using errcode = '42501';
  end if;

  if p_message is null
     or char_length(btrim(p_message)) < 10
     or char_length(p_message) > 1500 then
    raise exception 'INVALID_MESSAGE' using errcode = '22023';
  end if;

  if p_emotion is null or p_emotion not in (
    'happy', 'grateful', 'hopeful', 'lonely', 'peaceful',
    'reflective', 'missing_someone', 'inspired', 'other'
  ) then
    raise exception 'INVALID_EMOTION' using errcode = '22023';
  end if;

  if p_emotion = 'other' and coalesce(btrim(p_custom_emotion), '') = '' then
    raise exception 'CUSTOM_EMOTION_REQUIRED' using errcode = '22023';
  end if;

  if p_title is not null and char_length(p_title) > 100 then
    raise exception 'TITLE_TOO_LONG' using errcode = '22023';
  end if;

  if (p_latitude is not null and (p_latitude < 4 or p_latitude > 22))
     or (p_longitude is not null and (p_longitude < 116 or p_longitude > 128))
     or ((p_latitude is null) <> (p_longitude is null)) then
    raise exception 'LOCATION_OUT_OF_BOUNDS' using errcode = '22023';
  end if;

  if p_submitter_hash is not null then
    select count(*) into v_recent
      from public.stories
     where anonymous_user_id = p_submitter_hash
       and created_at > now() - interval '1 hour';
    if v_recent >= 5 then
      raise exception 'RATE_LIMITED' using errcode = 'P0001';
    end if;
  end if;

  select count(*) into v_by_user
    from public.stories
   where author_id = v_uid
     and created_at > now() - interval '1 hour';
  if v_by_user >= 10 then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;

  insert into public.stories (
    title, message, emotion, custom_emotion,
    city, province, latitude, longitude,
    author_id, anonymous_user_id, status, approved_at
  )
  values (
    nullif(btrim(coalesce(p_title, '')), ''),
    btrim(p_message),
    p_emotion,
    nullif(btrim(coalesce(p_custom_emotion, '')), ''),
    nullif(btrim(coalesce(p_city, '')), ''),
    nullif(btrim(coalesce(p_province, '')), ''),
    case when p_latitude is null then null
         else round(p_latitude::numeric, 2)::double precision end,
    case when p_longitude is null then null
         else round(p_longitude::numeric, 2)::double precision end,
    v_uid,
    p_submitter_hash,
    'approved',
    now()
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- Report a published story. Max 5 per hour per hash and one open report per story.
create or replace function public.submit_report(
  p_story_id      uuid,
  p_reason        text,
  p_details       text default null,
  p_reporter_hash text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id     uuid;
  v_recent integer;
begin
  if not exists (
    select 1 from public.stories s where s.id = p_story_id and s.status = 'approved'
  ) then
    raise exception 'STORY_NOT_AVAILABLE' using errcode = 'P0001';
  end if;

  if p_reason is null or p_reason not in (
    'inappropriate', 'harassment', 'spam', 'personal_info', 'other'
  ) then
    raise exception 'INVALID_REASON' using errcode = '22023';
  end if;

  if p_details is not null and char_length(p_details) > 300 then
    raise exception 'DETAILS_TOO_LONG' using errcode = '22023';
  end if;

  if p_reporter_hash is not null then
    select count(*) into v_recent
      from public.reports
     where reporter_hash = p_reporter_hash
       and created_at > now() - interval '1 hour';
    if v_recent >= 5 then
      raise exception 'RATE_LIMITED' using errcode = 'P0001';
    end if;

    if exists (
      select 1 from public.reports r
       where r.story_id = p_story_id
         and r.reporter_hash = p_reporter_hash
         and r.status in ('pending', 'reviewed')
    ) then
      raise exception 'ALREADY_REPORTED' using errcode = 'P0001';
    end if;
  end if;

  insert into public.reports (story_id, reason, details, reporter_hash, status)
  values (
    p_story_id,
    p_reason,
    nullif(btrim(coalesce(p_details, '')), ''),
    p_reporter_hash,
    'pending'
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- Admin moderation: approve / reject / remove a story and write an audit log.
create or replace function public.moderate_story(
  p_story_id uuid,
  p_action   text,
  p_notes    text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'NOT_AUTHORIZED' using errcode = '42501';
  end if;

  if p_action is null or p_action not in ('approved', 'rejected', 'removed') then
    raise exception 'INVALID_ACTION' using errcode = '22023';
  end if;

  if not exists (select 1 from public.stories s where s.id = p_story_id) then
    raise exception 'STORY_NOT_FOUND' using errcode = 'P0001';
  end if;

  if p_notes is not null and char_length(p_notes) > 500 then
    raise exception 'NOTES_TOO_LONG' using errcode = '22023';
  end if;

  if p_action = 'approved' then
    update public.stories
       set status = 'approved',
           approved_at = coalesce(approved_at, now())
     where id = p_story_id;
  elsif p_action = 'rejected' then
    update public.stories
       set status = 'rejected'
     where id = p_story_id;
  else
    update public.stories
       set status = 'removed'
     where id = p_story_id;

    -- Removing a story resolves any open reports attached to it.
    update public.reports
       set status = 'resolved',
           resolved_at = now()
     where story_id = p_story_id
       and status in ('pending', 'reviewed');
  end if;

  insert into public.moderation_logs (story_id, moderator_id, action, notes)
  values (
    p_story_id,
    auth.uid(),
    p_action,
    nullif(btrim(coalesce(p_notes, '')), '')
  );
end;
$$;

-- Admin moderation: update a report's status (reviewed / resolved / dismissed).
create or replace function public.resolve_report(
  p_report_id uuid,
  p_status    text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'NOT_AUTHORIZED' using errcode = '42501';
  end if;

  if p_status is null or p_status not in ('reviewed', 'resolved', 'dismissed') then
    raise exception 'INVALID_STATUS' using errcode = '22023';
  end if;

  update public.reports
     set status = p_status,
         resolved_at = case
           when p_status in ('resolved', 'dismissed') then now()
           else resolved_at
         end
   where id = p_report_id;

  if not found then
    raise exception 'REPORT_NOT_FOUND' using errcode = 'P0001';
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. PUBLIC VIEWS (the ONLY way anonymous visitors read data)
-- ----------------------------------------------------------------------------

-- Approved stories only. Coordinates are rounded again (belt & suspenders).
-- Does not expose anonymous_user_id, moderation data, or pending stories.
create or replace view public.public_stories
with (security_barrier = true) as
select
  s.id,
  s.title,
  s.message,
  s.emotion,
  s.custom_emotion,
  s.city,
  s.province,
  case when s.latitude is null then null
       else round(s.latitude::numeric, 2)::double precision end as latitude,
  case when s.longitude is null then null
       else round(s.longitude::numeric, 2)::double precision end as longitude,
  s.author_id,
  p.username as author_username,
  s.status,
  s.created_at,
  s.approved_at
from public.stories s
left join public.profiles p on p.id = s.author_id
where s.status = 'approved';

comment on view public.public_stories is 'Public, approved stories with approximate locations only.';

-- Public identities: no email, no admin flag, no internal ids beyond the uuid.
create or replace view public.public_profiles
with (security_barrier = true) as
select
  p.id,
  p.username,
  p.display_name,
  p.bio,
  p.created_at,
  (
    select count(*)
      from public.stories s
     where s.author_id = p.id
       and s.status = 'approved'
  )::integer as story_count
from public.profiles p;

comment on view public.public_profiles is 'Public profile cards: username, display name, bio, join date, approved story count.';

-- ----------------------------------------------------------------------------
-- 6. TRIGGERS
-- ----------------------------------------------------------------------------
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.stories         enable row level security;
alter table public.reports         enable row level security;
alter table public.moderation_logs enable row level security;

-- profiles: a signed-in user can read & update only their own row (or admin).
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select to authenticated
  using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- stories: admins read everything (moderation dashboard); authors read their own.
drop policy if exists "stories_select_admin" on public.stories;
create policy "stories_select_admin"
  on public.stories for select to authenticated
  using (public.is_admin());

drop policy if exists "stories_select_own" on public.stories;
create policy "stories_select_own"
  on public.stories for select to authenticated
  using (author_id = auth.uid());

-- reports & moderation logs: admins only.
drop policy if exists "reports_select_admin" on public.reports;
create policy "reports_select_admin"
  on public.reports for select to authenticated
  using (public.is_admin());

drop policy if exists "moderation_logs_select_admin" on public.moderation_logs;
create policy "moderation_logs_select_admin"
  on public.moderation_logs for select to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 8. PRIVILEGES (explicit grants — Supabase default grants are broad)
-- ----------------------------------------------------------------------------

-- Wipe broad default privileges first.
revoke all on table public.profiles        from anon, authenticated;
revoke all on table public.stories         from anon, authenticated;
revoke all on table public.reports         from anon, authenticated;
revoke all on table public.moderation_logs from anon, authenticated;
revoke all on table public.public_stories  from anon, authenticated;
revoke all on table public.public_profiles from anon, authenticated;

-- Public view access.
grant select on table public.public_stories  to anon, authenticated;
grant select on table public.public_profiles to anon, authenticated;

-- Signed-in users: own profile read + limited column update, RLS-filtered reads.
grant select on table public.profiles to authenticated;
grant update (username, display_name, bio) on table public.profiles to authenticated;

grant select on table public.stories         to authenticated;
grant select on table public.reports         to authenticated;
grant select on table public.moderation_logs to authenticated;

-- Helper function privileges.
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Trigger functions should never be callable through the API.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;

-- RPC privileges.
-- Stories can only be submitted by signed-in accounts (auto-published).
revoke all on function public.submit_story(
  text, text, text, text, text, text, double precision, double precision, text
) from public, anon;
grant execute on function public.submit_story(
  text, text, text, text, text, text, double precision, double precision, text
) to authenticated;

revoke all on function public.submit_report(uuid, text, text, text) from public;
grant execute on function public.submit_report(uuid, text, text, text) to anon, authenticated;

revoke all on function public.moderate_story(uuid, text, text) from public;
grant execute on function public.moderate_story(uuid, text, text) to authenticated;

revoke all on function public.resolve_report(uuid, text) from public;
grant execute on function public.resolve_report(uuid, text) to authenticated;

-- Make PostgREST pick up the new schema immediately.
notify pgrst, 'reload schema';

-- ============================================================================
-- DONE.
--
-- NEXT STEPS (run once, in the SQL editor):
--
-- 0) Re-run this whole file after updating from an older version: it replaces
--    submit_story (now account-required + auto-approved) and its grants.
--
-- 1) Create your moderator account through the app at /login (Create account),
--    then promote it to admin (replace the username):
--
--      update public.profiles
--         set is_admin = true
--        where username = 'your_username';
--
-- 2) Auth settings → Providers → Email: if you want instant sign-in during
--    development, disable "Confirm email". Otherwise confirm via the emailed
--    link before signing in.
--
-- 3) Sharing a kwento from /share requires a signed-in account. New stories
--    are auto-approved and appear on the map, Explore, Random, and the
--    storyteller's public page immediately.
-- ============================================================================
