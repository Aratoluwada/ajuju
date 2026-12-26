-- Stage 4: online rules for every other game.
--
-- Rock Paper Scissors, Memory Match, Flag Rush, Capital Clash, Topic Trivia,
-- Football Trivia and Word Guess, for 2 to 8 players. As with Tic-Tac-Toe, the
-- database holds the full match and players only send moves.
--
-- private.match_view decides what each player may see. Hidden picks, answers,
-- cards and words must never be returned by it before they are revealed.

create or replace function private.game_rules(p_game text)
returns table (max_players smallint, mode text)
language sql immutable set search_path = ''
as $$
  select v.max_players::smallint, v.mode
  from (values
    ('tic_tac_toe', 2, 'turn'),
    ('rock_paper_scissors', 8, 'live'),
    ('flag_rush', 8, 'live'),
    ('capital_clash', 8, 'live'),
    ('topic_trivia', 8, 'live'),
    ('football_trivia', 8, 'live'),
    ('memory_match', 8, 'race'),
    ('word_guess', 8, 'race')
  ) as v(game, max_players, mode)
  where v.game = p_game;
$$;

-- Choices the host can make. The first one is the default.
create or replace function private.game_options(p_game text)
returns text[]
language sql stable set search_path = ''
as $$
  select case
    when p_game = 'rock_paper_scissors' then array['5', '3', '10']
    when p_game = 'memory_match' then array['animals', 'food', 'sports', 'music', 'space', 'travel', 'everyday', 'developers']
    when p_game in ('topic_trivia', 'football_trivia') then
      array['all'] || (select array_agg(distinct q.category) from private.quiz_questions q where q.game = p_game)
  end;
$$;

create or replace function private.room_option(p_room uuid)
returns text
language sql stable set search_path = ''
as $$
  select coalesce(r.settings ->> 'option', (private.game_options(r.selected_game))[1])
  from public.rooms r where r.id = p_room;
$$;

-- ---------------------------------------------------------------------------
-- Shared by every game below
-- ---------------------------------------------------------------------------

create or replace function private.still_playing(p_state jsonb)
returns text[]
language sql immutable set search_path = ''
as $$
  select coalesce(array_agg(p.id), array[]::text[])
  from jsonb_array_elements_text(p_state -> 'players') as p(id)
  where not (p_state -> 'left' ? p.id);
$$;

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
  if p_notify then perform private.bump_room(p_session.room_id); end if;
end;
$$;

create or replace function private.reopen_room(p_room uuid)
returns void
language plpgsql set search_path = ''
as $$
begin
  update public.room_members m set is_ready = false where m.room_id = p_room;
  update public.rooms r set status = 'lobby', expires_at = now() + interval '15 minutes'
  where r.id = p_room and r.status = 'active';
  perform private.bump_room(p_room);
end;
$$;

-- Ends a match from its scores, exactly once. Higher score wins, then the lower
-- tiebreak (time taken, or moves in Memory Match). Players who left come last.
create or replace function private.settle_match(p_session public.game_sessions, p_state jsonb, p_reason text)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_standings jsonb;
  v_tied boolean;
