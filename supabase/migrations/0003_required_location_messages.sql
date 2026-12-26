-- ============================================================================
-- LetItOut · 0003_required_location_messages.sql
-- Run this migration in the Supabase SQL Editor after 0001_init.sql and
-- 0002_anonymous_stories.sql.
--
-- Adds:
--   1. A database-side blocked-language guard (second line of defence).
--   2. Required location for new stories (city/province + approximate coords).
--   3. Private one-to-one messages sent to a storyteller about a public story,
--      including anonymous sending and recipient-only inbox access.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. BLOCKED LANGUAGE GUARD
-- ----------------------------------------------------------------------------
-- Mirrors lib/profanity.ts for the words this community asked us to block:
--   busit, yawa, bullshit, motherfucker, putangina, fuck you (and variants).
-- Case, repeated letters and letters separated by spaces/punctuation are
-- folded in. The app performs the richer leet-speak check before calling.
create or replace function public.has_blocked_language(p_text text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(coalesce(p_text, '')) ~ (
    '(^|[^a-z])(' ||
    'f+[^a-z]*u+[^a-z]*c+[^a-z]*k+[a-z]*|' ||
    'y+[^a-z]*a+[^a-z]*w+[^a-z]*a+[a-z]*|' ||
    'b+[^a-z]*u+[^a-z]*s+[^a-z]*i+[^a-z]*t+[a-z]*|' ||
    'b+[^a-z]*u+[^a-z]*l+[^a-z]*l+[^a-z]*s+[^a-z]*h+[^a-z]*i+[^a-z]*t+[a-z]*|' ||
    'm+[^a-z]*o+[^a-z]*t+[^a-z]*h+[^a-z]*e+[^a-z]*r+[^a-z]*f+[^a-z]*u+[^a-z]*c+[^a-z]*k+[a-z]*|' ||
    'p+[^a-z]*u+[^a-z]*t+[^a-z]*a+[^a-z]*n+[^a-z]*g+[^a-z]*i+[^a-z]*n+[^a-z]*a+[a-z]*|' ||
    't+[^a-z]*a+[^a-z]*n+[^a-z]*g+[^a-z]*i+[^a-z]*n+[^a-z]*a+[a-z]*' ||
    ')([^a-z]|$)'
  );
$$;

comment on function public.has_blocked_language(text) is
  'True when text contains a blocked profanity stem (case/repeat/separator tolerant).';

revoke all on function public.has_blocked_language(text) from public, anon;
grant execute on function public.has_blocked_language(text) to authenticated;

-- ----------------------------------------------------------------------------
-- 2. STORIES: REQUIRED LOCATION + BLOCKED LANGUAGE
-- ----------------------------------------------------------------------------
alter table public.stories
  add column if not exists is_anonymous boolean not null default false;

comment on column public.stories.is_anonymous is
  'When true, the author is hidden from public views; moderators can still see the author.';

-- Drop the retired 9-arg overload if an older setup still has it.
drop function if exists public.submit_story(
  text, text, text, text, text, text, double precision, double precision, text
);

-- Same 10-arg signature as 0002 so the app keeps calling it unchanged.
create or replace function public.submit_story(
  p_message        text,
  p_emotion        text,
  p_title          text default null,
  p_custom_emotion text default null,
  p_city           text default null,
  p_province       text default null,
  p_latitude       double precision default null,
  p_longitude      double precision default null,
  p_submitter_hash text default null,
  p_is_anonymous   boolean default false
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

  if public.has_blocked_language(p_message)
     or public.has_blocked_language(p_title)
     or public.has_blocked_language(p_custom_emotion) then
    raise exception 'PROFANITY_BLOCKED' using errcode = '22023';
  end if;

  -- Every new story needs an approximate place so it can appear on the map.
  -- (Older rows may still have null location; this only guards new inserts.)
  if coalesce(btrim(p_city), '') = ''
     or coalesce(btrim(p_province), '') = ''
     or p_latitude is null
     or p_longitude is null then
    raise exception 'LOCATION_REQUIRED' using errcode = '22023';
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
    author_id, anonymous_user_id, is_anonymous, status, approved_at
  )
  values (
    nullif(btrim(coalesce(p_title, '')), ''),
    btrim(p_message),
    p_emotion,
    nullif(btrim(coalesce(p_custom_emotion, '')), ''),
    nullif(btrim(coalesce(p_city, '')), ''),
    nullif(btrim(coalesce(p_province, '')), ''),
    round(p_latitude::numeric, 2)::double precision,
    round(p_longitude::numeric, 2)::double precision,
    v_uid,
    p_submitter_hash,
    coalesce(p_is_anonymous, false),
    'approved',
    now()
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.submit_story(
  text, text, text, text, text, text, double precision, double precision, text, boolean
) from public, anon;
grant execute on function public.submit_story(
  text, text, text, text, text, text, double precision, double precision, text, boolean
) to authenticated;

-- ----------------------------------------------------------------------------
-- 3. PRIVATE MESSAGES
-- ----------------------------------------------------------------------------
-- One-way private notes sent to the author of a public (non-anonymous) story.
-- Sender identity is stored for abuse handling, but the recipient only ever
-- sees the sender's username when is_anonymous = false (via my_messages).
create table if not exists public.story_messages (
  id           uuid primary key default gen_random_uuid(),
  story_id     uuid not null references public.stories (id) on delete cascade,
  sender_id    uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  body         text not null check (char_length(btrim(body)) between 1 and 500),
  is_anonymous boolean not null default false,
  read_at      timestamptz,
  created_at   timestamptz not null default now(),
  constraint story_messages_not_self check (sender_id <> recipient_id)
);

comment on table public.story_messages is
  'Private messages to a storyteller about one of their public stories. Never public; reads go through my_messages.';

create index if not exists story_messages_recipient_created_idx
  on public.story_messages (recipient_id, created_at desc);

create index if not exists story_messages_unread_idx
  on public.story_messages (recipient_id, created_at desc)
  where read_at is null;

create index if not exists story_messages_sender_rate_idx
  on public.story_messages (sender_id, created_at desc);

create index if not exists story_messages_story_idx
  on public.story_messages (story_id);

-- Defense in depth: no direct writes or recipient-level reads on the table.
-- (Recipients read the safe `my_messages` view instead, so anonymous senders
-- cannot be de-anonymised by querying sender_id directly.)
alter table public.story_messages enable row level security;

revoke all on table public.story_messages from public, anon, authenticated;

drop policy if exists story_messages_admin_read on public.story_messages;
create policy story_messages_admin_read
  on public.story_messages
  for select
  to authenticated
  using (public.is_admin());

grant select on table public.story_messages to authenticated;

-- Recipient inbox view: only the signed-in recipient's rows, with the sender
-- username hidden for anonymous messages.
create or replace view public.my_messages
with (security_barrier = true) as
select
  m.id,
  m.story_id,
  m.body,
  m.is_anonymous,
  case when m.is_anonymous then null else p.username end as sender_username,
  case when s.status = 'approved' then s.title else null end as story_title,
  case when s.status = 'approved' then left(s.message, 160) else null end as story_excerpt,
  m.read_at,
  m.created_at
from public.story_messages m
left join public.profiles p on p.id = m.sender_id
left join public.stories s on s.id = m.story_id
where m.recipient_id = auth.uid();

comment on view public.my_messages is
  'Private inbox for the signed-in recipient. Anonymous senders are shown without a username.';

revoke all on public.my_messages from public, anon;
grant select on public.my_messages to authenticated;

-- Send a private message to the author of a public, non-anonymous story.
create or replace function public.send_story_message(
  p_story_id     uuid,
  p_body         text,
  p_is_anonymous boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid           uuid := auth.uid();
  v_recipient     uuid;
  v_story_anon    boolean;
  v_story_status  text;
  v_recent        integer;
  v_to_recipient  integer;
  v_id            uuid;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles p where p.id = v_uid) then
    raise exception 'PROFILE_REQUIRED' using errcode = '42501';
  end if;

  if p_body is null
     or char_length(btrim(p_body)) < 1
     or char_length(btrim(p_body)) > 500 then
    raise exception 'INVALID_MESSAGE' using errcode = '22023';
  end if;

  if public.has_blocked_language(p_body) then
    raise exception 'PROFANITY_BLOCKED' using errcode = '22023';
  end if;

  select s.author_id, s.is_anonymous, s.status
    into v_recipient, v_story_anon, v_story_status
    from public.stories s
   where s.id = p_story_id;

  if not found or v_story_status <> 'approved' then
    raise exception 'STORY_NOT_FOUND' using errcode = 'P0002';
  end if;

  -- Anonymous stories hide their author, so there is nobody to message.
  if coalesce(v_story_anon, false) or v_recipient is null then
    raise exception 'RECIPIENT_UNAVAILABLE' using errcode = 'P0002';
  end if;

  if v_recipient = v_uid then
    raise exception 'CANNOT_MESSAGE_SELF' using errcode = '22023';
  end if;

  select count(*) into v_recent
    from public.story_messages
   where sender_id = v_uid
     and created_at > now() - interval '1 hour';
  if v_recent >= 20 then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;

  select count(*) into v_to_recipient
    from public.story_messages
   where sender_id = v_uid
     and recipient_id = v_recipient
     and created_at > now() - interval '1 hour';
  if v_to_recipient >= 6 then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;

  insert into public.story_messages (
    story_id, sender_id, recipient_id, body, is_anonymous
  )
  values (
    p_story_id,
    v_uid,
    v_recipient,
    btrim(p_body),
    coalesce(p_is_anonymous, false)
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.send_story_message(uuid, text, boolean) from public, anon;
grant execute on function public.send_story_message(uuid, text, boolean) to authenticated;

-- Mark every unread message in the caller's inbox as read.
create or replace function public.mark_my_messages_read()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  update public.story_messages
     set read_at = now()
   where recipient_id = auth.uid()
     and read_at is null;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.mark_my_messages_read() from public, anon;
grant execute on function public.mark_my_messages_read() to authenticated;

-- Delete one message from the caller's own inbox.
create or replace function public.delete_my_message(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  delete from public.story_messages
   where id = p_id
     and recipient_id = auth.uid();

  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

revoke all on function public.delete_my_message(uuid) from public, anon;
grant execute on function public.delete_my_message(uuid) to authenticated;

-- Make PostgREST pick up the new tables, views and functions immediately.
notify pgrst, 'reload schema';
