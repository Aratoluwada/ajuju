-- Tournaments: one link for a whole group chat.
--
--   live      Everyone plays one game together when the host starts it.
--   anytime   Everyone plays the same questions alone, once, before it ends.
--   knockout  Players meet in pairs and the loser goes out.
--
-- Games are played in ordinary rooms that carry the tournament's id in their
-- settings, so every rule about answers, clocks and points is shared.
--
-- Locks are always taken in the order room, then tournament. Code that already
-- holds a tournament only touches rooms it has just made. There is no background
-- job: private.open_tournament runs whenever someone looks at a tournament.

create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  code char(6) not null unique check (code ~ '^[A-Z0-9]{6}$'),
  host_id uuid references public.profiles(id) on delete set null,
  title text not null check (char_length(title) between 1 and 40),
  game_key text not null,
  format text not null check (format in ('live', 'anytime', 'knockout')),
  -- Level, topic, race and quiz, exactly as a room stores them.
  settings jsonb not null default '{}'::jsonb,
  -- A copy of the host's own quiz.
  questions jsonb,
  -- The questions everyone gets when they play at any time.
  content jsonb,
  hours integer not null check (hours in (1, 24, 72, 168)),
  status text not null default 'lobby' check (status in ('lobby', 'active', 'finished', 'cancelled')),
  round integer not null default 0,
  rounds integer not null default 0,
  round_ends_at timestamptz,
  room_id uuid references public.rooms(id) on delete set null,
  version bigint not null default 0,
  created_at timestamptz not null default now(),
  -- In the lobby, the last moment to start. After that, when it's over.
  ends_at timestamptz not null,
  finished_at timestamptz
);
create index tournaments_host_idx on public.tournaments (host_id, created_at desc);

create table private.tournament_players (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  ready boolean not null default false,
  state text not null default 'joined' check (state in ('joined', 'playing', 'done', 'out', 'missed')),
  room_id uuid references public.rooms(id) on delete set null,
  score integer,
  tiebreak numeric,
  place integer,
  primary key (tournament_id, user_id)
);
create index tournament_players_user_idx on private.tournament_players (user_id, joined_at desc);

create table private.tournament_matches (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  round integer not null,
  slot integer not null,
  -- Null when the place is empty, which gives the other player a free pass.
  player_a uuid references public.profiles(id) on delete set null,
  player_b uuid references public.profiles(id) on delete set null,
  -- Whether each has been ready at least once this round.
  a_showed boolean not null default false,
  b_showed boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'playing', 'done')),
  winner uuid references public.profiles(id) on delete set null,
  -- How it was decided: played, coin, walkover or bye.
  decided text,
  draws integer not null default 0,
  room_id uuid references public.rooms(id) on delete set null,
  primary key (tournament_id, round, slot)
);

create index rooms_tournament_idx on public.rooms ((settings ->> 'tournament')) where settings ? 'tournament';

-- A tournament played live is one big room.
alter table public.rooms drop constraint rooms_max_players;
alter table public.rooms add constraint rooms_max_players check (max_players between 2 and 50);

-- Realtime only says "something changed". Everything else, and above all the
-- questions, comes from get_tournament.
alter table public.tournaments enable row level security;
revoke all on table public.tournaments from public, anon, authenticated;
grant select (id, status, version) on table public.tournaments to authenticated;
create policy "tournaments_select" on public.tournaments for select to authenticated using (true);
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.tournaments;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Changes to rooms
-- ---------------------------------------------------------------------------

-- With a lot of players, telling everyone about every tap would mean thousands
-- of requests. They hear about new questions and results instead.
create or replace function private.save_match(p_session public.game_sessions, p_state jsonb, p_seconds numeric default null, p_notify boolean default true)
returns void
language plpgsql set search_path = ''
as $$
begin
  update public.game_sessions s
  set state = p_state,
      state_version = s.state_version + 1,
      deadline_at = case when p_seconds is null then s.deadline_at else now() + make_interval(secs => p_seconds::double precision) end
  where s.id = p_session.id;
  if p_notify and (
    coalesce(jsonb_array_length(p_state -> 'players'), 0) <= 8
    or p_state -> 'phase' is distinct from p_session.state -> 'phase'
    or p_state -> 'round' is distinct from p_session.state -> 'round'
  ) then
    perform private.bump_room(p_session.room_id);
  end if;
end;
$$;

-- What happens to the room after a match.
create or replace function private.reopen_room(p_room uuid)
returns void
language plpgsql set search_path = ''
as $$
begin
  if exists (select 1 from public.rooms r where r.id = p_room and r.settings ? 'tournament') then
    update public.rooms r set status = 'finished', finished_at = now() where r.id = p_room and r.status = 'active';
    perform private.bump_room(p_room);
    perform private.tournament_game_over(p_room);
    return;
  end if;
  update public.room_members m set is_ready = false where m.room_id = p_room;
  update public.rooms r set status = 'lobby', expires_at = now() + interval '15 minutes'
  where r.id = p_room and r.status = 'active';
  perform private.bump_room(p_room);
end;
$$;

