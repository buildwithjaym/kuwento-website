-- ============================================================================
-- LetItOut · 0006_message_reactions_and_replies.sql
-- Run this migration in the Supabase SQL Editor after 0001, 0002, 0003, 0004
-- and 0005.
--
-- Adds Facebook/Messenger-style interactions to public story threads:
--   1. Reply threading:
--      story_messages.reply_to_id points at another public message on the same
--      story (ON DELETE SET NULL). The public_story_messages view appends a
--      safe quoted preview of the parent, hiding anonymous senders and
--      anonymous story authors exactly like the message sender itself.
--      post_story_message gains an optional p_reply_to_id argument while the
--      old 3-argument call keeps working through its default.
--   2. Message reactions:
--      At most one reaction per account per message. Aggregate counts are
--      readable through public_story_message_reactions; writing goes through
--      the react_to_story_message RPC. Legacy private notes (is_public =
--      false) can never be reacted to or aggregated.
--   3. Realtime:
--      thread_message inserts now include the quoted reply preview, and
--      thread_reaction broadcasts aggregate counts on thread:<story_id> so
--      open story pages and the Messages chat update live. Realtime failures
--      are caught and never block writes; polling remains the fallback.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. REPLY COLUMN
-- ----------------------------------------------------------------------------
alter table public.story_messages
  add column if not exists reply_to_id uuid
    references public.story_messages(id) on delete set null;

create index if not exists story_messages_reply_to_idx
  on public.story_messages (reply_to_id)
  where reply_to_id is not null;

comment on column public.story_messages.reply_to_id is
  'Optional public parent message on the same story thread that this message replies to (0006+). Cleared when the parent is deleted.';