begin
  with ranked as (
    select p.id,
           coalesce((p_state -> 'scores' ->> p.id)::integer, 0) as score,
           coalesce((p_state -> 'tiebreak' ->> p.id)::numeric, 0) as tiebreak,
           p_state -> 'left' ? p.id as has_left
    from jsonb_array_elements_text(p_state -> 'players') as p(id)
  ), placed as (
    select r.*, rank() over (order by r.has_left, r.score desc, r.tiebreak) as place from ranked r
  )
  select jsonb_agg(jsonb_build_object('userId', id, 'score', score, 'place', place, 'left', has_left) order by place, id),
         bool_and(place = 1)
  into v_standings, v_tied
  from placed;

  update public.game_sessions s
  set status = 'finished', finished_at = now(), deadline_at = null,
      state_version = s.state_version + 1,
      state = p_state || jsonb_build_object('phase', 'finished', 'standings', v_standings, 'tied', v_tied, 'reason', p_reason)
  where s.id = p_session.id and s.status = 'active';
  if not found then return; end if;

  -- game_score is 1 for an outright or shared win, and counts as "wins" in the room.
  insert into public.game_results (session_id, room_id, user_id, placement, game_score, duration_ms)
  select p_session.id, p_session.room_id, pr.id, (st ->> 'place')::smallint,
         case when (st ->> 'place')::integer = 1 and not v_tied then 1 else 0 end,
         (extract(epoch from now() - p_session.started_at) * 1000)::integer
  from jsonb_array_elements(v_standings) st
  join public.profiles pr on pr.id = (st ->> 'userId')::uuid
  on conflict (session_id, user_id) do nothing;

  -- Same values as src/lib/domain/scoring.ts.
  insert into public.point_ledger (user_id, room_id, result_id, points, reason, idempotency_key)
  select r.user_id, r.room_id, r.id,
         case when v_tied then 25 when r.placement = 1 then 50 when r.placement = 2 then 30 when r.placement = 3 then 20 else 10 end,
         case when v_tied then 'match_draw' when r.placement = 1 then 'match_win' else 'match_finish' end,
         'match:' || r.session_id || ':' || r.user_id
  from public.game_results r
  where r.session_id = p_session.id and not (p_state -> 'left' ? r.user_id::text)
  on conflict (idempotency_key) do nothing;

  perform private.reopen_room(p_session.room_id);
end;
$$;

create or replace function private.add_score(p_state jsonb, p_user text, p_points integer, p_tiebreak numeric default 0)
returns jsonb
language sql immutable set search_path = ''
as $$
  select jsonb_set(
    jsonb_set(p_state, array['scores', p_user], to_jsonb(coalesce((p_state -> 'scores' ->> p_user)::integer, 0) + p_points)),
    array['tiebreak', p_user], to_jsonb(coalesce((p_state -> 'tiebreak' ->> p_user)::numeric, 0) + p_tiebreak)
  );
$$;

-- ---------------------------------------------------------------------------
-- Quizzes: Flag Rush, Capital Clash, Topic Trivia, Football Trivia
-- Everyone answers the same question. It ends when all have answered or time
-- is up, then the answer shows for a few seconds.
-- ---------------------------------------------------------------------------

create or replace function private.quiz_questions_for(p_room uuid, p_game text, p_option text)
returns jsonb
language sql volatile set search_path = ''
as $$
  with used as (
    select distinct q ->> 'id' as id
    from public.game_sessions s, jsonb_array_elements(s.state -> 'questions') q
    where s.room_id = p_room and s.game_key = p_game
  ), chosen as (
    -- Questions this room hasn't seen come first.
    select q.*, random() as sort
    from private.quiz_questions q
    where q.game = p_game and (coalesce(p_option, 'all') = 'all' or q.category = p_option)
    order by (q.id in (select u.id from used u)), random()
    limit 10
  ), built as (
    select c.*, (
      select array_agg(o.label order by random())
      from (
        select c.correct as label
        union all
        select w.label from (
          select x.label from (
            select unnest(c.wrong) as label where c.wrong is not null
            union
            select other.correct from private.quiz_questions other
            where c.wrong is null and other.game = c.game and other.correct <> c.correct
              and not (other.correct = any(coalesce(c.avoid, array[]::text[])))
          ) x order by random() limit 3
        ) w
      ) o
    ) as options
    from chosen c
  )
  select jsonb_agg(jsonb_build_object(
    'id', b.id, 'category', b.category, 'prompt', b.prompt, 'image', b.image, 'fact', b.fact,
    'options', to_jsonb(b.options), 'answer', array_position(b.options, b.correct) - 1
  ) order by b.sort)
  from built b;
$$;

create or replace function private.quiz_reveal(p_session public.game_sessions, p_state jsonb)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_state jsonb := p_state;
  v_answer integer := (p_state -> 'questions' -> (p_state ->> 'round')::integer ->> 'answer')::integer;
  v_pick record;
begin
  for v_pick in select k.key as id, k.value as pick from jsonb_each(p_state -> 'picks') k loop
    if (v_pick.pick ->> 'choice')::integer = v_answer then
      v_state := private.add_score(v_state, v_pick.id, 1, (v_pick.pick ->> 'ms')::numeric);
    end if;
  end loop;
  perform private.save_match(p_session, v_state || '{"phase": "reveal"}', 5);
end;
$$;