-- The rest are as before, apart from what they do for a tournament's rooms.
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

  perform private.award_points(v_session.id);

  perform private.reopen_room(v_session.room_id);
end;
$$;

create or replace function private.pack_questions_for(p_room uuid, p_pack uuid)
returns jsonb
language sql volatile set search_path = ''
as $$
  with source as (
    select k.title, k.questions from public.question_packs k
    where k.id = p_pack and not exists (select 1 from public.rooms r where r.id = p_room and r.settings ? 'tournament')
    union all
    -- A tournament keeps its own copy, so changing or deleting the quiz can't break it.
    select t.title, t.questions from public.tournaments t
    join public.rooms r on r.id = p_room and r.settings ->> 'tournament' = t.id::text
  ), used as (
    select distinct q ->> 'prompt' as prompt
    from public.game_sessions s, jsonb_array_elements(s.state -> 'questions') q
    where s.room_id = p_room and s.game_key = 'custom_quiz'
  ), chosen as (
    select t.q, k.title, random() as sort
    from source k, jsonb_array_elements(k.questions) as t(q)
    order by (t.q ->> 'prompt' in (select u.prompt from used u)), random()
    limit 10
  ), built as (
    select c.*, (
      select array_agg(o.label order by random())
      from (select c.q ->> 'correct' as label union all select jsonb_array_elements_text(c.q -> 'wrong')) o
    ) as options
    from chosen c
  )
  select jsonb_agg(jsonb_build_object(
    'category', b.title, 'prompt', b.q ->> 'prompt', 'image', null, 'fact', b.q ->> 'fact',
    'options', to_jsonb(b.options), 'answer', array_position(b.options, b.q ->> 'correct') - 1
  ) order by b.sort)
  from built b;
$$;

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
      and not (r.settings ? 'solo' or r.settings ? 'tournament')
    order by r.id
    for update of r
  loop
    perform private.remove_member(v_room, p_user);
  end loop;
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

  select * into v_room from public.rooms r where r.code = upper(trim(p_code))::bpchar and not (r.settings ? 'solo' or r.settings ? 'tournament') for update;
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

create or replace function private.room_snapshot(p_room uuid, p_user uuid)
returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'code', r.code,
    'id', r.id,
    'status', r.status,
    'game', r.selected_game,
    'option', private.room_option(r.id),
    'level', private.room_level(r.id),
    'race', private.room_race(r.id),
    'pack', (select k.title from public.question_packs k where k.id = (r.settings ->> 'pack')::uuid),
    'maxPlayers', r.max_players,
    'version', r.version,
    'me', p_user,
    'serverNow', clock_timestamp(),
    'match', (
      select jsonb_build_object(
        'id', s.id, 'game', s.game_key, 'status', s.status, 'deadlineAt', s.deadline_at,
        'seconds', round(extract(epoch from s.finished_at - s.started_at)),
        'version', s.state_version, 'state', private.match_view(s, p_user),
        -- Includes people who have left the room since.
        'names', (
          select coalesce(jsonb_object_agg(p.id, case when r.settings ? 'tournament' then private.shown_name(p.id, p.display_name) else p.display_name end), '{}'::jsonb) from public.profiles p
          where s.state -> 'players' ? p.id::text or p.id::text in (s.state ->> 'x', s.state ->> 'o')
        ),
        'avatars', (
          select coalesce(jsonb_object_agg(p.id, p.avatar), '{}'::jsonb) from public.profiles p
          where s.state -> 'players' ? p.id::text or p.id::text in (s.state ->> 'x', s.state ->> 'o')
        )
      )
      from public.game_sessions s
      where s.room_id = r.id and s.status in ('active', 'finished')
        -- Only for people who were in it.
        and (s.state -> 'players' ? p_user::text or p_user::text in (s.state ->> 'x', s.state ->> 'o'))
      order by s.created_at desc limit 1
    ),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'userId', m.user_id,
        'username', p.username,
        'displayName', p.display_name,
        'countryCode', p.country_code,
        'avatar', p.avatar,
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

-- ---------------------------------------------------------------------------
-- Running a tournament
-- ---------------------------------------------------------------------------

create function private.bump_tournament(p_id uuid)
returns void
language sql set search_path = ''
as $$ update public.tournaments t set version = t.version + 1 where t.id = p_id; $$;

-- How many can join. A live game has everyone in one room.
create function private.tournament_size(p_format text)
returns integer
language sql immutable set search_path = ''
as $$ select case p_format when 'live' then 50 when 'knockout' then 64 else 200 end; $$;

create function private.has_format(p_game text, p_format text)
returns boolean
language sql immutable set search_path = ''
as $$
  select case p_format
    when 'knockout' then true
    when 'live' then p_game <> 'tic_tac_toe'
    when 'anytime' then private.is_quiz(p_game) or p_game in ('memory_match', 'word_guess')
    else false
  end;
$$;

