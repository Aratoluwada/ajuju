-- Stage 4: server-run matches, starting with Tic-Tac-Toe.
--
-- The database owns the board, whose turn it is, the clock, the result and the
-- points. Players only send a move. All functions that change a match hold the
-- room lock (see private.open_room), so two moves can never be applied at once.
--
-- When a match ends the room goes back to waiting, so the same ready and start
-- steps are used to play again.

-- Only games with server rules can be played in a room.
create or replace function private.game_rules(p_game text)
returns table (max_players smallint, mode text)
language sql immutable set search_path = ''
as $$
  select v.max_players::smallint, v.mode
  from (values ('tic_tac_toe', 2, 'turn')) as v(game, max_players, mode)
  where v.game = p_game;
$$;

create or replace function private.turn_length()
returns interval language sql immutable set search_path = ''
as $$ select interval '30 seconds'; $$;

create or replace function private.current_match(p_room uuid)
returns public.game_sessions
language sql stable set search_path = ''
as $$
  select s from public.game_sessions s
  where s.room_id = p_room and s.status = 'active'
  order by s.created_at desc limit 1;
$$;

-- Ends a match exactly once: saves results, awards points, reopens the room.
-- p_winner is null for a draw. p_forfeit is the player who left or ran out of
-- time, who gets no points.
create or replace function private.finish_match(
  p_session uuid, p_players uuid[], p_winner uuid, p_forfeit uuid, p_reason text
)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_session public.game_sessions%rowtype;
begin
  update public.game_sessions s
  set status = 'finished', finished_at = now(), deadline_at = null,
      state_version = s.state_version + 1,
      state = s.state || jsonb_build_object('winner', p_winner, 'reason', p_reason)
  where s.id = p_session and s.status = 'active'
  returning * into v_session;
  if not found then return; end if;

  -- Players who deleted their account mid-match are skipped.
  insert into public.game_results (session_id, room_id, user_id, placement, game_score, duration_ms)
  select v_session.id, v_session.room_id, p.id,
         case when p_winner is null or p.id = p_winner then 1 else 2 end,
         case when p.id = p_winner then 1 else 0 end,
         (extract(epoch from now() - v_session.started_at) * 1000)::integer
  from public.profiles p
  where p.id = any(p_players)
  on conflict (session_id, user_id) do nothing;

  -- Same values as src/lib/domain/scoring.ts.
  insert into public.point_ledger (user_id, room_id, result_id, points, reason, idempotency_key)
  select r.user_id, r.room_id, r.id, a.points, a.reason, 'match:' || r.session_id || ':' || r.user_id
  from public.game_results r
  cross join lateral (
    select case when p_winner is null then 25 when r.user_id = p_winner then 50 else 30 end as points,
           case when p_winner is null then 'match_draw' when r.user_id = p_winner then 'match_win' else 'match_finish' end as reason
  ) a
  where r.session_id = v_session.id and r.user_id is distinct from p_forfeit
  on conflict (idempotency_key) do nothing;

  update public.room_members m set is_ready = false where m.room_id = v_session.room_id;
  update public.rooms r set status = 'lobby', expires_at = now() + interval '15 minutes'
  where r.id = v_session.room_id and r.status = 'active';
  perform private.bump_room(v_session.room_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Tic-Tac-Toe
-- ---------------------------------------------------------------------------

create or replace function private.tic_tac_toe_start(p_room uuid)
returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  v_players uuid[];
  v_last_x uuid;
begin
  -- The host plays X first. After that, X goes to whoever wasn't X last time.
  select array_agg(m.user_id order by (m.role = 'host') desc, m.joined_at, m.user_id)
  into v_players
  from public.room_members m where m.room_id = p_room and m.left_at is null;

  select (s.state ->> 'x')::uuid into v_last_x
  from public.game_sessions s
  where s.room_id = p_room and s.game_key = 'tic_tac_toe' and s.status = 'finished'
  order by s.created_at desc limit 1;

  if v_players[1] = v_last_x then v_players := array[v_players[2], v_players[1]]; end if;

  return jsonb_build_object(
    'x', v_players[1], 'o', v_players[2], 'turn', v_players[1],
    'board', '[null,null,null,null,null,null,null,null,null]'::jsonb,
    'last', null, 'line', null, 'winner', null, 'reason', null
  );
end;
$$;

create or replace function private.tic_tac_toe_move(p_session public.game_sessions, p_user uuid, p_move jsonb)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_state jsonb := p_session.state;
  v_mark text;
  v_cell integer;
  v_line integer[];
  v_players uuid[] := array[(v_state ->> 'x')::uuid, (v_state ->> 'o')::uuid];
begin
  if not (p_user = any(v_players)) then raise exception 'You''re not playing in this match.'; end if;
  if coalesce(p_move ->> 'cell', '') !~ '^[0-8]$' then raise exception 'That move isn''t allowed.'; end if;

  v_cell := (p_move ->> 'cell')::integer;
  v_mark := case when p_user = v_players[1] then 'X' else 'O' end;

  -- The same move sent twice, for example after a lost reply, is not an error.
  if v_state -> 'board' ->> v_cell = v_mark and (v_state ->> 'last')::integer = v_cell then return; end if;
  if (v_state ->> 'turn')::uuid <> p_user then raise exception 'It''s not your turn yet.'; end if;
  if v_state -> 'board' ->> v_cell is not null then raise exception 'That square is taken.'; end if;

  v_state := jsonb_set(v_state, array['board', v_cell::text], to_jsonb(v_mark))
    || jsonb_build_object('last', v_cell, 'turn', case when p_user = v_players[1] then v_players[2] else v_players[1] end);

  select array[l.a, l.b, l.c] into v_line
  from (values (0,1,2),(3,4,5),(6,7,8),(0,3,6),(1,4,7),(2,5,8),(0,4,8),(2,4,6)) as l(a, b, c)
  where v_state -> 'board' ->> l.a = v_mark
    and v_state -> 'board' ->> l.b = v_mark
    and v_state -> 'board' ->> l.c = v_mark
  limit 1;
  if v_line is not null then v_state := v_state || jsonb_build_object('line', to_jsonb(v_line)); end if;

  update public.game_sessions s
  set state = v_state, state_version = s.state_version + 1, deadline_at = now() + private.turn_length()
  where s.id = p_session.id;

  if v_line is not null then
    perform private.finish_match(p_session.id, v_players, p_user, null, 'win');
  elsif not exists (select 1 from jsonb_array_elements(v_state -> 'board') c where c = 'null'::jsonb) then
    perform private.finish_match(p_session.id, v_players, null, null, 'draw');
  else
    perform private.bump_room(p_session.room_id);
  end if;
end;
$$;

-- One player gives up the match, by leaving or running out of time.
create or replace function private.forfeit_match(p_session public.game_sessions, p_user uuid, p_reason text)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_players uuid[] := array[(p_session.state ->> 'x')::uuid, (p_session.state ->> 'o')::uuid];
begin
  if p_session.id is null or not (p_user = any(v_players)) then return; end if;
  perform private.finish_match(
    p_session.id, v_players,
    case when p_user = v_players[1] then v_players[2] else v_players[1] end,
    p_user, p_reason
  );
end;
$$;

-- Ends the match if the player whose turn it is ran out of time. The extra two
-- seconds allow for a move that was sent in time over a slow connection.
create or replace function private.check_clock(p_room uuid)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_session public.game_sessions := private.current_match(p_room);
begin
  if v_session.id is not null and v_session.deadline_at < now() - interval '2 seconds' then
    perform private.forfeit_match(v_session, (v_session.state ->> 'turn')::uuid, 'timeout');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Room functions, updated to include the match.
-- ---------------------------------------------------------------------------

create or replace function private.remove_member(p_room uuid, p_user uuid)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_room public.rooms%rowtype;
begin
  -- Leaving during a match gives the win to the other player.
  if exists (select 1 from public.room_members m where m.room_id = p_room and m.user_id = p_user and m.left_at is null) then
    perform private.forfeit_match(private.current_match(p_room), p_user, 'left');
  end if;

  select * into v_room from public.rooms r where r.id = p_room;

  update public.room_members m
  set left_at = now(), is_ready = false, reconnect_until = null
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
    'serverNow', clock_timestamp(),
    'match', (
      -- Nothing in a Tic-Tac-Toe state is secret. Games with hidden choices or
      -- answers must filter the state here before it is sent.
      select jsonb_build_object('id', s.id, 'status', s.status, 'deadlineAt', s.deadline_at, 'state', s.state)
      from public.game_sessions s
      where s.room_id = r.id and s.status in ('active', 'finished')
      order by s.created_at desc limit 1
    ),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'userId', m.user_id,
        'username', p.username,
        'displayName', p.display_name,
        'countryCode', p.country_code,
        'isHost', m.user_id = r.host_user_id,
        'isReady', m.is_ready,
        'isAway', m.last_seen_at < now() - interval '45 seconds',
        'wins', (select coalesce(sum(g.game_score), 0) from public.game_results g where g.room_id = r.id and g.user_id = m.user_id)
      ) order by m.joined_at, m.user_id)
      from public.room_members m
      join public.profiles p on p.id = m.user_id
      where m.room_id = r.id and m.left_at is null
    ), '[]'::jsonb)
  )
  from public.rooms r
  where r.id = p_room;