create or replace function private.quiz_move(p_session public.game_sessions, p_user text, p_move jsonb)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_state jsonb := p_session.state;
  v_pick jsonb;
begin
  if coalesce(p_move ->> 'choice', '') !~ '^[0-3]$' or coalesce(p_move ->> 'round', '') !~ '^[0-9]$' then
    raise exception 'That answer isn''t allowed.';
  end if;
  -- An answer that arrives after the question closed simply doesn't count.
  if v_state ->> 'phase' <> 'question' or (p_move ->> 'round')::integer <> (v_state ->> 'round')::integer then return; end if;
  if v_state -> 'picks' ? p_user then return; end if;

  v_pick := jsonb_build_object(
    'choice', (p_move ->> 'choice')::integer,
    'ms', round(extract(epoch from now()) * 1000 - (v_state ->> 'askedAt')::numeric)
  );
  v_state := jsonb_set(v_state, array['picks', p_user], v_pick);

  if v_state -> 'picks' ?& private.still_playing(v_state) then
    perform private.quiz_reveal(p_session, v_state);
  else
    perform private.save_match(p_session, v_state);
  end if;
end;
$$;

create or replace function private.quiz_tick(p_session public.game_sessions)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_state jsonb := p_session.state;
begin
  if v_state ->> 'phase' = 'question' then
    perform private.quiz_reveal(p_session, v_state);
  elsif (v_state ->> 'round')::integer + 1 >= jsonb_array_length(v_state -> 'questions') then
    perform private.settle_match(p_session, v_state, 'complete');
  else
    perform private.save_match(p_session, v_state || jsonb_build_object(
      'phase', 'question', 'round', (v_state ->> 'round')::integer + 1, 'picks', '{}'::jsonb,
      'askedAt', round(extract(epoch from now()) * 1000)
    ), 15);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Rock Paper Scissors: each round you score one point for every player you beat.
-- With two players it stops once someone can't be caught, as in
-- src/lib/games/rock-paper-scissors.ts. Not picking in time loses to every pick.
-- ---------------------------------------------------------------------------

create or replace function private.rps_reveal(p_session public.game_sessions, p_state jsonb)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_state jsonb := p_state;
  v_playing text[] := private.still_playing(p_state);
  v_beaten integer;
  v_player text;
  v_gains jsonb := '{}';
begin
  foreach v_player in array v_playing loop
    select count(*) into v_beaten
    from unnest(v_playing) as rival(id)
    where rival.id <> v_player
      and (p_state -> 'picks' ->> v_player, coalesce(p_state -> 'picks' ->> rival.id, 'none')) in (
        ('rock', 'scissors'), ('paper', 'rock'), ('scissors', 'paper'),
        ('rock', 'none'), ('paper', 'none'), ('scissors', 'none')
      );
    v_state := private.add_score(v_state, v_player, v_beaten);
    v_gains := v_gains || jsonb_build_object(v_player, v_beaten);
  end loop;
  perform private.save_match(p_session, v_state || jsonb_build_object('phase', 'reveal', 'gains', v_gains), 4);
end;
$$;

create or replace function private.rps_move(p_session public.game_sessions, p_user text, p_move jsonb)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_state jsonb := p_session.state;
begin
  if coalesce(p_move ->> 'pick', '') not in ('rock', 'paper', 'scissors') or coalesce(p_move ->> 'round', '') !~ '^[0-9]{1,2}$' then
    raise exception 'That pick isn''t allowed.';
  end if;
  if v_state ->> 'phase' <> 'pick' or (p_move ->> 'round')::integer <> (v_state ->> 'round')::integer then return; end if;
  if v_state -> 'picks' ? p_user then return; end if;

  v_state := jsonb_set(v_state, array['picks', p_user], p_move -> 'pick');
  if v_state -> 'picks' ?& private.still_playing(v_state) then
    perform private.rps_reveal(p_session, v_state);
  else
    perform private.save_match(p_session, v_state);
  end if;
end;
$$;

create or replace function private.rps_tick(p_session public.game_sessions)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_state jsonb := p_session.state;
  v_rounds integer := (p_session.state ->> 'rounds')::integer;
  v_best integer;