-- ----------------------------------------------------------------------------
-- 2. REACTION TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.story_message_reactions (
  message_id uuid not null
    references public.story_messages(id) on delete cascade,
  user_id uuid not null
    references public.profiles(id) on delete cascade,
  reaction text not null
    check (reaction in ('like', 'love', 'haha', 'wow', 'sad', 'angry')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

-- The table is only ever read or written through the aggregate view and the
-- security-definer RPCs below, so no direct API access is granted.
alter table public.story_message_reactions enable row level security;
revoke all on public.story_message_reactions from public, anon, authenticated;

comment on table public.story_message_reactions is
  'One Facebook-style reaction per signed-in account per public thread message (0006+). Hidden behind the aggregate view and RPC.';

-- ----------------------------------------------------------------------------
-- 3. PUBLIC REACTION AGGREGATE VIEW
-- ----------------------------------------------------------------------------
-- Only public messages on approved stories are counted. `reacted_by_me` is
-- computed for the current JWT (always false for anonymous readers), so no
-- individual reactor identity is ever exposed.
create or replace view public.public_story_message_reactions
with (security_barrier = true) as
select
  r.message_id,
  r.reaction,
  count(*)::integer as count,
  coalesce(bool_or(r.user_id = auth.uid()), false) as reacted_by_me
from public.story_message_reactions r
join public.story_messages m
  on m.id = r.message_id
 and m.is_public = true
join public.stories s
  on s.id = m.story_id
 and s.status = 'approved'
group by r.message_id, r.reaction;

revoke all on public.public_story_message_reactions from public, anon, authenticated;
grant select on public.public_story_message_reactions to anon, authenticated;

comment on view public.public_story_message_reactions is
  'Aggregate reactions (count + reacted_by_me) for public thread messages on approved stories. Never exposes who else reacted, and legacy private notes are excluded.';

-- ----------------------------------------------------------------------------
-- 4. PUBLIC THREAD VIEW WITH QUOTED REPLY PREVIEW
-- ----------------------------------------------------------------------------
-- Existing columns stay in place; the reply fields are appended. A parent is
-- only previewed when it is still a public message on the same story, and its
-- author label follows the same anonymity rules as regular senders.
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
  m.created_at,
  rm.id as reply_to_id,
  case
    when rm.id is not null then left(rm.body, 160)
    else null
  end as reply_to_body,
  case
    when rm.id is null then null
    when rm.is_anonymous then null
    when s.is_anonymous and rm.sender_id = s.author_id then null
    else rp.username
  end as reply_to_username,
  coalesce(rm.is_anonymous, false) as reply_to_is_anonymous
from public.story_messages m
join public.stories s
  on s.id = m.story_id
 and s.status = 'approved'
left join public.profiles p
  on p.id = m.sender_id
left join public.story_messages rm
  on rm.id = m.reply_to_id
 and rm.story_id = m.story_id
 and rm.is_public = true
left join public.profiles rp
  on rp.id = rm.sender_id
where m.is_public = true;

revoke all on public.public_story_messages from public, anon, authenticated;
grant select on public.public_story_messages to anon, authenticated;

comment on view public.public_story_messages is
  'Public thread messages on approved stories, including safe quoted reply previews. Anonymous senders, anonymous story authors and legacy private notes are never exposed.';

-- ----------------------------------------------------------------------------
-- 5. POST A PUBLIC THREAD MESSAGE (WITH OPTIONAL REPLY)
-- ----------------------------------------------------------------------------
drop function if exists public.post_story_message(uuid, text, boolean);

create or replace function public.post_story_message(
  p_story_id     uuid,
  p_body         text,
  p_is_anonymous boolean default false,
  p_reply_to_id  uuid default null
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

  -- A reply must quote a still-public message on this same story thread.
  if p_reply_to_id is not null then
    if not exists (
      select 1
        from public.story_messages rm
       where rm.id = p_reply_to_id
         and rm.story_id = p_story_id
         and rm.is_public = true
    ) then
      raise exception 'REPLY_NOT_FOUND' using errcode = 'P0002';
    end if;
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
    story_id,
    sender_id,
    recipient_id,
    body,
    is_anonymous,
    is_public,
    read_at,
    reply_to_id
  )
  values (
    p_story_id,
    v_uid,
    v_recipient,
    btrim(p_body),
    coalesce(p_is_anonymous, false),
    true,
    -- The story owner's own replies don't count as unread for themselves.
    case when v_recipient = v_uid then now() else null end,
    p_reply_to_id
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.post_story_message(uuid, text, boolean, uuid) from public, anon;
grant execute on function public.post_story_message(uuid, text, boolean, uuid) to authenticated;

comment on function public.post_story_message(uuid, text, boolean, uuid) is
  'Posts a public thread message on an approved story, optionally replying to another public message on the same story, and notifies the story owner.';

-- ----------------------------------------------------------------------------
-- 6. REACT TO A PUBLIC THREAD MESSAGE
-- ----------------------------------------------------------------------------
-- p_reaction null removes the caller's reaction; any other value sets or
-- changes it. Returns the canonical aggregate counts and the caller's current
-- reaction so clients can replace optimistic state cleanly.
create or replace function public.react_to_story_message(
  p_message_id uuid,
  p_reaction   text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_reaction text;
  v_counts   jsonb;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles p where p.id = v_uid) then
    raise exception 'PROFILE_REQUIRED' using errcode = '42501';
  end if;

  v_reaction := case
    when p_reaction is null then null
    else lower(btrim(p_reaction))
  end;

  if v_reaction is not null
     and v_reaction not in ('like', 'love', 'haha', 'wow', 'sad', 'angry') then
    raise exception 'INVALID_REACTION' using errcode = '22023';
  end if;

  if not exists (
    select 1
      from public.story_messages m
      join public.stories s on s.id = m.story_id
     where m.id = p_message_id
       and m.is_public = true
       and s.status = 'approved'
  ) then
    raise exception 'MESSAGE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_reaction is null then
    delete from public.story_message_reactions
     where message_id = p_message_id
       and user_id = v_uid;
  else
    insert into public.story_message_reactions (
      message_id, user_id, reaction, created_at, updated_at
    )
    values (p_message_id, v_uid, v_reaction, now(), now())
    on conflict (message_id, user_id) do update
      set reaction = excluded.reaction,
          updated_at = now();
  end if;

  select coalesce(jsonb_object_agg(c.reaction, c.total), '{}'::jsonb)
    into v_counts
    from (
      select reaction, count(*)::integer as total
        from public.story_message_reactions
       where message_id = p_message_id
       group by reaction
    ) c;

  return jsonb_build_object(
    'my_reaction', v_reaction,
    'counts', v_counts
  );
end;
$$;

revoke all on function public.react_to_story_message(uuid, text) from public, anon;
grant execute on function public.react_to_story_message(uuid, text) to authenticated;

comment on function public.react_to_story_message(uuid, text) is
  'Sets, changes, or removes (null) the caller''s one reaction on a public thread message, returning { my_reaction, counts }.';

-- ----------------------------------------------------------------------------
-- 7. LIVE PUBLIC THREAD BROADCASTS
-- ----------------------------------------------------------------------------
-- Reads the safe public view so inserted-message broadcasts include the reply
-- preview without ever leaking anonymous identities or unapproved content.
create or replace function public.broadcast_story_thread_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row     public.public_story_messages%rowtype;
  v_payload jsonb;
begin
  if tg_op = 'DELETE' then
    if coalesce(old.is_public, false) then
      begin
        perform realtime.send(
          jsonb_build_object(
            'id', old.id,
            'story_id', old.story_id,
            'deleted', true
          ),
          'thread_message',
          'thread:' || old.story_id::text,
          false
        );
      exception when others then
        -- A Realtime hiccup must never block deleting a message.
        raise warning 'story thread delete broadcast failed: %', sqlerrm;
      end;
    end if;
    return old;
  end if;

  -- Legacy private notes and unapproved stories are not exposed by the view.
  select *
    into v_row
    from public.public_story_messages pm
   where pm.id = new.id;

  if not found then
    return new;
  end if;

  v_payload := jsonb_build_object(
    'id', v_row.id,
    'story_id', v_row.story_id,
    'body', v_row.body,
    'is_anonymous', v_row.is_anonymous,
    'sender_username', v_row.sender_username,
    'created_at',
      to_char(v_row.created_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'reply_to_id', v_row.reply_to_id,
    'reply_to_body', v_row.reply_to_body,
    'reply_to_username', v_row.reply_to_username,
    'reply_to_is_anonymous', coalesce(v_row.reply_to_is_anonymous, false)
  );

  begin
    perform realtime.send(
      v_payload,
      'thread_message',
      'thread:' || new.story_id::text,
      false
    );
  exception when others then
    -- A Realtime hiccup must never block posting a reply.
    raise warning 'story thread broadcast failed: %', sqlerrm;
  end;

  return new;
end;
$$;

revoke all on function public.broadcast_story_thread_message() from public, anon, authenticated;

comment on function public.broadcast_story_thread_message() is
  'Broadcasts safe public thread inserts (including quoted reply previews) and deletes to thread:<story_id> for live story pages and Messages chat.';

-- Aggregated reaction counts after any reaction insert, change, or removal.
-- Only aggregate counts are broadcast; reactor identities stay private.
create or replace function public.broadcast_story_message_reactions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_message_id uuid;
  v_story_id   uuid;
  v_counts     jsonb;
begin
  v_message_id := case when tg_op = 'DELETE' then old.message_id else new.message_id end;

  select m.story_id
    into v_story_id
    from public.story_messages m
    join public.stories s
      on s.id = m.story_id
     and s.status = 'approved'
   where m.id = v_message_id
     and m.is_public = true;

  if not found then
    return null;
  end if;

  select coalesce(jsonb_object_agg(c.reaction, c.total), '{}'::jsonb)
    into v_counts
    from (
      select reaction, count(*)::integer as total
        from public.story_message_reactions
       where message_id = v_message_id
       group by reaction
    ) c;

  begin
    perform realtime.send(
      jsonb_build_object(
        'message_id', v_message_id,
        'story_id', v_story_id,
        'counts', v_counts
      ),
      'thread_reaction',
      'thread:' || v_story_id::text,
      false
    );
  exception when others then
    -- A Realtime hiccup must never block reacting.
    raise warning 'story reaction broadcast failed: %', sqlerrm;
  end;

  return null;
end;
$$;

revoke all on function public.broadcast_story_message_reactions() from public, anon, authenticated;

comment on function public.broadcast_story_message_reactions() is
  'Broadcasts aggregate reaction counts to thread:<story_id> whenever a public message reaction changes.';

do $$
begin
  if exists (
    select 1
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'realtime'
       and p.proname = 'send'
  ) then
    execute 'drop trigger if exists story_messages_thread_broadcast on public.story_messages';
    execute 'create trigger story_messages_thread_broadcast
               after insert or delete on public.story_messages
               for each row execute function public.broadcast_story_thread_message()';

    execute 'drop trigger if exists story_message_reactions_broadcast on public.story_message_reactions';
    execute 'create trigger story_message_reactions_broadcast
               after insert or update or delete on public.story_message_reactions
               for each row execute function public.broadcast_story_message_reactions()';
  end if;
end
$$;

-- Make PostgREST pick up the new/updated views and functions immediately.
notify pgrst, 'reload schema';
