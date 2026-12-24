-- Stage 3: private rooms.
--
-- Replaces create_room and join_room, which could not work on the hosted
-- database (gen_random_bytes lives in the "extensions" schema, and the rejoin
-- path had an ambiguous column), and adds the rest of the room lifecycle.
--
-- Every change to a room goes through a function here. Each one locks the room
-- row first, so simultaneous calls can't overfill or double-start a room.
-- Errors raised without an errcode (P0001) are written for players to read.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Bumped on every visible change. Clients listen for it, then call get_room.
alter table public.rooms add column if not exists version bigint not null default 0;
-- Updated by get_room while a player's screen is open.
alter table public.room_members add column if not exists last_seen_at timestamptz not null default now();

create table private.room_join_failures (
  user_id uuid not null references public.profiles(id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index room_join_failures_user_idx on private.room_join_failures (user_id, attempted_at);
alter table private.room_join_failures enable row level security;

-- ---------------------------------------------------------------------------
-- Internal helpers. Not callable by clients.
-- ---------------------------------------------------------------------------

create or replace function private.game_rules(p_game text)
returns table (max_players smallint, mode text)
language sql immutable set search_path = ''
as $$
  select v.max_players::smallint, v.mode
  from (values
    ('memory_match', 8, 'race'),
    ('tic_tac_toe', 2, 'turn'),
    ('rock_paper_scissors', 8, 'live'),
    ('flag_rush', 8, 'live'),
    ('capital_clash', 8, 'live'),
    ('topic_trivia', 8, 'live')
  ) as v(game, max_players, mode)
  where v.game = p_game;
$$;

-- The signed-in player, who must have finished onboarding.
create or replace function private.require_player()
returns uuid
language plpgsql stable set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Please log in to play with friends.' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_user and p.username is not null) then
    raise exception 'Please finish setting up your profile first.';
  end if;
  return v_user;
end;
$$;

create or replace function private.bump_room(p_room uuid)
returns void
language sql set search_path = ''
as $$
  update public.rooms r set version = r.version + 1 where r.id = p_room;
$$;

-- Gives the room to the longest-waiting player, preferring one who is present.
create or replace function private.hand_over_host(p_room uuid)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_next uuid;
begin
  select m.user_id into v_next
  from public.room_members m
  join public.rooms r on r.id = m.room_id
  where m.room_id = p_room
    and m.left_at is null
    and m.user_id is distinct from r.host_user_id
  order by (m.last_seen_at > now() - interval '45 seconds') desc, m.joined_at, m.user_id
  limit 1;

  if v_next is null then return; end if;

  update public.room_members m
  set role = (case when m.user_id = v_next then 'host' else 'player' end)::public.room_member_role
  where m.room_id = p_room;
  update public.rooms r set host_user_id = v_next where r.id = p_room;
end;
$$;

-- Caller must hold the room lock.
create or replace function private.remove_member(p_room uuid, p_user uuid)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_room public.rooms%rowtype;
begin
  select * into v_room from public.rooms r where r.id = p_room;

  update public.room_members m
  set left_at = now(),
      is_ready = false,
      reconnect_until = case when v_room.status = 'active' then now() + interval '30 seconds' end
  where m.room_id = p_room and m.user_id = p_user and m.left_at is null;
  if not found then return; end if;

  if not exists (select 1 from public.room_members m where m.room_id = p_room and m.left_at is null) then
    update public.rooms r
    set status = (case when r.status = 'active' then 'finished' else 'expired' end)::public.room_status,
        finished_at = now()
    where r.id = p_room and r.status in ('lobby', 'active');
  elsif v_room.host_user_id is null or v_room.host_user_id = p_user then
    perform private.hand_over_host(p_room);
    update public.room_members m set role = 'player' where m.room_id = p_room and m.user_id = p_user;
  end if;

  perform private.bump_room(p_room);
end;
$$;

-- Applies time-based rules to a waiting room. There is no background job:
-- this runs whenever someone uses the room. Caller must hold the room lock.
create or replace function private.tidy_room(p_room uuid)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_room public.rooms%rowtype;
  v_member uuid;
begin
  select * into v_room from public.rooms r where r.id = p_room;
  if v_room.status <> 'lobby' then return; end if;

  if v_room.expires_at <= now() then
    update public.rooms r set status = 'expired', finished_at = now() where r.id = p_room;
    perform private.bump_room(p_room);
    return;
  end if;

  -- Players gone for 5 minutes lose their place. They can join again.
  for v_member in
    select m.user_id from public.room_members m
    where m.room_id = p_room and m.left_at is null and m.last_seen_at < now() - interval '5 minutes'
  loop
    perform private.remove_member(p_room, v_member);
  end loop;

  -- A host gone for 3 minutes hands over, which leaves time to share the code
  -- in another app. A deleted host account hands over at once.
  if exists (
    select 1 from public.rooms r
    left join public.room_members m on m.room_id = r.id and m.user_id = r.host_user_id and m.left_at is null
    where r.id = p_room and r.status = 'lobby'
      and (m.user_id is null or m.last_seen_at < now() - interval '3 minutes')
  ) and exists (
    select 1 from public.room_members m
    join public.rooms r on r.id = m.room_id
    where m.room_id = p_room and m.left_at is null
      and m.user_id is distinct from r.host_user_id
      and m.last_seen_at > now() - interval '45 seconds'
  ) then
    perform private.hand_over_host(p_room);
    perform private.bump_room(p_room);
  end if;
end;
$$;

-- Players can be in one room at a time.
create or replace function private.leave_other_rooms(p_user uuid, p_keep uuid)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_room uuid;
begin
  for v_room in
    select r.id from public.rooms r
    join public.room_members m on m.room_id = r.id
    where m.user_id = p_user and m.left_at is null
      and r.status in ('lobby', 'active')
      and r.id is distinct from p_keep
    order by r.id
    for update of r
  loop
    perform private.remove_member(v_room, p_user);
  end loop;
end;
$$;

-- What a player in the room is allowed to see.
create or replace function private.room_snapshot(p_room uuid, p_user uuid)
returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'code', r.code,
    'id', r.id,
    'status', r.status,
    'game', r.selected_game,
    'maxPlayers', r.max_players,
    'version', r.version,
    'me', p_user,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'userId', m.user_id,
        'username', p.username,
        'displayName', p.display_name,
        'countryCode', p.country_code,
        'isHost', m.user_id = r.host_user_id,
        'isReady', m.is_ready,
        'isAway', m.last_seen_at < now() - interval '45 seconds'
      ) order by m.joined_at, m.user_id)
      from public.room_members m
      join public.profiles p on p.id = m.user_id
      where m.room_id = r.id and m.left_at is null
    ), '[]'::jsonb)
  )
  from public.rooms r
  where r.id = p_room;