begin
  if v_state ->> 'phase' = 'pick' then
    perform private.rps_reveal(p_session, v_state);
    return;
  end if;
  select max(s.value::integer) into v_best from jsonb_each_text(v_state -> 'scores') s;
  if (v_state ->> 'round')::integer + 1 >= v_rounds
    or (jsonb_array_length(v_state -> 'players') = 2 and v_best > v_rounds / 2)
  then
    perform private.settle_match(p_session, v_state, 'complete');
  else
    perform private.save_match(p_session, v_state || jsonb_build_object(
      'phase', 'pick', 'round', (v_state ->> 'round')::integer + 1, 'picks', '{}'::jsonb, 'gains', '{}'::jsonb
    ), 15);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Memory Match: everyone races on their own copy of the same cards. The first
-- to find every pair ends the match. Ties go to fewer moves.
-- ---------------------------------------------------------------------------

create or replace function private.memory_move(p_session public.game_sessions, p_user text, p_move jsonb)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_state jsonb := p_session.state;
  v_mine jsonb := p_session.state -> 'boards' -> p_user;
  v_card integer;
  v_open integer := (p_session.state -> 'boards' -> p_user ->> 'open')::integer;
begin
  if coalesce(p_move ->> 'card', '') !~ '^([0-9]|1[0-5])$' then raise exception 'That card isn''t allowed.'; end if;
  v_card := (p_move ->> 'card')::integer;
  if v_open is not distinct from v_card or v_mine -> 'found' @> to_jsonb(v_card) then return; end if;

  if v_open is null then
    v_mine := v_mine || jsonb_build_object('open', v_card, 'missed', null);
    perform private.save_match(p_session, jsonb_set(v_state, array['boards', p_user], v_mine), null, false);
    return;
  end if;

  v_state := private.add_score(v_state, p_user, 0, 1);
  if v_state -> 'deck' -> v_open = v_state -> 'deck' -> v_card then
    v_mine := v_mine || jsonb_build_object('open', null, 'missed', null, 'found', (v_mine -> 'found') || jsonb_build_array(v_open, v_card));
    v_state := private.add_score(jsonb_set(v_state, array['boards', p_user], v_mine), p_user, 1);
    if jsonb_array_length(v_mine -> 'found') = jsonb_array_length(v_state -> 'deck') then
      perform private.settle_match(p_session, v_state, 'complete');
    else
      perform private.save_match(p_session, v_state);
    end if;
  else
    -- "missed" keeps both cards visible to this player until their next flip.
    v_mine := v_mine || jsonb_build_object('open', null, 'missed', jsonb_build_array(v_open, v_card));
    perform private.save_match(p_session, jsonb_set(v_state, array['boards', p_user], v_mine), null, false);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Word Guess: everyone gets the same word and six tries. Fewer tries scores
-- more, then the faster player wins.
-- ---------------------------------------------------------------------------

create or replace function private.word_marks(p_guess text, p_answer text)
returns text[]
language plpgsql immutable set search_path = ''
as $$
declare
  v_marks text[] := array_fill('absent'::text, array[5]);
  v_spare text := '';
  v_letter text;
begin
  for i in 1..5 loop
    if substr(p_guess, i, 1) = substr(p_answer, i, 1) then v_marks[i] := 'correct';
    else v_spare := v_spare || substr(p_answer, i, 1);
    end if;
  end loop;
  for i in 1..5 loop
    v_letter := substr(p_guess, i, 1);
    if v_marks[i] <> 'correct' and strpos(v_spare, v_letter) > 0 then
      v_marks[i] := 'present';
      v_spare := overlay(v_spare placing '' from strpos(v_spare, v_letter) for 1);
    end if;
  end loop;
  return v_marks;
end;
$$;

create or replace function private.word_done(p_state jsonb)
returns boolean
language sql immutable set search_path = ''
as $$
  select bool_and(
    jsonb_array_length(p_state -> 'guesses' -> p.id) >= 6
    or coalesce((p_state -> 'scores' ->> p.id)::integer, 0) > 0
  )
  from unnest(private.still_playing(p_state)) as p(id);
$$;

create or replace function private.word_move(p_session public.game_sessions, p_user text, p_move jsonb)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_state jsonb := p_session.state;
  v_word text := lower(coalesce(p_move ->> 'word', ''));
  v_mine jsonb := p_session.state -> 'guesses' -> p_user;
  v_tries integer := jsonb_array_length(p_session.state -> 'guesses' -> p_user);
