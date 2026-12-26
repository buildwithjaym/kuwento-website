-- ============================================================================
-- LetItOut · 0005_messages_realtime_and_read_state.sql
-- Run this migration in the Supabase SQL Editor after 0001, 0002, 0003 and 0004.
--
-- 1. Live public thread broadcasts:
--    Whenever a public story-thread message is posted or deleted, broadcast a
--    safe payload on the public Realtime topic `thread:<story_id>` so open
--    story pages and the Messages chat update instantly. Only fields that are
--    already public through `public_story_messages` are broadcast; anonymous
--    senders and anonymous story authors stay hidden. If the Realtime
--    `realtime.send` helper is not available, this part is skipped and the
--    app keeps working through its polling fallback.
-- 2. Per-story read state:
--    mark_story_messages_read(story_id) marks only one conversation's
--    notifications as read, so opening a chat doesn't clear the rest of the
--    inbox.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. PER-STORY READ STATE
-- ----------------------------------------------------------------------------
create or replace function public.mark_story_messages_read(p_story_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated integer;
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  update public.story_messages
     set read_at = now()
   where recipient_id = auth.uid()
     and story_id = p_story_id
     and sender_id <> auth.uid()
     and read_at is null;

  get diagnostics v_updated = row_count;
  return v_updated;
end;
$$;

revoke all on function public.mark_story_messages_read(uuid) from public, anon;
grant execute on function public.mark_story_messages_read(uuid) to authenticated;

comment on function public.mark_story_messages_read(uuid) is
  'Marks the caller''s unread notifications for one story as read.';

-- ----------------------------------------------------------------------------
-- 2. LIVE PUBLIC THREAD BROADCASTS
-- ----------------------------------------------------------------------------
-- Trigger functions are revoked from API roles; the trigger itself still runs
-- as the table owner when messages are inserted or deleted.
create or replace function public.broadcast_story_thread_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payload      jsonb;
  v_author_id    uuid;
  v_story_anon   boolean;
  v_story_status text;
  v_username     text;
  v_sender       text;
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

  -- Legacy private notes (is_public = false) are never broadcast.
  if not coalesce(new.is_public, false) then
    return new;
  end if;

  select s.author_id, s.is_anonymous, s.status, p.username
    into v_author_id, v_story_anon, v_story_status, v_username
    from public.stories s
    left join public.profiles p on p.id = new.sender_id
   where s.id = new.story_id;

  if v_story_status is distinct from 'approved' then
    return new;
  end if;

  -- Mirror the public_story_messages view: anonymous senders never expose a
  -- username, nor do authors of anonymous stories replying in their own thread.
  v_sender := case
    when new.is_anonymous then null
    when coalesce(v_story_anon, false) and new.sender_id = v_author_id then null
    else v_username
  end;

  v_payload := jsonb_build_object(
    'id', new.id,
    'story_id', new.story_id,
    'body', new.body,
    'is_anonymous', new.is_anonymous,
    'sender_username', v_sender,
    'created_at',
      to_char(new.created_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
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
  end if;
end
$$;

comment on function public.broadcast_story_thread_message() is
  'Broadcasts safe public thread inserts/deletes to the public Realtime topic thread:<story_id> for live story pages and Messages chat.';

notify pgrst, 'reload schema';