$$;

-- Finds the room, locks it, applies time rules and checks membership.
create or replace function private.open_room(p_code text, p_user uuid)
returns uuid
language plpgsql set search_path = ''
as $$
declare
  v_room uuid;
begin
  select r.id into v_room from public.rooms r where r.code = upper(trim(p_code))::bpchar for update;
  if v_room is null or not exists (
    select 1 from public.room_members m
    where m.room_id = v_room and m.user_id = p_user and m.left_at is null
  ) then
    return null;
  end if;

  update public.room_members m set last_seen_at = now() where m.room_id = v_room and m.user_id = p_user;
  perform private.tidy_room(v_room);
  return v_room;
end;
$$;

-- ---------------------------------------------------------------------------
-- Functions players can call.
-- ---------------------------------------------------------------------------

drop function if exists public.create_room(smallint);
drop function if exists public.join_room(text);

create function public.create_room(p_game text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_rules record;
  v_code text;
  v_room uuid;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  select * into v_rules from private.game_rules(p_game);
  if not found then
    raise exception 'That game can''t be played with friends yet.';
  end if;

  -- One player's requests queue here, so the limit can't be raced.
  perform 1 from public.profiles p where p.id = v_user for update;

  if (select count(*) from public.room_members m
      where m.user_id = v_user and m.role = 'host' and m.joined_at > now() - interval '10 minutes') >= 10
  then
    raise exception 'You''ve made a lot of rooms. Please wait a few minutes.';
  end if;

  perform private.leave_other_rooms(v_user, null);

  for i in 1..10 loop
    select string_agg(substr(v_alphabet, (get_byte(b.bytes, n) % 32) + 1, 1), '' order by n)
    into v_code
    from (select extensions.gen_random_bytes(6) as bytes) b, generate_series(0, 5) as n;

    insert into public.rooms (code, host_user_id, selected_game, max_players)
    values (v_code, v_user, p_game, v_rules.max_players)
    on conflict (code) do nothing
    returning id into v_room;
    exit when v_room is not null;
  end loop;

  if v_room is null then
    raise exception 'We couldn''t make a room. Please try again.';
  end if;

  insert into public.room_members (room_id, user_id, role) values (v_room, v_user, 'host');
  return private.room_snapshot(v_room, v_user);
end;
$$;

-- Returns the room, or {"error": "not_found"}. A wrong code is returned rather
-- than raised so that the failed attempt is still counted.
create function public.join_room(p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_room public.rooms%rowtype;
  v_member public.room_members%rowtype;
begin
  if (select count(*) from private.room_join_failures f
      where f.user_id = v_user and f.attempted_at > now() - interval '5 minutes') >= 10
  then
    raise exception 'Too many wrong codes. Please wait a few minutes.';
  end if;

  select * into v_room from public.rooms r where r.code = upper(trim(p_code))::bpchar;
  if v_room.id is null then
    delete from private.room_join_failures f where f.user_id = v_user and f.attempted_at < now() - interval '1 hour';
    insert into private.room_join_failures (user_id) values (v_user);
    return jsonb_build_object('error', 'not_found');
  end if;

  select * into v_room from public.rooms r where r.id = v_room.id for update;
  perform private.tidy_room(v_room.id);
  select * into v_room from public.rooms r where r.id = v_room.id;
  select * into v_member from public.room_members m where m.room_id = v_room.id and m.user_id = v_user;

  if v_member.user_id is not null and v_member.left_at is null and v_room.status in ('lobby', 'active') then
    update public.room_members m set last_seen_at = now() where m.room_id = v_room.id and m.user_id = v_user;
    return private.room_snapshot(v_room.id, v_user);
  end if;

  if v_room.status = 'active' then
    if v_member.reconnect_until is null or v_member.reconnect_until < now() then
      raise exception 'This game has already started.';
    end if;
  elsif v_room.status <> 'lobby' then
    raise exception 'This room has closed. Ask your friend for a new code.';
  elsif exists (
    select 1 from public.room_members m
    join public.player_blocks b
      on (b.blocker_id = v_user and b.blocked_id = m.user_id)
      or (b.blocker_id = m.user_id and b.blocked_id = v_user)
    where m.room_id = v_room.id and m.left_at is null
  ) then
    raise exception 'You can''t join this room.';
  end if;

  if (select count(*) from public.room_members m where m.room_id = v_room.id and m.left_at is null) >= v_room.max_players then
    raise exception 'This room is full.';
  end if;

  perform private.leave_other_rooms(v_user, v_room.id);

  insert into public.room_members as m (room_id, user_id, role)
  values (v_room.id, v_user, 'player')
  on conflict (room_id, user_id) do update
  set left_at = null, reconnect_until = null, is_ready = false, role = 'player',
      last_seen_at = now(),
      joined_at = case when v_room.status = 'active' then m.joined_at else now() end;

  perform private.bump_room(v_room.id);
  return private.room_snapshot(v_room.id, v_user);
end;
$$;

-- Current room for a member, or null for everyone else. Calling it also marks
-- the player as present and keeps a waiting room open.
create function public.get_room(p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_room uuid := private.open_room(p_code, v_user);
begin
  if v_room is null then return null; end if;
  -- At most one write a minute, because each one notifies the whole room.
  update public.rooms r set expires_at = now() + interval '15 minutes'
  where r.id = v_room and r.status = 'lobby' and r.expires_at < now() + interval '14 minutes';
  return private.room_snapshot(v_room, v_user);
end;
$$;

create function public.set_ready(p_code text, p_ready boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_room uuid := private.open_room(p_code, v_user);
begin
  if v_room is null then raise exception 'You''re no longer in this room.'; end if;
  if (select r.status from public.rooms r where r.id = v_room) = 'lobby' then
    update public.room_members m set is_ready = coalesce(p_ready, false)
    where m.room_id = v_room and m.user_id = v_user and m.is_ready is distinct from coalesce(p_ready, false);
    if found then perform private.bump_room(v_room); end if;
  end if;
  return private.room_snapshot(v_room, v_user);
end;
$$;

create function public.leave_room(p_code text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_room uuid;
begin
  select r.id into v_room from public.rooms r where r.code = upper(trim(p_code))::bpchar for update;
  if v_room is not null then perform private.remove_member(v_room, v_user); end if;
end;
$$;

-- The host starts once everyone else is ready. Stage 4 fills in the game state.
create function public.start_room(p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_room_id uuid := private.open_room(p_code, v_user);
  v_room public.rooms%rowtype;
begin
  if v_room_id is null then raise exception 'You''re no longer in this room.'; end if;
  select * into v_room from public.rooms r where r.id = v_room_id;

  if v_room.status = 'active' then return private.room_snapshot(v_room_id, v_user); end if;
  if v_room.status <> 'lobby' then raise exception 'This room has closed.'; end if;
  if v_room.host_user_id is distinct from v_user then raise exception 'Only the host can start the game.'; end if;
  if (select count(*) from public.room_members m where m.room_id = v_room_id and m.left_at is null) < 2 then
    raise exception 'You need at least one friend to start.';
  end if;
  if exists (
    select 1 from public.room_members m
    where m.room_id = v_room_id and m.left_at is null and m.user_id <> v_user
      and (not m.is_ready or m.last_seen_at < now() - interval '45 seconds')
  ) then
    raise exception 'Wait until everyone is here and ready.';
  end if;

  update public.rooms r set status = 'active', started_at = now() where r.id = v_room_id;
  insert into public.game_sessions (room_id, game_key, mode)
  select v_room_id, v_room.selected_game, g.mode from private.game_rules(v_room.selected_game) g;
  perform private.bump_room(v_room_id);
  return private.room_snapshot(v_room_id, v_user);
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissions.
-- ---------------------------------------------------------------------------

revoke all on all functions in schema private from public, anon, authenticated;

revoke all on function
  public.create_room(text), public.join_room(text), public.get_room(text),
  public.set_ready(text, boolean), public.leave_room(text), public.start_room(text)
from public, anon;
grant execute on function
  public.create_room(text), public.join_room(text), public.get_room(text),
  public.set_ready(text, boolean), public.leave_room(text), public.start_room(text)
to authenticated;

-- Realtime only tells a player about rows they can read. RLS limits this to
-- rooms they are in, and private columns are left out.
grant select (id, code, status, selected_game, max_players, host_user_id, version, created_at, started_at, finished_at, expires_at)
  on table public.rooms to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rooms'
    )
  then
    alter publication supabase_realtime add table public.rooms;
  end if;
end;
$$;