-- The same questions in another order, so nobody can pass on "1 is B, 2 is D".
create function private.shuffle_questions(p_questions jsonb)
returns jsonb
language sql volatile set search_path = ''
as $$
  select jsonb_agg(q.item || jsonb_build_object(
    'options', to_jsonb(q.options),
    'answer', array_position(q.options, q.item -> 'options' ->> (q.item ->> 'answer')::integer) - 1
  ) order by random())
  from (
    select x.item, (select array_agg(o.label order by random()) from jsonb_array_elements_text(x.item -> 'options') o(label)) as options
    from jsonb_array_elements(p_questions) x(item)
  ) q;
$$;

-- Opens a room and starts its game at once. Caller must hold the tournament.
create function private.start_tournament_game(p_id uuid, p_players uuid[], p_alone boolean)
returns uuid
language plpgsql set search_path = ''
as $$
declare
  v_tournament public.tournaments%rowtype;
  v_room uuid;
  v_state jsonb;
  v_seconds integer;
begin
  select * into v_tournament from public.tournaments t where t.id = p_id;
  v_room := private.new_room(p_players[1], v_tournament.game_key,
    v_tournament.settings || jsonb_build_object('tournament', p_id)
    -- Only so that new_match uses the rules for playing alone.
    || case when p_alone then '{"solo": true}'::jsonb else '{}'::jsonb end);
  update public.rooms r
  set max_players = greatest(2, cardinality(p_players)), host_user_id = null, expires_at = now() + interval '30 days'
  where r.id = v_room;
  delete from public.room_members m where m.room_id = v_room;
  -- A moment apart, so the first in the list goes first in Tic-Tac-Toe.
  insert into public.room_members (room_id, user_id, role, joined_at)
  select v_room, p.id, 'player', now() + make_interval(secs => p.n * 0.001) from unnest(p_players) with ordinality as p(id, n);

  select n.state, n.seconds into v_state, v_seconds from private.new_match(v_room, v_tournament.game_key) n;
  if p_alone and private.is_quiz(v_tournament.game_key) then
    if v_tournament.content is null then
      update public.tournaments t set content = v_state -> 'questions' where t.id = p_id;
    else
      v_state := v_state || jsonb_build_object('questions', private.shuffle_questions(v_tournament.content));
    end if;
  end if;
  -- A big group needs a little longer for every screen to change.
  if cardinality(p_players) > 2 then v_seconds := v_seconds + 3; end if;

  update public.rooms r set settings = r.settings - 'solo', status = 'active', started_at = now() where r.id = v_room;
  insert into public.game_sessions (room_id, game_key, mode, status, state, started_at, deadline_at)
  select v_room, v_tournament.game_key, g.mode, 'active', v_state, now(), now() + make_interval(secs => v_seconds)
  from private.game_rules(v_tournament.game_key) g;

  update private.tournament_players p set state = 'playing', room_id = v_room, ready = false
  where p.tournament_id = p_id and p.user_id = any(p_players);
  return v_room;
end;
$$;

-- Caller must hold the tournament.
create function private.finish_tournament(p_id uuid)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_tournament public.tournaments%rowtype;
begin
  select * into v_tournament from public.tournaments t where t.id = p_id;
  if v_tournament.status <> 'active' then return; end if;

  if v_tournament.format = 'anytime' then
    -- Anyone still playing keeps the score they have now.
    update private.tournament_players p
    set score = coalesce((s.state -> 'scores' ->> p.user_id::text)::integer, 0),
        tiebreak = coalesce((s.state -> 'tiebreak' ->> p.user_id::text)::numeric, 0), state = 'done'
    from public.game_sessions s
    where p.tournament_id = p_id and p.state = 'playing' and s.room_id = p.room_id;
    update private.tournament_players p set place = r.place
    from (
      select x.user_id, rank() over (order by x.score desc, x.tiebreak) as place
      from private.tournament_players x where x.tournament_id = p_id and x.state = 'done'
    ) r
    where p.tournament_id = p_id and p.user_id = r.user_id;
  end if;
  update public.tournaments t set status = 'finished', finished_at = now(), round_ends_at = null where t.id = p_id;
  perform private.bump_tournament(p_id);
end;
$$;

-- Records who goes through and who goes out. Caller must hold the tournament.
create function private.decide_match(p_id uuid, p_round integer, p_slot integer, p_winner uuid, p_how text)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_match private.tournament_matches%rowtype;
begin
  update private.tournament_matches m set status = 'done', winner = p_winner, decided = p_how
  where m.tournament_id = p_id and m.round = p_round and m.slot = p_slot
  returning * into v_match;
  update private.tournament_players p
  set ready = false,
      state = case when p.user_id = p_winner then 'joined' else 'out' end,
      score = coalesce(p.score, 0) + case when p.user_id = p_winner and p_how in ('played', 'coin') then 1 else 0 end,
      -- Everyone who goes out in the same round shares a place.
      place = case when p.user_id = p_winner then null else (2 ^ (select t.rounds - p_round from public.tournaments t where t.id = p_id))::integer + 1 end
  where p.tournament_id = p_id and p.user_id in (v_match.player_a, v_match.player_b);
  perform private.bump_tournament(p_id);
end;
$$;