begin
  if v_word !~ '^[a-z]{5}$' then raise exception 'Enter five letters.'; end if;
  if v_tries >= 6 or coalesce((v_state -> 'scores' ->> p_user)::integer, 0) > 0 then return; end if;
  -- "try" stops a repeated request from using up two guesses.
  if (p_move ->> 'try') is distinct from v_tries::text then return; end if;

  v_mine := v_mine || jsonb_build_array(jsonb_build_object('word', v_word, 'marks', to_jsonb(private.word_marks(v_word, v_state ->> 'answer'))));
  v_state := jsonb_set(v_state, array['guesses', p_user], v_mine);
  if v_word = v_state ->> 'answer' then
    v_state := private.add_score(v_state, p_user, 6 - v_tries, round(extract(epoch from now() - p_session.started_at) * 1000));
  end if;

  if private.word_done(v_state) then perform private.settle_match(p_session, v_state, 'complete');
  else perform private.save_match(p_session, v_state);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Choosing the right rules for a match
-- ---------------------------------------------------------------------------

create or replace function private.new_match(p_room uuid, p_game text, out state jsonb, out seconds integer)
language plpgsql volatile set search_path = ''
as $$
declare
  v_option text := private.room_option(p_room);
  v_players text[];
  v_items integer[];
begin
  if p_game = 'tic_tac_toe' then
    state := private.tic_tac_toe_start(p_room);
    seconds := 30;
    return;
  end if;

  select array_agg(m.user_id::text order by m.joined_at, m.user_id) into v_players
  from public.room_members m where m.room_id = p_room and m.left_at is null;

  state := jsonb_build_object(
    'players', to_jsonb(v_players), 'left', '[]'::jsonb, 'option', v_option, 'standings', null, 'tied', false, 'reason', null,
    'scores', (select jsonb_object_agg(id, 0) from unnest(v_players) id),
    'tiebreak', (select jsonb_object_agg(id, 0) from unnest(v_players) id)
  );

  -- First turns get 3 extra seconds, because everyone's screen has to change.
  if p_game = 'rock_paper_scissors' then
    state := state || jsonb_build_object('phase', 'pick', 'round', 0, 'rounds', v_option::integer, 'picks', '{}'::jsonb, 'gains', '{}'::jsonb);
    seconds := 18;
  elsif p_game in ('flag_rush', 'capital_clash', 'topic_trivia', 'football_trivia') then
    state := state || jsonb_build_object(
      'phase', 'question', 'round', 0, 'picks', '{}'::jsonb,
      'askedAt', round(extract(epoch from now()) * 1000),
      'questions', private.quiz_questions_for(p_room, p_game, v_option)
    );
    seconds := 18;
  elsif p_game = 'memory_match' then
    -- Numbers are positions in the theme's card list in memory-themes.ts.
    select array_agg(n) into v_items from (select n from generate_series(0, 15) n order by random() limit 8) x;
    state := state || jsonb_build_object(
      'phase', 'race',
      'deck', (select jsonb_agg(n order by random()) from unnest(v_items || v_items) n),
      'boards', (select jsonb_object_agg(id, '{"open": null, "missed": null, "found": []}'::jsonb) from unnest(v_players) id)
    );
    seconds := 180;
  else
    state := state || jsonb_build_object(
      'phase', 'race',
      'answer', (select w.word from private.word_answers w order by random() limit 1),
      'guesses', (select jsonb_object_agg(id, '[]'::jsonb) from unnest(v_players) id)
    );
    seconds := 240;
  end if;
end;
$$;

-- What one player may see. Anything secret stays out until it is revealed.
create or replace function private.match_view(p_session public.game_sessions, p_user uuid)
returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  v_state jsonb := p_session.state;
  v_me text := p_user::text;
  v_over boolean := p_session.status = 'finished';
  v_phase text := p_session.state ->> 'phase';
  v_view jsonb;
  v_question jsonb;
  v_visible jsonb;
