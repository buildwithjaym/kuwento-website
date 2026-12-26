-- ============================================================================
-- LetItOut · 0004_public_story_threads.sql
-- Run this migration in the Supabase SQL Editor after 0001, 0002 and 0003.
--
-- Turns story messages into public story threads:
--   1. Anyone can read the messages attached to an approved story.
--   2. Any signed-in reader can post a message on any approved story thread
--      (including their own story and anonymous stories), as their username or
--      anonymously.
--   3. Story owners still receive unread notifications for messages other
--      people post on their stories, through my_messages and /messages.
-- ============================================================================

-- Faster public thread reads (newest first, per story).
create index if not exists story_messages_story_created_idx
  on public.story_messages (story_id, created_at desc);

-- Rows created before this migration were private one-to-one notes. Keep
-- them private (is_public = false) so nothing anyone sent under the old
-- private-message promise is ever published retroactively. New thread
-- messages are inserted by post_story_message with is_public = true.
alter table public.story_messages
  add column if not exists is_public boolean not null default false;

-- Story owners can now reply in their own thread, so the old 0003
-- "never message yourself" constraint no longer applies. Self-authored rows
-- are still hidden from their own notification inbox by my_messages.
alter table public.story_messages
  drop constraint if exists story_messages_not_self;

comment on column public.story_messages.is_public is
  'True for messages posted on public story threads (0004+). False for legacy private notes from 0003.';

comment on table public.story_messages is
  'Messages on public story threads, plus legacy private notes (is_public = false) that only the recipient can read via my_messages.';

-- ----------------------------------------------------------------------------
-- 1. PUBLIC THREAD READER VIEW
-- ----------------------------------------------------------------------------
-- Anonymous senders never expose a username. Anonymous story authors also
-- stay hidden if they reply in their own thread.
create or replace view public.public_story_messages
with (security_barrier = true) as
select
  m.id,
  m.story_id,
  m.body,
  m.is_anonymous,
  case
    when m.is_anonymous then null
    when s.is_anonymous and m.sender_id = s.author_id then null
    else p.username
  end as sender_username,
  m.created_at
from public.story_messages m
join public.stories s
  on s.id = m.story_id
 and s.status = 'approved'
left join public.profiles p
  on p.id = m.sender_id
where m.is_public = true;

revoke all on public.public_story_messages from public, anon, authenticated;
grant select on public.public_story_messages to anon, authenticated;

comment on view public.public_story_messages is
  'Public thread messages on approved stories. Anonymous senders, anonymous story authors and legacy private notes are never exposed.';

-- ----------------------------------------------------------------------------
-- 2. OWNER NOTIFICATIONS VIEW
-- ----------------------------------------------------------------------------
-- Kept recipient-scoped for the unread inbox and client notification badge.
-- Messages written by the owner themselves are excluded so only other people's
-- replies notify them.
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
  m.created_at,
  m.is_public
from public.story_messages m
left join public.profiles p on p.id = m.sender_id
left join public.stories s on s.id = m.story_id
where m.recipient_id = auth.uid()
  and m.sender_id <> m.recipient_id;

revoke all on public.my_messages from public, anon, authenticated;
grant select on public.my_messages to authenticated;

comment on view public.my_messages is
  'Notifications for the signed-in story owner: other people''s messages on their approved stories, including anonymous stories. Never exposes anonymous sender identities. Legacy pre-thread notes appear with is_public = false.';

-- ----------------------------------------------------------------------------
-- 3. POST A MESSAGE ON A PUBLIC STORY THREAD
-- ----------------------------------------------------------------------------
drop function if exists public.send_story_message(uuid, text, boolean);

create or replace function public.post_story_message(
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
  v_uid          uuid := auth.uid();
  v_recipient    uuid;
  v_recent       integer;
  v_story_count  integer;
  v_id           uuid;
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

  select s.author_id
    into v_recipient
    from public.stories s
   where s.id = p_story_id
     and s.status = 'approved';

  if not found or v_recipient is null then
    raise exception 'STORY_NOT_FOUND' using errcode = 'P0002';
  end if;

  -- 20 messages/hour per account overall, 12/hour per account per story.
  select count(*) into v_recent
    from public.story_messages
   where sender_id = v_uid
     and created_at > now() - interval '1 hour';
  if v_recent >= 20 then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;

  select count(*) into v_story_count
    from public.story_messages
   where sender_id = v_uid
     and story_id = p_story_id
     and created_at > now() - interval '1 hour';
  if v_story_count >= 12 then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;

  insert into public.story_messages (
    story_id, sender_id, recipient_id, body, is_anonymous, is_public, read_at
  )
  values (
    p_story_id,
    v_uid,
    v_recipient,
    btrim(p_body),
    coalesce(p_is_anonymous, false),
    true,
    -- The story owner's own replies don't count as unread for themselves.
    case when v_recipient = v_uid then now() else null end
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.post_story_message(uuid, text, boolean) from public, anon;
grant execute on function public.post_story_message(uuid, text, boolean) to authenticated;

-- ----------------------------------------------------------------------------
-- 4. MESSAGE ACTIONS
-- ----------------------------------------------------------------------------
-- mark_my_messages_read() from 0003 already marks every unread notification
-- for the caller as read and still applies unchanged.

-- A public thread message can be removed by its sender or by the owner of the
-- story it belongs to.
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
     and (sender_id = auth.uid() or recipient_id = auth.uid());

  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

revoke all on function public.delete_my_message(uuid) from public, anon;
grant execute on function public.delete_my_message(uuid) to authenticated;

-- Make PostgREST pick up the new/updated views and functions immediately.
notify pgrst, 'reload schema';