-- Moves a knockout on once a round is complete. Caller must hold the tournament.
create function private.advance_knockout(p_id uuid)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_tournament public.tournaments%rowtype;
  v_bye record;
begin
  loop
    select * into v_tournament from public.tournaments t where t.id = p_id;
    if v_tournament.status <> 'active' then return; end if;

    for v_bye in
      select m.slot, coalesce(m.player_a, m.player_b) as winner from private.tournament_matches m
      where m.tournament_id = p_id and m.round = v_tournament.round and m.status = 'pending' and (m.player_a is null or m.player_b is null)
    loop
      perform private.decide_match(p_id, v_tournament.round, v_bye.slot, v_bye.winner, 'bye');
    end loop;

    if exists (select 1 from private.tournament_matches m where m.tournament_id = p_id and m.round = v_tournament.round and m.status <> 'done') then return; end if;

    if v_tournament.round = v_tournament.rounds then
      update private.tournament_players p set place = 1, state = 'done'
      from private.tournament_matches m
      where p.tournament_id = p_id and m.tournament_id = p_id and m.round = v_tournament.round and p.user_id = m.winner;
      perform private.finish_tournament(p_id);
      return;
    end if;

    insert into private.tournament_matches (tournament_id, round, slot, player_a, player_b)
    select p_id, v_tournament.round + 1, a.slot / 2 + 1, a.winner, b.winner
    from private.tournament_matches a
    join private.tournament_matches b on b.tournament_id = p_id and b.round = a.round and b.slot = a.slot + 1
    where a.tournament_id = p_id and a.round = v_tournament.round and a.slot % 2 = 1;
    -- The time that's left is shared between the rounds that are left.
    update public.tournaments t
    set round = t.round + 1,
        round_ends_at = now() + greatest(interval '5 minutes', (t.ends_at - now()) / (t.rounds - t.round))
    where t.id = p_id;
    perform private.bump_tournament(p_id);
  end loop;
end;
$$;

-- Called when a tournament's game ends. The caller holds the room.
create function private.tournament_game_over(p_room uuid)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_tournament public.tournaments%rowtype;
  v_session public.game_sessions%rowtype;
  v_match private.tournament_matches%rowtype;
  v_winner uuid;
begin
  select t.* into v_tournament from public.tournaments t
  where t.id = (select (r.settings ->> 'tournament')::uuid from public.rooms r where r.id = p_room) for update;
  if v_tournament.id is null or v_tournament.status <> 'active' then return; end if;
  select * into v_session from public.game_sessions s where s.room_id = p_room and s.status = 'finished' order by s.created_at desc limit 1;

  if v_tournament.format = 'knockout' then
    select * into v_match from private.tournament_matches m where m.tournament_id = v_tournament.id and m.room_id = p_room and m.status = 'playing';
    if v_match.tournament_id is null then return; end if;
    if v_session.game_key = 'tic_tac_toe' then
      v_winner := (v_session.state ->> 'winner')::uuid;
    elsif not (v_session.state ->> 'tied')::boolean then
      select (st ->> 'userId')::uuid into v_winner from jsonb_array_elements(v_session.state -> 'standings') st where (st ->> 'place')::integer = 1 limit 1;
    end if;

    if v_winner is not null then
      perform private.decide_match(v_tournament.id, v_match.round, v_match.slot, v_winner, 'played');
      perform private.advance_knockout(v_tournament.id);
    elsif v_match.draws >= 2 then
      -- Three draws in a row are settled by a coin.
      perform private.decide_match(v_tournament.id, v_match.round, v_match.slot,
        case when random() < 0.5 then v_match.player_a else v_match.player_b end, 'coin');
      perform private.advance_knockout(v_tournament.id);
    else
      update private.tournament_matches m set status = 'pending', draws = m.draws + 1, room_id = null
      where m.tournament_id = v_tournament.id and m.round = v_match.round and m.slot = v_match.slot;
      update private.tournament_players p set state = 'joined', ready = false
      where p.tournament_id = v_tournament.id and p.user_id in (v_match.player_a, v_match.player_b);
      -- There must be time for another game.
      update public.tournaments t set round_ends_at = greatest(t.round_ends_at, now() + interval '3 minutes') where t.id = v_tournament.id;
      perform private.bump_tournament(v_tournament.id);
    end if;
    return;
  end if;

  update private.tournament_players p
  set state = 'done', score = (st ->> 'score')::integer, place = case when v_tournament.format = 'live' then (st ->> 'place')::integer end,
      tiebreak = coalesce((v_session.state -> 'tiebreak' ->> p.user_id::text)::numeric, 0)
  from jsonb_array_elements(v_session.state -> 'standings') st
  where p.tournament_id = v_tournament.id and p.room_id = p_room and p.user_id = (st ->> 'userId')::uuid;
  if v_tournament.format = 'live' then perform private.finish_tournament(v_tournament.id);
  else perform private.bump_tournament(v_tournament.id);
  end if;
end;
$$;