begin
  if p_session.game_key = 'tic_tac_toe' then
    return v_state || jsonb_build_object('players', jsonb_build_array(v_state -> 'x', v_state -> 'o'));
  end if;

  v_view := jsonb_build_object(
    'players', v_state -> 'players', 'left', v_state -> 'left', 'option', v_state -> 'option', 'phase', v_phase,
    'scores', v_state -> 'scores', 'standings', v_state -> 'standings', 'tied', v_state -> 'tied', 'reason', v_state -> 'reason'
  );

  if p_session.game_key = 'rock_paper_scissors' then
    return v_view || jsonb_build_object(
      'round', v_state -> 'round', 'rounds', v_state -> 'rounds',
      'myPick', v_state -> 'picks' -> v_me,
      'answered', (select coalesce(jsonb_agg(k), '[]'::jsonb) from jsonb_object_keys(v_state -> 'picks') k)
    ) || case when v_phase = 'pick' then '{}'::jsonb
         else jsonb_build_object('picks', v_state -> 'picks', 'gains', v_state -> 'gains') end;

  elsif p_session.game_key = 'memory_match' then
    -- Card faces: my found pairs, my open card and my last miss, or all at the end.
    select jsonb_object_agg(i::text, v_state -> 'deck' -> i) into v_visible
    from generate_series(0, 15) i
    where v_over
      or v_state -> 'boards' -> v_me -> 'found' @> to_jsonb(i)
      or v_state -> 'boards' -> v_me -> 'open' = to_jsonb(i)
      or v_state -> 'boards' -> v_me -> 'missed' @> to_jsonb(i);
    return v_view || jsonb_build_object(
      'theme', v_state -> 'option', 'cards', jsonb_array_length(v_state -> 'deck'),
      'faces', coalesce(v_visible, '{}'::jsonb),
      'board', v_state -> 'boards' -> v_me, 'moves', v_state -> 'tiebreak'
    );

  elsif p_session.game_key = 'word_guess' then
    return v_view || jsonb_build_object(
      'guesses', v_state -> 'guesses' -> v_me,
      -- Rivals' colours are fun to watch. Their letters would give the word away.
      'rivals', (
        select jsonb_object_agg(g.key, (select coalesce(jsonb_agg(x -> 'marks' order by n), '[]'::jsonb) from jsonb_array_elements(g.value) with ordinality as t(x, n)))
        from jsonb_each(v_state -> 'guesses') g where g.key <> v_me
      ),
      'answer', case when v_over or jsonb_array_length(v_state -> 'guesses' -> v_me) >= 6 then v_state -> 'answer' end
    );

  else
    v_question := v_state -> 'questions' -> (v_state ->> 'round')::integer;
    return v_view || jsonb_build_object(
      'round', v_state -> 'round', 'rounds', jsonb_array_length(v_state -> 'questions'),
      'question', v_question - 'id' - 'answer' - 'fact',
      'myPick', v_state -> 'picks' -> v_me -> 'choice',
      'answered', (select coalesce(jsonb_agg(k), '[]'::jsonb) from jsonb_object_keys(v_state -> 'picks') k)
    ) || case when v_phase = 'question' then '{}'::jsonb
         else jsonb_build_object(
           'answer', v_question -> 'answer', 'fact', v_question -> 'fact',
           'picks', (select coalesce(jsonb_object_agg(k.key, k.value -> 'choice'), '{}'::jsonb) from jsonb_each(v_state -> 'picks') k)
         ) end;
  end if;
end;
$$;

create or replace function private.check_clock(p_room uuid)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_session public.game_sessions := private.current_match(p_room);
begin
  -- Two extra seconds let an answer sent in time over a slow connection count.
  if v_session.id is null
    or v_session.deadline_at is null
    or v_session.deadline_at > now() - (case when v_session.state ->> 'phase' = 'reveal' then interval '0' else interval '2 seconds' end)
  then
    return;
  end if;

  case v_session.game_key
    when 'tic_tac_toe' then perform private.forfeit_match(v_session, (v_session.state ->> 'turn')::uuid, 'timeout');
    when 'rock_paper_scissors' then perform private.rps_tick(v_session);
    when 'memory_match', 'word_guess' then perform private.settle_match(v_session, v_session.state, 'timeout');
    else perform private.quiz_tick(v_session);
  end case;
end;
$$;

-- Takes a player out of a match that carries on without them.
create or replace function private.leave_match(p_session public.game_sessions, p_user text)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_state jsonb := p_session.state;
  v_playing text[];
