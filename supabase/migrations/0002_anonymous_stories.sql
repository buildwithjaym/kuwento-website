-- ============================================================================
-- KWENTO · Anonymous Stories Support
-- Run this migration in Supabase SQL Editor after 0001_init.sql.
-- ============================================================================

alter table public.stories
  add column if not exists is_anonymous boolean not null default false;

comment on column public.stories.is_anonymous is 'When true, the author is hidden from public views; moderators can still see the author.';

-- Drop the original 9-arg overload so PostgREST never hits an ambiguous
-- function call (PGRST203) when p_is_anonymous is omitted.
drop function if exists public.submit_story(
  text, text, text, text, text, text, double precision, double precision, text
);

-- Replace with the 10-arg version that accepts p_is_anonymous.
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
    case when p_latitude is null then null
         else round(p_latitude::numeric, 2)::double precision end,
    case when p_longitude is null then null
         else round(p_longitude::numeric, 2)::double precision end,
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

-- Hide author_id and author_username on public_stories when is_anonymous is true.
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
  case when s.is_anonymous then null else s.author_id end as author_id,
  case when s.is_anonymous then null else p.username end as author_username,
  s.status,
  s.created_at,
  s.approved_at
from public.stories s
left join public.profiles p on p.id = s.author_id
where s.status = 'approved';

comment on view public.public_stories is 'Public, approved stories with approximate locations and optional anonymity.';

-- Keep public profile story counts aligned with the stories listed there:
-- anonymous kwentos do not appear on the profile, so they are not counted.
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
       and s.is_anonymous = false
  )::integer as story_count
from public.profiles p;

comment on view public.public_profiles is 'Public profile cards: username, display name, bio, join date, approved non-anonymous story count.';

grant select on table public.public_stories  to anon, authenticated;
grant select on table public.public_profiles to anon, authenticated;

-- Make PostgREST pick up the replaced RPC and views immediately.
notify pgrst, 'reload schema';