-- Finds a tournament, brings it up to date and leaves it locked.
create function private.open_tournament(p_code text, p_user uuid)
returns public.tournaments
language plpgsql set search_path = ''
as $$
declare
  v_id uuid := (select t.id from public.tournaments t where t.code = upper(trim(p_code))::bpchar);
  v_tournament public.tournaments%rowtype;
  v_row record;
  v_winner uuid;
begin
  if v_id is null then return null; end if;

  -- Games nobody is watching still run out of time. This comes before the lock.
  for v_row in
    select r.id from public.rooms r
    where r.settings ->> 'tournament' = v_id::text and r.settings ? 'tournament' and r.status = 'active'
      and exists (select 1 from public.tournaments t where t.id = v_id and t.format <> 'anytime')
      and exists (select 1 from public.game_sessions s where s.room_id = r.id and s.status = 'active' and s.deadline_at < now() - interval '3 seconds')
    order by r.id for update of r skip locked
  loop
    perform private.check_clock(v_row.id);
  end loop;

  select * into v_tournament from public.tournaments t where t.id = v_id for update;
  update private.tournament_players p set last_seen_at = now() where p.tournament_id = v_id and p.user_id = p_user;

  if v_tournament.status = 'lobby' and (v_tournament.ends_at <= now() or v_tournament.host_id is null) then
    update public.tournaments t set status = 'cancelled', finished_at = now() where t.id = v_id;
    perform private.bump_tournament(v_id);
  elsif v_tournament.status = 'active' and v_tournament.format = 'anytime' and v_tournament.ends_at <= now() then
    perform private.finish_tournament(v_id);
  elsif v_tournament.status = 'active' and v_tournament.format = 'live'
    and not exists (select 1 from public.rooms r where r.id = v_tournament.room_id and r.status = 'active') then
    -- The room is gone, for example because everyone deleted their account.
    perform private.finish_tournament(v_id);
  elsif v_tournament.status = 'active' and v_tournament.format = 'knockout' then
    -- Someone who walked away isn't ready any more.
    update private.tournament_players p set ready = false
    where p.tournament_id = v_id and p.ready and p.last_seen_at < now() - interval '45 seconds';
    if found then perform private.bump_tournament(v_id); end if;

    for v_row in
      select m.*, coalesce(a.ready, false) as a_ready, coalesce(b.ready, false) as b_ready
      from private.tournament_matches m
      left join private.tournament_players a on a.tournament_id = v_id and a.user_id = m.player_a
      left join private.tournament_players b on b.tournament_id = v_id and b.user_id = m.player_b
      where m.tournament_id = v_id and m.round = v_tournament.round and m.status = 'pending'
        and m.player_a is not null and m.player_b is not null
    loop
      if v_row.a_ready and v_row.b_ready then
        update private.tournament_matches m
        set status = 'playing', room_id = private.start_tournament_game(v_id,
          case when random() < 0.5 then array[v_row.player_a, v_row.player_b] else array[v_row.player_b, v_row.player_a] end, false)
        where m.tournament_id = v_id and m.round = v_row.round and m.slot = v_row.slot;
        perform private.bump_tournament(v_id);
      elsif v_tournament.round_ends_at <= now() then
        -- Whoever turned up goes through. If neither did, neither does.
        v_winner := case
          when v_row.a_showed and v_row.b_showed then case when random() < 0.5 then v_row.player_a else v_row.player_b end
          when v_row.a_showed then v_row.player_a when v_row.b_showed then v_row.player_b end;
        perform private.decide_match(v_id, v_row.round, v_row.slot, v_winner, case when v_row.a_showed and v_row.b_showed then 'coin' else 'walkover' end);
      end if;
    end loop;
    perform private.advance_knockout(v_id);
  end if;

  select * into v_tournament from public.tournaments t where t.id = v_id;
  return v_tournament;
end;
$$;