begin
  if not (v_state -> 'players' ? p_user) or v_state -> 'left' ? p_user then return; end if;
  v_state := jsonb_set(v_state, array['left'], (v_state -> 'left') || to_jsonb(p_user));
  v_playing := private.still_playing(v_state);

  if cardinality(v_playing) < 2 then
    perform private.settle_match(p_session, v_state, 'left');
  elsif v_state ->> 'phase' = 'question' and v_state -> 'picks' ?& v_playing then
    perform private.quiz_reveal(p_session, v_state);
  elsif v_state ->> 'phase' = 'pick' and v_state -> 'picks' ?& v_playing then
    perform private.rps_reveal(p_session, v_state);
  elsif p_session.game_key = 'word_guess' and private.word_done(v_state) then
    perform private.settle_match(p_session, v_state, 'complete');
  else
    perform private.save_match(p_session, v_state);
  end if;
end;
$$;

create or replace function private.forfeit_match(p_session public.game_sessions, p_user uuid, p_reason text)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_players uuid[];
begin
  if p_session.id is null then return; end if;
  if p_session.game_key <> 'tic_tac_toe' then
    perform private.leave_match(p_session, p_user::text);
    return;
  end if;
  v_players := array[(p_session.state ->> 'x')::uuid, (p_session.state ->> 'o')::uuid];
  if not (p_user = any(v_players)) then return; end if;
  perform private.finish_match(
    p_session.id, v_players,
    case when p_user = v_players[1] then v_players[2] else v_players[1] end,
    p_user, p_reason
  );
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
    'maxPlayers', r.max_players,
    'version', r.version,
    'me', p_user,
    'serverNow', clock_timestamp(),
    'match', (
      select jsonb_build_object(
        'id', s.id, 'game', s.game_key, 'status', s.status, 'deadlineAt', s.deadline_at,
        'version', s.state_version, 'state', private.match_view(s, p_user),
        -- Includes people who have left the room since.
        'names', (
          select coalesce(jsonb_object_agg(p.id, p.display_name), '{}'::jsonb) from public.profiles p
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

  insert into public.game_sessions (room_id, game_key, mode, status, state, started_at, deadline_at)
  select v_room_id, v_room.selected_game, g.mode, 'active', n.state, now(), now() + make_interval(secs => n.seconds)
  from private.game_rules(v_room.selected_game) g, private.new_match(v_room_id, v_room.selected_game) n;

  update public.rooms r set status = 'active', started_at = now() where r.id = v_room_id;
  perform private.bump_room(v_room_id);
  return private.room_snapshot(v_room_id, v_user);
end;
$$;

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
  if v_session.id is null or v_session.id <> p_match then return private.room_snapshot(v_room, v_user); end if;
  if jsonb_typeof(p_move) is distinct from 'object' then raise exception 'That move isn''t allowed.'; end if;

  if v_session.game_key = 'tic_tac_toe' then
    perform private.tic_tac_toe_move(v_session, v_user, p_move);
  elsif not (v_user::text = any(private.still_playing(v_session.state))) then
    raise exception 'You''re not playing in this match.';
  else
    case v_session.game_key
      when 'rock_paper_scissors' then perform private.rps_move(v_session, v_user::text, p_move);
      when 'memory_match' then perform private.memory_move(v_session, v_user::text, p_move);
      when 'word_guess' then perform private.word_move(v_session, v_user::text, p_move);
      else perform private.quiz_move(v_session, v_user::text, p_move);
    end case;
  end if;
  return private.room_snapshot(v_room, v_user);
end;
$$;

-- The host picks a topic, theme or number of rounds.
create or replace function public.set_room_option(p_code text, p_option text)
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
  if v_room.host_user_id is distinct from v_user then raise exception 'Only the host can change this.'; end if;
  if not coalesce(p_option = any(private.game_options(v_room.selected_game)), false) then raise exception 'That choice isn''t available.'; end if;
  if v_room.status = 'lobby' and private.room_option(v_room_id) <> p_option then
    update public.rooms r set settings = r.settings || jsonb_build_object('option', p_option) where r.id = v_room_id;
    perform private.bump_room(v_room_id);
  end if;
  return private.room_snapshot(v_room_id, v_user);
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.set_room_option(text, text) from public, anon;
grant execute on function public.set_room_option(text, text) to authenticated;