$$;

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
  perform private.check_clock(v_room);
  perform private.tidy_room(v_room);
  return v_room;
end;
$$;

create or replace function public.join_room(p_code text)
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

  select * into v_room from public.rooms r where r.code = upper(trim(p_code))::bpchar for update;
  if v_room.id is null then
    delete from private.room_join_failures f where f.user_id = v_user and f.attempted_at < now() - interval '1 hour';
    insert into private.room_join_failures (user_id) values (v_user);
    return jsonb_build_object('error', 'not_found');
  end if;

  perform private.check_clock(v_room.id);
  perform private.tidy_room(v_room.id);
  select * into v_room from public.rooms r where r.id = v_room.id;
  select * into v_member from public.room_members m where m.room_id = v_room.id and m.user_id = v_user;

  if v_member.user_id is not null and v_member.left_at is null and v_room.status in ('lobby', 'active') then
    update public.room_members m set last_seen_at = now() where m.room_id = v_room.id and m.user_id = v_user;
    return private.room_snapshot(v_room.id, v_user);
  end if;

  if v_room.status not in ('lobby', 'active') then
    raise exception 'This room has closed. Ask your friend for a new code.';
  end if;
  if exists (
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
  if v_room.status = 'active' then
    raise exception 'This game has already started.';
  end if;

  perform private.leave_other_rooms(v_user, v_room.id);

  insert into public.room_members as m (room_id, user_id, role)
  values (v_room.id, v_user, 'player')
  on conflict (room_id, user_id) do update
  set left_at = null, reconnect_until = null, is_ready = false, role = 'player',
      last_seen_at = now(), joined_at = now();

  perform private.bump_room(v_room.id);
  return private.room_snapshot(v_room.id, v_user);
end;
$$;

create or replace function public.start_room(p_code text)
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

  if v_room.selected_game <> 'tic_tac_toe' then
    raise exception 'That game can''t be played with friends yet.';
  end if;

  insert into public.game_sessions (room_id, game_key, mode, status, state, started_at, deadline_at)
  select v_room_id, v_room.selected_game, g.mode, 'active',
         private.tic_tac_toe_start(v_room_id), now(), now() + private.turn_length()
  from private.game_rules(v_room.selected_game) g;

  update public.rooms r set status = 'active', started_at = now() where r.id = v_room_id;
  perform private.bump_room(v_room_id);
  return private.room_snapshot(v_room_id, v_user);
end;
$$;

-- Sends a move, for example play_move('AJ7K2P', '<match id>', '{"cell": 4}').
-- The match id stops a late move from landing in the next match.
create or replace function public.play_move(p_code text, p_match uuid, p_move jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_room uuid := private.open_room(p_code, v_user);
  v_session public.game_sessions;
begin
  if v_room is null then raise exception 'You''re no longer in this room.'; end if;
  v_session := private.current_match(v_room);
  -- A match that just ended isn't an error. The player gets the final result.
  if v_session.id is not null and v_session.id = p_match then
    perform private.tic_tac_toe_move(v_session, v_user, p_move);
  end if;
  return private.room_snapshot(v_room, v_user);
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.play_move(text, uuid, jsonb) from public, anon;
grant execute on function public.play_move(text, uuid, jsonb) to authenticated;