-- What a player is allowed to see. Never includes questions.
create function private.tournament_snapshot(p_id uuid, p_user uuid)
returns jsonb
language sql stable set search_path = ''
as $$
  with live as (
    -- Scores while a live game is on.
    select s.state from public.tournaments t join public.game_sessions s on s.room_id = t.room_id
    where t.id = p_id and t.status = 'active' order by s.created_at desc limit 1
  ), people as (
    select p.*, private.shown_name(p.user_id, f.display_name) as name, f.avatar,
      coalesce(p.score, (select (l.state -> 'scores' ->> p.user_id::text)::integer from live l)) as points,
      coalesce(p.tiebreak, (select (l.state -> 'tiebreak' ->> p.user_id::text)::numeric from live l)) as tie
    from private.tournament_players p join public.profiles f on f.id = p.user_id
    where p.tournament_id = p_id
  ), ranked as (
    -- Until it's over, places come from the scores so far.
    select p.*, case when p.place is not null then p.place
      when t.format <> 'knockout' and p.points is not null and (t.format = 'live' or p.state = 'done')
      then rank() over (partition by (p.points is not null and (t.format = 'live' or p.state = 'done')) order by p.points desc nulls last, p.tie) end as spot
    from people p join public.tournaments t on t.id = p_id
  )
  select jsonb_build_object(
    'id', t.id, 'code', t.code, 'title', t.title, 'game', t.game_key, 'format', t.format, 'status', t.status,
    'custom', t.questions is not null,
    'option', t.settings -> 'option', 'level', t.settings -> 'level', 'race', coalesce(t.settings -> 'race', '0'::jsonb),
    'hours', t.hours, 'endsAt', t.ends_at, 'round', t.round, 'rounds', t.rounds, 'roundEndsAt', t.round_ends_at,
    'version', t.version, 'serverNow', clock_timestamp(), 'me', p_user, 'isHost', t.host_id is not distinct from p_user,
    'host', (select private.shown_name(h.id, h.display_name) from public.profiles h where h.id = t.host_id),
    'maxPlayers', private.tournament_size(t.format),
    'joined', exists (select 1 from ranked p where p.user_id = p_user),
    'state', (select p.state from ranked p where p.user_id = p_user),
    -- The game to open, unless they've left it.
    'room', (
      select r.code from ranked p join public.rooms r on r.id = p.room_id
      where p.user_id = p_user and p.state = 'playing' and r.status = 'active'
        and exists (select 1 from public.room_members m where m.room_id = r.id and m.user_id = p_user and m.left_at is null)
    ),
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.user_id, 'name', p.name, 'avatar', p.avatar, 'state', p.state, 'ready', p.ready,
        'here', p.last_seen_at > now() - interval '60 seconds', 'score', p.points, 'place', p.spot
      ) order by p.spot nulls last, p.joined_at, p.user_id) from ranked p
    ), '[]'::jsonb),
    'matches', case when t.format = 'knockout' then coalesce((
      select jsonb_agg(jsonb_build_object(
        'round', m.round, 'slot', m.slot, 'a', m.player_a, 'b', m.player_b, 'status', m.status, 'winner', m.winner, 'decided', m.decided, 'draws', m.draws
      ) order by m.round, m.slot) from private.tournament_matches m where m.tournament_id = p_id
    ), '[]'::jsonb) end
  )
  from public.tournaments t where t.id = p_id;
$$;

-- ---------------------------------------------------------------------------
-- Functions players can call
-- ---------------------------------------------------------------------------

create function public.create_tournament(
  p_title text, p_game text, p_format text, p_hours integer,
  p_option text default null, p_level integer default null, p_race integer default 0, p_pack uuid default null
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_title text := trim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g'));
  v_settings jsonb;
  v_questions jsonb;
  v_id uuid;
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if v_title = '' then raise exception 'Give your tournament a name.'; end if;
  if char_length(v_title) > 40 then raise exception 'Keep the name under 40 letters.'; end if;
  if private.public_name(v_title) <> v_title then raise exception 'Please pick another name. This one can''t be shared.'; end if;
  if not exists (select 1 from private.game_rules(p_game)) or not coalesce(private.has_format(p_game, p_format), false) then
    raise exception 'That game can''t be played this way.';
  end if;
  if coalesce(p_hours, 0) not in (1, 24, 72, 168) then raise exception 'Pick how long it should last.'; end if;
  if p_option is not null and not coalesce(p_option = any(private.game_options(p_game)), false) then raise exception 'That choice isn''t available.'; end if;
  if p_level is not null and (p_level not between 1 and 5 or not private.has_levels(p_game)) then raise exception 'That level isn''t available.'; end if;
  if coalesce(p_race, 0) not in (0, 30, 60) or (p_race > 0 and not private.is_quiz(p_game)) then raise exception 'That choice isn''t available.'; end if;
  if (p_game = 'custom_quiz') <> (p_pack is not null) then raise exception 'Pick one of your quizzes.'; end if;
  if p_pack is not null then
    select k.questions into v_questions from public.question_packs k where k.id = p_pack and k.owner_id = v_user;
    if v_questions is null then raise exception 'We can''t find those questions.'; end if;
  end if;

  -- One player's requests queue here, so the limit can't be raced.
  perform 1 from public.profiles p where p.id = v_user for update;
  if (select count(*) from public.tournaments t where t.host_id = v_user and t.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'You''ve made a lot of tournaments. Please wait a while.';
  end if;

  v_settings := jsonb_strip_nulls(jsonb_build_object('option', p_option, 'level', p_level, 'race', nullif(p_race, 0), 'pack', p_pack));
  for i in 1..10 loop
    select string_agg(substr(v_alphabet, (get_byte(b.bytes, n) % 32) + 1, 1), '' order by n) into v_code
    from (select extensions.gen_random_bytes(6) as bytes) b, generate_series(0, 5) as n;
    -- Rooms and tournaments share one box for codes.
    continue when exists (select 1 from public.rooms r where r.code = v_code::bpchar);
    insert into public.tournaments (code, host_id, title, game_key, format, settings, questions, hours, status, ends_at)
    values (v_code, v_user, v_title, p_game, p_format, v_settings, v_questions, p_hours,
      case when p_format = 'anytime' then 'active' else 'lobby' end,
      -- A knockout's time starts when it's drawn. Until then, players have a week to join.
      now() + make_interval(hours => case when p_format = 'knockout' then 168 else p_hours end))
    on conflict (code) do nothing returning id into v_id;
    exit when v_id is not null;
  end loop;
  if v_id is null then raise exception 'We couldn''t make the tournament. Please try again.'; end if;

  -- Hosts play too, unless they wrote the questions.
  if p_pack is null and p_format <> 'anytime' then
    insert into private.tournament_players (tournament_id, user_id) values (v_id, v_user);
  end if;
  return private.tournament_snapshot(v_id, v_user);
end;
$$;

-- What the invitation shows, to anyone who has the code.
create function public.tournament_card(p_code text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'code', t.code, 'title', t.title, 'game', t.game_key, 'format', t.format, 'custom', t.questions is not null,
    'status', case when t.status = 'lobby' and t.ends_at <= now() then 'cancelled'
                   when t.status = 'active' and t.format = 'anytime' and t.ends_at <= now() then 'finished' else t.status end,
    'endsAt', t.ends_at,
    'host', (select private.shown_name(h.id, h.display_name) from public.profiles h where h.id = t.host_id),
    'players', (select count(*) from private.tournament_players p where p.tournament_id = t.id)
  )
  from public.tournaments t where t.code = upper(trim(p_code))::bpchar;
$$;

create function public.get_tournament(p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_tournament public.tournaments := private.open_tournament(p_code, v_user);
begin
  if v_tournament.id is null then return null; end if;
  return private.tournament_snapshot(v_tournament.id, v_user);
end;
$$;

create function public.join_tournament(p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_tournament public.tournaments := private.open_tournament(p_code, v_user);
begin
  if v_tournament.id is null then raise exception 'We can''t find that tournament.'; end if;
  if exists (select 1 from private.tournament_players p where p.tournament_id = v_tournament.id and p.user_id = v_user) then
    return private.tournament_snapshot(v_tournament.id, v_user);
  end if;
  if v_tournament.status in ('finished', 'cancelled') then raise exception 'This tournament is over.'; end if;
  if v_tournament.status <> 'lobby' then raise exception 'This tournament has already started.'; end if;
  if v_tournament.questions is not null and v_tournament.host_id = v_user then raise exception 'You wrote the questions, so you can''t play this one.'; end if;
  if (select count(*) from private.tournament_players p where p.tournament_id = v_tournament.id) >= private.tournament_size(v_tournament.format) then
    raise exception 'This tournament is full.';
  end if;
  insert into private.tournament_players (tournament_id, user_id) values (v_tournament.id, v_user);
  perform private.bump_tournament(v_tournament.id);
  return private.tournament_snapshot(v_tournament.id, v_user);
end;
$$;

create function public.leave_tournament(p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_tournament public.tournaments := private.open_tournament(p_code, v_user);
begin
  if v_tournament.id is null then raise exception 'We can''t find that tournament.'; end if;
  if v_tournament.status = 'lobby' then
    delete from private.tournament_players p where p.tournament_id = v_tournament.id and p.user_id = v_user;
    if found then perform private.bump_tournament(v_tournament.id); end if;
  end if;
  return private.tournament_snapshot(v_tournament.id, v_user);
end;
$$;

create function public.start_tournament(p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_tournament public.tournaments := private.open_tournament(p_code, v_user);
  v_players uuid[];
  v_room uuid;
  v_half integer;
begin
  if v_tournament.id is null then raise exception 'We can''t find that tournament.'; end if;
  if v_tournament.host_id is distinct from v_user then raise exception 'Only the host can start the tournament.'; end if;
  if v_tournament.status = 'active' then return private.tournament_snapshot(v_tournament.id, v_user); end if;
  if v_tournament.status <> 'lobby' then raise exception 'This tournament is over.'; end if;

  if v_tournament.format = 'live' then
    -- Only people with the page open can play a game that starts right now.
    select array_agg(p.user_id order by p.joined_at, p.user_id) into v_players from private.tournament_players p
    where p.tournament_id = v_tournament.id and p.last_seen_at > now() - interval '60 seconds';
    if coalesce(cardinality(v_players), 0) < 2 then raise exception 'At least two players need to be here with the page open.'; end if;
    update public.tournaments t set status = 'active' where t.id = v_tournament.id;
    v_room := private.start_tournament_game(v_tournament.id, v_players, false);
    update public.tournaments t set room_id = v_room where t.id = v_tournament.id;
    update private.tournament_players p set state = 'missed' where p.tournament_id = v_tournament.id and p.state = 'joined';
  else
    select array_agg(p.user_id order by random()) into v_players from private.tournament_players p where p.tournament_id = v_tournament.id;
    if coalesce(cardinality(v_players), 0) < 2 then raise exception 'You need at least two players to start.'; end if;
    update public.tournaments t
    set status = 'active', round = 1, rounds = ceil(log(2, cardinality(v_players)))::integer,
        ends_at = now() + make_interval(hours => t.hours),
        round_ends_at = now() + make_interval(hours => t.hours) / ceil(log(2, cardinality(v_players)))::integer
    where t.id = v_tournament.id returning * into v_tournament;
    v_half := (2 ^ (v_tournament.rounds - 1))::integer;
    -- With an odd number of players, some go straight to the next round.
    insert into private.tournament_matches (tournament_id, round, slot, player_a, player_b)
    select v_tournament.id, 1, n, v_players[n], v_players[v_half + n] from generate_series(1, v_half) n;
    perform private.advance_knockout(v_tournament.id);
  end if;
  perform private.bump_tournament(v_tournament.id);
  return private.tournament_snapshot(v_tournament.id, v_user);
end;
$$;

-- Starts a player's one try, or goes back to it.
create function public.play_tournament(p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_tournament public.tournaments := private.open_tournament(p_code, v_user);
begin
  if v_tournament.id is null then raise exception 'We can''t find that tournament.'; end if;
  if v_tournament.format <> 'anytime' or v_tournament.status <> 'active' then raise exception 'This tournament is over.'; end if;
  if v_tournament.questions is not null and v_tournament.host_id = v_user then raise exception 'You wrote the questions, so you can''t play this one.'; end if;
  if not exists (select 1 from private.tournament_players p where p.tournament_id = v_tournament.id and p.user_id = v_user) then
    if (select count(*) from private.tournament_players p where p.tournament_id = v_tournament.id) >= private.tournament_size('anytime') then
      raise exception 'This tournament is full.';
    end if;
    insert into private.tournament_players (tournament_id, user_id) values (v_tournament.id, v_user);
    perform private.start_tournament_game(v_tournament.id, array[v_user], true);
    perform private.bump_tournament(v_tournament.id);
  end if;
  return private.tournament_snapshot(v_tournament.id, v_user);
end;
$$;

-- Says a knockout player is here. The game begins once both are.
create function public.ready_tournament(p_code text, p_ready boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_tournament public.tournaments := private.open_tournament(p_code, v_user);
begin
  if v_tournament.id is null then raise exception 'We can''t find that tournament.'; end if;
  if v_tournament.status <> 'active' or v_tournament.format <> 'knockout' then return private.tournament_snapshot(v_tournament.id, v_user); end if;
  update private.tournament_matches m
  set a_showed = m.a_showed or (m.player_a = v_user and p_ready), b_showed = m.b_showed or (m.player_b = v_user and p_ready)
  where m.tournament_id = v_tournament.id and m.round = v_tournament.round and m.status = 'pending' and v_user in (m.player_a, m.player_b);
  if found then
    update private.tournament_players p set ready = coalesce(p_ready, false) where p.tournament_id = v_tournament.id and p.user_id = v_user;
    perform private.bump_tournament(v_tournament.id);
    -- Starts the game if the other player was waiting.
    perform private.open_tournament(p_code, v_user);
  end if;
  return private.tournament_snapshot(v_tournament.id, v_user);
end;
$$;

create function public.end_tournament(p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_tournament public.tournaments := private.open_tournament(p_code, v_user);
begin
  if v_tournament.id is null then raise exception 'We can''t find that tournament.'; end if;
  if v_tournament.host_id is distinct from v_user then raise exception 'Only the host can end the tournament.'; end if;
  if v_tournament.status = 'active' and v_tournament.format = 'anytime' then
    -- Everyone's scores count. It just closes early.
    update public.tournaments t set ends_at = now() where t.id = v_tournament.id;
    perform private.finish_tournament(v_tournament.id);
  elsif v_tournament.status in ('lobby', 'active') then
    update public.tournaments t set status = 'cancelled', finished_at = now(), round_ends_at = null where t.id = v_tournament.id;
    perform private.bump_tournament(v_tournament.id);
  end if;
  return private.tournament_snapshot(v_tournament.id, v_user);
end;
$$;

-- The tournaments someone runs or plays in, until a few days after they end.
create function public.my_tournaments()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
begin
  return coalesce((
    select jsonb_agg(public.tournament_card(x.code) order by x.created_at desc)
    from (
      select t.code, t.created_at from public.tournaments t
      where (t.host_id = v_user or exists (select 1 from private.tournament_players p where p.tournament_id = t.id and p.user_id = v_user))
        and t.status <> 'cancelled' and not (t.status = 'lobby' and t.ends_at <= now())
        and coalesce(t.finished_at, t.ends_at) > now() - interval '3 days'
      order by t.created_at desc limit 10
    ) x
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------

revoke all on table private.tournament_players, private.tournament_matches from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function
  public.create_tournament(text, text, text, integer, text, integer, integer, uuid), public.tournament_card(text), public.get_tournament(text),
  public.join_tournament(text), public.leave_tournament(text), public.start_tournament(text), public.play_tournament(text),
  public.ready_tournament(text, boolean), public.end_tournament(text), public.my_tournaments()
from public, anon;
grant execute on function
  public.create_tournament(text, text, text, integer, text, integer, integer, uuid), public.tournament_card(text), public.get_tournament(text),
  public.join_tournament(text), public.leave_tournament(text), public.start_tournament(text), public.play_tournament(text),
  public.ready_tournament(text, boolean), public.end_tournament(text), public.my_tournaments()
to authenticated;
-- The invitation is shown before anyone has logged in.
grant execute on function public.tournament_card(text) to anon;
