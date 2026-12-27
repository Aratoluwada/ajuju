-- Difficulty levels, races against time, solo games that count, leaderboards and players' own questions.
--
-- Levels go from 1 (very easy) to 5 (very hard).
-- A solo game is a match in a hidden room with one player, so the same server
-- rules check every answer and nobody can send in a made-up score.
-- Points only ever come from private.award_points.

-- ---------------------------------------------------------------------------
-- Question packs. Only their owner can read them. Others see the questions
-- one at a time, by playing in a room with the owner.
-- ---------------------------------------------------------------------------

create table public.question_packs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  -- [{"prompt", "correct", "wrong": [one to three], "fact"}]
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and pg_column_size(questions) < 262144),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index question_packs_owner_idx on public.question_packs (owner_id, updated_at desc);
alter table public.question_packs enable row level security;
revoke all on public.question_packs from public, anon, authenticated;
grant select, delete on public.question_packs to authenticated;
create policy "packs_select_owner" on public.question_packs for select to authenticated using (owner_id = (select auth.uid()));
create policy "packs_delete_owner" on public.question_packs for delete to authenticated using (owner_id = (select auth.uid()));

-- Creates a pack, or replaces one when p_id is given.
create function public.save_pack(p_id uuid, p_title text, p_questions jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_title text := btrim(coalesce(p_title, ''));
  v_clean jsonb := '[]';
  v_item jsonb;
  v_number integer;
  v_prompt text;
  v_correct text;
  v_fact text;
  v_wrong text[];
  v_id uuid;
begin
  if char_length(v_title) not between 1 and 60 then raise exception 'Give your questions a name, up to 60 letters.'; end if;
  if jsonb_typeof(p_questions) is distinct from 'array' or jsonb_array_length(p_questions) < 3 then raise exception 'Add at least 3 questions.'; end if;
  if jsonb_array_length(p_questions) > 200 then raise exception 'A set can have up to 200 questions.'; end if;

  for v_item, v_number in select t.item, t.n from jsonb_array_elements(p_questions) with ordinality as t(item, n) loop
    if jsonb_typeof(v_item) <> 'object' or jsonb_typeof(v_item -> 'wrong') is distinct from 'array' then
      raise exception 'Question % isn''t complete.', v_number;
    end if;
    v_prompt := btrim(coalesce(v_item ->> 'prompt', ''));
    v_correct := btrim(coalesce(v_item ->> 'correct', ''));
    v_fact := btrim(coalesce(v_item ->> 'fact', ''));
    select coalesce(array_agg(btrim(w)), array[]::text[]) into v_wrong from jsonb_array_elements_text(v_item -> 'wrong') w where btrim(w) <> '';

    if char_length(v_prompt) not between 1 and 300 then raise exception 'Question % needs to be 1 to 300 letters long.', v_number; end if;
    if char_length(v_fact) > 300 then raise exception 'The explanation for question % is too long.', v_number; end if;
    if cardinality(v_wrong) not between 1 and 3 then raise exception 'Question % needs 1 to 3 wrong answers.', v_number; end if;
    if exists (select 1 from unnest(v_wrong || v_correct) a where char_length(a) not between 1 and 120) then
      raise exception 'Every answer to question % needs to be 1 to 120 letters long.', v_number;
    end if;
    if (select count(distinct lower(a)) from unnest(v_wrong || v_correct) a) <= cardinality(v_wrong) then
      raise exception 'Question % has the same answer twice.', v_number;
    end if;
    v_clean := v_clean || jsonb_build_array(jsonb_build_object('prompt', v_prompt, 'correct', v_correct, 'wrong', to_jsonb(v_wrong), 'fact', v_fact));
  end loop;

  if p_id is not null then
    update public.question_packs q set title = v_title, questions = v_clean, updated_at = now()
    where q.id = p_id and q.owner_id = v_user returning q.id into v_id;
    if v_id is null then raise exception 'We can''t find those questions.'; end if;
    return v_id;
  end if;

  perform 1 from public.profiles p where p.id = v_user for update;
  if (select count(*) from public.question_packs q where q.owner_id = v_user) >= 30 then
    raise exception 'You have 30 sets already. Delete one to make another.';
  end if;
  insert into public.question_packs (owner_id, title, questions) values (v_user, v_title, v_clean) returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- What each game offers
-- ---------------------------------------------------------------------------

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
    ('word_guess', 8, 'race'),
    -- Players' own questions, from public.question_packs.
    ('custom_quiz', 8, 'live')
  ) as v(game, max_players, mode)
  where v.game = p_game;
$$;

create or replace function private.game_options(p_game text)
returns text[]
language sql stable set search_path = ''
as $$
  select case
    when p_game = 'rock_paper_scissors' then array['5', '3', '10']
    when p_game = 'memory_match' then array['animals', 'food', 'sports', 'music', 'space', 'travel', 'everyday', 'developers']
    -- Seconds for each question.
    when p_game = 'custom_quiz' then array['30', '15', '60']
    when p_game in ('topic_trivia', 'football_trivia') then
      array['all'] || (select array_agg(distinct q.category) from private.quiz_questions q where q.game = p_game)
  end;
$$;

create function private.has_levels(p_game text)
returns boolean
language sql immutable set search_path = ''
as $$
  select p_game in ('flag_rush', 'capital_clash', 'topic_trivia', 'football_trivia', 'memory_match', 'word_guess');
$$;

-- Null for games without levels.
create function private.room_level(p_room uuid)
returns integer
language sql stable set search_path = ''
as $$
  select case when private.has_levels(r.selected_game) then coalesce((r.settings ->> 'level')::integer, 2) end
  from public.rooms r where r.id = p_room;
$$;

-- The question games, which can also be played as a race against time.
create function private.is_quiz(p_game text)
returns boolean
language sql immutable set search_path = ''
as $$
  select p_game in ('flag_rush', 'capital_clash', 'topic_trivia', 'football_trivia', 'custom_quiz');
$$;

-- Seconds for the whole race, 0 when each question has its own time, or null
-- for games that can't be raced.
create function private.room_race(p_room uuid)
returns integer
language sql stable set search_path = ''
as $$
  select case when private.is_quiz(r.selected_game) then coalesce((r.settings ->> 'race')::integer, 0) end
  from public.rooms r where r.id = p_room;
$$;

-- Same numbers as MEMORY_SIZES in src/lib/games/levels.ts.
create function private.memory_size(p_level integer, out pairs integer, out move_limit integer)
language sql immutable set search_path = ''
as $$
  select (array[4, 6, 8, 10, 12])[p_level], (array[12, 18, 26, 32, 38])[p_level];
$$;

-- Days and weeks begin at midnight in Nigeria. Weeks begin on Monday.
create function private.period_start(p_period text)
returns timestamptz
language sql stable set search_path = ''
as $$
  select date_trunc(p_period, now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
$$;

-- ---------------------------------------------------------------------------
-- Points
-- ---------------------------------------------------------------------------

alter table public.point_ledger add column game_key text;
update public.point_ledger l set game_key = s.game_key
from public.game_results r join public.game_sessions s on s.id = r.session_id
where l.result_id = r.id;
create index point_ledger_created_idx on public.point_ledger (created_at);
create index point_ledger_game_created_idx on public.point_ledger (game_key, created_at);

-- Gives out the points for a match that has just ended, and notes them in its
-- state as "points". The numbers are explained on the leaderboard page.
--
--   Solo: level x right answers, level x 10 for finishing Memory Match, and
--   level x 5 to 10 for solving Word Guess. Up to 200 a day in each game.
--   Friends: 50, 30, 20 or 10 by place, or 25 each for a draw. Levels add 20%
--   each. Playing the same person counts 10 times a day.
--   A player's own questions never count, because they know the answers.
create function private.award_points(p_session uuid)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_session public.game_sessions%rowtype;
  v_solo boolean;
  v_level integer;
  v_draw boolean;
  v_row record;
  v_points integer;
  v_all jsonb := '{}';
  v_today timestamptz := private.period_start('day');
begin
  select * into v_session from public.game_sessions s where s.id = p_session;
  v_solo := coalesce((v_session.state ->> 'solo')::boolean, false);
  v_level := coalesce((v_session.state ->> 'level')::integer, 1);
  v_draw := case when v_session.game_key = 'tic_tac_toe' then v_session.state ->> 'winner' is null
                 else coalesce((v_session.state ->> 'tied')::boolean, false) end;

  for v_row in
    select r.id, r.user_id, r.room_id, r.placement,
           coalesce((v_session.state -> 'scores' ->> r.user_id::text)::integer, 0) as score
    from public.game_results r where r.session_id = p_session
  loop
    v_points := 0;
    if v_session.game_key = 'custom_quiz' or coalesce(v_session.state -> 'left' ? v_row.user_id::text, false) then
      null;
    elsif v_solo then
      v_points := case
        when v_session.game_key = 'memory_match' then
          case when v_row.score * 2 >= jsonb_array_length(v_session.state -> 'deck') then v_level * 10 else 0 end
        when v_session.game_key = 'word_guess' then case when v_row.score > 0 then v_level * (4 + v_row.score) else 0 end
        else v_level * v_row.score
      end;
      v_points := greatest(0, least(v_points, 200 - (
        select coalesce(sum(l.points), 0) from public.point_ledger l
        where l.user_id = v_row.user_id and l.game_key = v_session.game_key and l.reason = 'solo' and l.created_at >= v_today
      )));
    elsif (case when v_session.game_key = 'tic_tac_toe'
               -- Leaving or running out of time gives up the points.
               then v_draw or v_row.placement = 1 or v_session.state ->> 'reason' = 'win'
               else v_row.score > 0 end)
      and exists (
        -- At least one opponent they haven't already played 10 counted matches with today.
        select 1 from public.game_results rival
        where rival.session_id = p_session and rival.user_id <> v_row.user_id
          and (
            select count(*) from public.point_ledger l
            join public.game_results mine on mine.id = l.result_id
            join public.game_results theirs on theirs.session_id = mine.session_id and theirs.user_id = rival.user_id
            where l.user_id = v_row.user_id and l.created_at >= v_today
          ) < 10
      )
    then
      v_points := round(
        case when v_draw then 25 when v_row.placement = 1 then 50 when v_row.placement = 2 then 30 when v_row.placement = 3 then 20 else 10 end
        * (1 + (v_level - 1) * 0.2)
      );
    end if;

    if v_points > 0 then
      insert into public.point_ledger (user_id, room_id, result_id, points, reason, game_key, idempotency_key)
      values (v_row.user_id, v_row.room_id, v_row.id, v_points,
              case when v_solo then 'solo' when v_draw then 'match_draw' when v_row.placement = 1 then 'match_win' else 'match_finish' end,
              v_session.game_key, 'match:' || p_session || ':' || v_row.user_id)
      on conflict (idempotency_key) do nothing;
    end if;
    v_all := v_all || jsonb_build_object(v_row.user_id, v_points);
  end loop;

  update public.game_sessions s set state = s.state || jsonb_build_object('points', v_all) where s.id = p_session;
end;
$$;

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

  update public.room_members m set is_ready = false where m.room_id = v_session.room_id;
  update public.rooms r set status = 'lobby', expires_at = now() + interval '15 minutes'
  where r.id = v_session.room_id and r.status = 'active';
  perform private.bump_room(v_session.room_id);
end;
$$;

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
         -- Someone playing alone hasn't tied with anyone.
         bool_and(place = 1) and count(*) > 1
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

  perform private.award_points(p_session.id);
  perform private.reopen_room(p_session.room_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Quizzes
-- ---------------------------------------------------------------------------

create function private.quiz_seconds(p_state jsonb)
returns integer
language sql immutable set search_path = ''
as $$ select coalesce((p_state ->> 'seconds')::integer, 15); $$;

drop function private.quiz_questions_for(uuid, text, text);

create or replace function private.quiz_questions_for(p_room uuid, p_game text, p_option text, p_level integer)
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
    where q.game = p_game and q.level = p_level and (coalesce(p_option, 'all') = 'all' or q.category = p_option)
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
            where c.wrong is null and other.game = c.game and other.level = c.level and other.correct <> c.correct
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

-- Ten questions from a player's own set, or all of them if there are fewer.
create function private.pack_questions_for(p_room uuid, p_pack uuid)
returns jsonb
language sql volatile set search_path = ''
as $$
  with used as (
    select distinct q ->> 'prompt' as prompt
    from public.game_sessions s, jsonb_array_elements(s.state -> 'questions') q
    where s.room_id = p_room and s.game_key = 'custom_quiz'
  ), chosen as (
    select t.q, k.title, random() as sort
    from public.question_packs k, jsonb_array_elements(k.questions) as t(q)
    where k.id = p_pack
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
  -- Someone playing alone moves on when they're ready.
  perform private.save_match(p_session, v_state || '{"phase": "reveal"}', case when (v_state ->> 'solo')::boolean then 3600 else 5 end);
end;
$$;

-- A race: everyone has the same questions and one clock, and goes at their own
-- pace. Most right answers wins. The quicker last right answer breaks a tie.
create function private.race_done(p_state jsonb)
returns boolean
language sql immutable set search_path = ''
as $$
  select coalesce(bool_and((select count(*) from jsonb_object_keys(p_state -> 'answers' -> p.id)) >= jsonb_array_length(p_state -> 'questions')), true)
  from unnest(private.still_playing(p_state)) as p(id);
$$;

create function private.race_move(p_session public.game_sessions, p_user text, p_move jsonb)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_state jsonb := p_session.state;
  v_number text := coalesce(p_move ->> 'question', '');
  v_question jsonb;
  v_count integer;
begin
  if v_number !~ '^[0-9]$' or coalesce(p_move ->> 'choice', '') !~ '^[0-3]$' then raise exception 'That answer isn''t allowed.'; end if;
  v_question := v_state -> 'questions' -> v_number::integer;
  if v_question is null or (p_move ->> 'choice')::integer >= jsonb_array_length(v_question -> 'options') then
    raise exception 'That answer isn''t allowed.';
  end if;
  -- The first answer stands, so sending it twice is harmless.
  if v_state -> 'answers' -> p_user ? v_number then return; end if;

  v_state := jsonb_set(v_state, array['answers', p_user, v_number], p_move -> 'choice');
  if p_move -> 'choice' = v_question -> 'answer' then
    v_state := jsonb_set(v_state, array['scores', p_user], to_jsonb((v_state -> 'scores' ->> p_user)::integer + 1));
    v_state := jsonb_set(v_state, array['tiebreak', p_user], to_jsonb(round(extract(epoch from now() - p_session.started_at) * 1000)));
  end if;

  if private.race_done(v_state) then
    perform private.settle_match(p_session, v_state, 'complete');
  else
    -- Friends hear about it at halfway and at the end, not after every tap.
    select count(*) into v_count from jsonb_object_keys(v_state -> 'answers' -> p_user);
    perform private.save_match(p_session, v_state, null, v_count in (5, jsonb_array_length(v_state -> 'questions')));
  end if;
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
  if v_state ? 'race' then
    perform private.race_move(p_session, p_user, p_move);
    return;
  end if;
  if p_move ? 'next' then
    if (v_state ->> 'solo')::boolean and v_state ->> 'phase' = 'reveal' and p_move ->> 'round' = v_state ->> 'round' then
      perform private.quiz_tick(p_session);
    end if;
    return;
  end if;
  if coalesce(p_move ->> 'choice', '') !~ '^[0-3]$' or coalesce(p_move ->> 'round', '') !~ '^[0-9]$' then
    raise exception 'That answer isn''t allowed.';
  end if;
  -- An answer that arrives after the question closed simply doesn't count.
  if v_state ->> 'phase' <> 'question' or (p_move ->> 'round')::integer <> (v_state ->> 'round')::integer then return; end if;
  if v_state -> 'picks' ? p_user then return; end if;
  if (p_move ->> 'choice')::integer >= jsonb_array_length(v_state -> 'questions' -> (v_state ->> 'round')::integer -> 'options') then
    raise exception 'That answer isn''t allowed.';
  end if;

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
  if v_state ? 'race' then
    perform private.settle_match(p_session, v_state, 'timeout');
  elsif v_state ->> 'phase' = 'question' then
    perform private.quiz_reveal(p_session, v_state);
  elsif (v_state ->> 'round')::integer + 1 >= jsonb_array_length(v_state -> 'questions') then
    perform private.settle_match(p_session, v_state, 'complete');
  else
    perform private.save_match(p_session, v_state || jsonb_build_object(
      'phase', 'question', 'round', (v_state ->> 'round')::integer + 1, 'picks', '{}'::jsonb,
      'askedAt', round(extract(epoch from now()) * 1000)
    ), private.quiz_seconds(v_state));
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Memory Match, with a board size for each level. Solo games also have a limit
-- on moves.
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
  if coalesce(p_move ->> 'card', '') !~ '^[0-9]{1,2}$' then raise exception 'That card isn''t allowed.'; end if;
  v_card := (p_move ->> 'card')::integer;
  if v_card >= jsonb_array_length(v_state -> 'deck') then raise exception 'That card isn''t allowed.'; end if;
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
    elsif (v_state -> 'tiebreak' ->> p_user)::integer >= (v_state ->> 'limit')::integer then
      perform private.settle_match(p_session, v_state, 'moves');
    else
      perform private.save_match(p_session, v_state);
    end if;
  else
    -- "missed" keeps both cards visible to this player until their next flip.
    v_mine := v_mine || jsonb_build_object('open', null, 'missed', jsonb_build_array(v_open, v_card));
    v_state := jsonb_set(v_state, array['boards', p_user], v_mine);
    if (v_state -> 'tiebreak' ->> p_user)::integer >= (v_state ->> 'limit')::integer then
      perform private.settle_match(p_session, v_state, 'moves');
    else
      perform private.save_match(p_session, v_state, null, false);
    end if;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Starting a match and seeing it
-- ---------------------------------------------------------------------------

create or replace function private.new_match(p_room uuid, p_game text, out state jsonb, out seconds integer)
language plpgsql volatile set search_path = ''
as $$
declare
  v_option text := private.room_option(p_room);
  v_players text[];
  v_items integer[];
  v_level integer := private.room_level(p_room);
  v_settings jsonb := (select r.settings from public.rooms r where r.id = p_room);
  v_solo boolean := v_settings ? 'solo';
  v_questions jsonb;
  v_race integer := private.room_race(p_room);
begin
  if p_game = 'tic_tac_toe' then
    state := private.tic_tac_toe_start(p_room);
    seconds := 30;
    return;
  end if;

  select array_agg(m.user_id::text order by m.joined_at, m.user_id) into v_players
  from public.room_members m where m.room_id = p_room and m.left_at is null;

  state := jsonb_build_object(
    'level', v_level, 'solo', v_solo,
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
      'questions', private.quiz_questions_for(p_room, p_game, v_option, v_level)
    );
    seconds := 18;
  elsif p_game = 'custom_quiz' then
    v_questions := private.pack_questions_for(p_room, (v_settings ->> 'pack')::uuid);
    if v_questions is null then raise exception 'Those questions have been deleted. Start a new room with another set.'; end if;
    state := state || jsonb_build_object(
      'phase', 'question', 'round', 0, 'picks', '{}'::jsonb, 'seconds', v_option::integer,
      'askedAt', round(extract(epoch from now()) * 1000), 'questions', v_questions
    );
    seconds := v_option::integer + 3;
  elsif p_game = 'memory_match' then
    -- Numbers are positions in the theme's card list in memory-themes.ts.
    select array_agg(n) into v_items from (select n from generate_series(0, 15) n order by random() limit (private.memory_size(v_level)).pairs) x;
    state := state || jsonb_build_object(
      'phase', 'race',
      'limit', case when v_solo then (private.memory_size(v_level)).move_limit end,
      'deck', (select jsonb_agg(n order by random()) from unnest(v_items || v_items) n),
      'boards', (select jsonb_object_agg(id, '{"open": null, "missed": null, "found": []}'::jsonb) from unnest(v_players) id)
    );
    seconds := case when v_solo then 900 else 60 + 20 * (private.memory_size(v_level)).pairs end;
  else
    state := state || jsonb_build_object(
      'phase', 'race',
      'answer', (select w.word from private.word_answers w where w.level = v_level order by random() limit 1),
      'guesses', (select jsonb_object_agg(id, '[]'::jsonb) from unnest(v_players) id)
    );
    seconds := case when v_solo then 1800 else 240 end;
  end if;

  if v_race > 0 then
    state := state - 'round' - 'picks' - 'askedAt' - 'seconds' || jsonb_build_object(
      'phase', 'race', 'race', v_race,
      'answers', (select jsonb_object_agg(id, '{}'::jsonb) from unnest(v_players) id)
    );
    -- Time to count down before it begins.
    seconds := v_race + case when v_solo then 3 else 5 end;
  end if;
end;
$$;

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
    'level', v_state -> 'level', 'solo', coalesce(v_state -> 'solo', 'false'::jsonb), 'points', v_state -> 'points',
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
    from generate_series(0, jsonb_array_length(v_state -> 'deck') - 1) i
    where v_over
      or v_state -> 'boards' -> v_me -> 'found' @> to_jsonb(i)
      or v_state -> 'boards' -> v_me -> 'open' = to_jsonb(i)
      or v_state -> 'boards' -> v_me -> 'missed' @> to_jsonb(i);
    return v_view || jsonb_build_object(
      'theme', v_state -> 'option', 'cards', jsonb_array_length(v_state -> 'deck'),
      'faces', coalesce(v_visible, '{}'::jsonb),
      'board', v_state -> 'boards' -> v_me, 'moves', v_state -> 'tiebreak', 'limit', v_state -> 'limit'
    );

  elsif p_session.game_key = 'word_guess' then
    return v_view || jsonb_build_object(
      'guesses', v_state -> 'guesses' -> v_me,
      -- Rivals' colours are fun to watch. Their letters would give the word away.
      'rivals', (
        select coalesce(jsonb_object_agg(g.key, (select coalesce(jsonb_agg(x -> 'marks' order by n), '[]'::jsonb) from jsonb_array_elements(g.value) with ordinality as t(x, n))), '{}'::jsonb)
        from jsonb_each(v_state -> 'guesses') g where g.key <> v_me
      ),
      'answer', case when v_over or jsonb_array_length(v_state -> 'guesses' -> v_me) >= 6 then v_state -> 'answer' end
    );

  elsif v_state ? 'race' then
    return v_view || jsonb_build_object(
      'race', v_state -> 'race', 'rounds', jsonb_array_length(v_state -> 'questions'),
      'questions', (
        select jsonb_agg(case when v_over then q - 'id' else q - 'id' - 'answer' - 'fact' end order by n)
        from jsonb_array_elements(v_state -> 'questions') with ordinality as t(q, n)
      ),
      -- What I picked, and whether it was right.
      'mine', (
        select coalesce(jsonb_object_agg(a.key, jsonb_build_object('choice', a.value, 'right', a.value = v_state -> 'questions' -> a.key::integer -> 'answer')), '{}'::jsonb)
        from jsonb_each(v_state -> 'answers' -> v_me) a
      ),
      'progress', (select jsonb_object_agg(a.key, (select count(*) from jsonb_object_keys(a.value))) from jsonb_each(v_state -> 'answers') a)
    );

  else
    v_question := v_state -> 'questions' -> (v_state ->> 'round')::integer;
    return v_view || jsonb_build_object(
      'round', v_state -> 'round', 'rounds', jsonb_array_length(v_state -> 'questions'), 'seconds', private.quiz_seconds(v_state),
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
          select coalesce(jsonb_object_agg(p.id, p.display_name), '{}'::jsonb) from public.profiles p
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
-- Rooms
-- ---------------------------------------------------------------------------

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
  elsif v_state ? 'race' and private.race_done(v_state) then
    perform private.settle_match(p_session, v_state, 'complete');
  elsif p_session.game_key = 'word_guess' and private.word_done(v_state) then
    perform private.settle_match(p_session, v_state, 'complete');
  else
    perform private.save_match(p_session, v_state);
  end if;
end;
$$;

-- A solo game doesn't take up a player's place in a room, or the other way round.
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
      and not (r.settings ? 'solo')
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

  select * into v_room from public.rooms r where r.code = upper(trim(p_code))::bpchar and not (r.settings ? 'solo') for update;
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

create function private.new_room(p_user uuid, p_game text, p_settings jsonb)
returns uuid
language plpgsql set search_path = ''
as $$
declare
  v_code text;
  v_room uuid;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  for i in 1..10 loop
    select string_agg(substr(v_alphabet, (get_byte(b.bytes, n) % 32) + 1, 1), '' order by n)
    into v_code
    from (select extensions.gen_random_bytes(6) as bytes) b, generate_series(0, 5) as n;

    insert into public.rooms (code, host_user_id, selected_game, max_players, settings)
    select v_code, p_user, p_game, g.max_players, p_settings from private.game_rules(p_game) g
    on conflict (code) do nothing
    returning id into v_room;
    exit when v_room is not null;
  end loop;
  if v_room is null then raise exception 'We couldn''t make a room. Please try again.'; end if;
  insert into public.room_members (room_id, user_id, role) values (v_room, p_user, 'host');
  return v_room;
end;
$$;

create or replace function public.create_room(p_game text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_rules record;
  v_room uuid;
begin
  select * into v_rules from private.game_rules(p_game);
  if not found or p_game = 'custom_quiz' then
    raise exception 'That game can''t be played with friends yet.';
  end if;

  -- One player's requests queue here, so the limit can't be raced.
  perform 1 from public.profiles p where p.id = v_user for update;

  if (select count(*) from public.room_members m join public.rooms r on r.id = m.room_id and not (r.settings ? 'solo')
      where m.user_id = v_user and m.role = 'host' and m.joined_at > now() - interval '10 minutes') >= 10
  then
    raise exception 'You''ve made a lot of rooms. Please wait a few minutes.';
  end if;

  perform private.leave_other_rooms(v_user, null);

  v_room := private.new_room(v_user, p_game, '{}');
  return private.room_snapshot(v_room, v_user);
end;
$$;

-- A room that plays the caller's own questions.
create function public.create_pack_room(p_pack uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_room uuid;
begin
  if not exists (select 1 from public.question_packs k where k.id = p_pack and k.owner_id = v_user) then
    raise exception 'We can''t find those questions.';
  end if;
  -- Uses the same limits and tidying as any other room.
  v_room := (public.create_room('flag_rush') ->> 'id')::uuid;
  update public.rooms r set selected_game = 'custom_quiz', settings = jsonb_build_object('pack', p_pack) where r.id = v_room;
  return private.room_snapshot(v_room, v_user);
end;
$$;

create function public.set_room_level(p_code text, p_level integer)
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
  if not private.has_levels(v_room.selected_game) or coalesce(p_level, 0) not between 1 and 5 then raise exception 'That choice isn''t available.'; end if;
  if v_room.status = 'lobby' and private.room_level(v_room_id) <> p_level then
    update public.rooms r set settings = r.settings || jsonb_build_object('level', p_level) where r.id = v_room_id;
    perform private.bump_room(v_room_id);
  end if;
  return private.room_snapshot(v_room_id, v_user);
end;
$$;

create function public.set_room_race(p_code text, p_seconds integer)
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
  if not private.is_quiz(v_room.selected_game) or coalesce(p_seconds, -1) not in (0, 30, 60) then raise exception 'That choice isn''t available.'; end if;
  if v_room.status = 'lobby' and private.room_race(v_room_id) <> p_seconds then
    update public.rooms r set settings = r.settings || jsonb_build_object('race', p_seconds) where r.id = v_room_id;
    perform private.bump_room(v_room_id);
  end if;
  return private.room_snapshot(v_room_id, v_user);
end;
$$;

-- Starts a game alone. Each player has one hidden room, used again every time.
create function public.start_solo(p_game text, p_option text, p_level integer, p_race integer default 0)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
  v_room uuid;
  v_settings jsonb;
begin
  if not coalesce(private.has_levels(p_game), false) then raise exception 'That game can''t be played alone for points.'; end if;
  if coalesce(p_level, 0) not between 1 and 5 then raise exception 'That level isn''t available.'; end if;
  if p_option is not null and not coalesce(p_option = any(private.game_options(p_game)), false) then raise exception 'That choice isn''t available.'; end if;
  if coalesce(p_race, 0) not in (0, 30, 60) or (p_race > 0 and not private.is_quiz(p_game)) then raise exception 'That choice isn''t available.'; end if;
  v_settings := jsonb_strip_nulls(jsonb_build_object('solo', true, 'level', p_level, 'option', p_option, 'race', nullif(p_race, 0)));

  -- One player's requests queue here.
  perform 1 from public.profiles p where p.id = v_user for update;
  select r.id into v_room from public.rooms r where r.host_user_id = v_user and r.settings ? 'solo' order by r.created_at limit 1 for update;

  if v_room is null then
    v_room := private.new_room(v_user, p_game, v_settings);
  else
    if (select count(*) from public.game_sessions s where s.room_id = v_room and s.created_at > now() - interval '1 minute') >= 12 then
      raise exception 'That was quick! Wait a moment, then try again.';
    end if;
    update public.game_sessions s set status = 'abandoned', finished_at = now(), deadline_at = null where s.room_id = v_room and s.status = 'active';
    -- Older games are only needed to avoid repeating questions. Points are kept.
    delete from public.game_sessions s where s.room_id = v_room
      and s.id not in (select k.id from public.game_sessions k where k.room_id = v_room order by k.created_at desc limit 20);
    update public.room_members m set left_at = null, last_seen_at = now(), role = 'host' where m.room_id = v_room and m.user_id = v_user;
  end if;

  update public.rooms r
  set selected_game = p_game, settings = v_settings, status = 'active', started_at = now(), finished_at = null, expires_at = now() + interval '1 day'
  where r.id = v_room;
  insert into public.game_sessions (room_id, game_key, mode, status, state, started_at, deadline_at)
  select v_room, p_game, g.mode, 'active', n.state, now(), now() + make_interval(secs => n.seconds)
  from private.game_rules(p_game) g, private.new_match(v_room, p_game) n;
  perform private.bump_room(v_room);
  return private.room_snapshot(v_room, v_user);
end;
$$;

-- ---------------------------------------------------------------------------
-- Leaderboards
-- ---------------------------------------------------------------------------

-- Leaderboards are seen by everyone, children included. Nicknames with contact
-- details or rude words are swapped for something neutral.
create function private.public_name(p_name text)
returns text
language sql immutable set search_path = ''
as $$
  select case
    when p_name ~ '([0-9][^a-zA-Z]*){7,}' or p_name ~* '@|https?:|www\.|\.com|whatsapp|telegram|snapchat' then 'Mystery player'
    when translate(lower(p_name), '013457@$!', 'oieastasi') ~ 'fuck|bitch|nigger|nigga|faggot|pussy|porn|asshole|whore|hitler' then 'Mystery player'
    when translate(lower(p_name), '013457@$!', 'oieastasi') ~ '\m(shit|cunt|dick|cock|sex|sexy|rape|rapist|penis|vagina|slut|nazi|ashawo|olosho|mumu)\M' then 'Mystery player'
    else p_name
  end;
$$;

-- The top 50 for one game, or for all of them when p_game is null.
create function public.get_leaderboard(p_game text default null, p_period text default 'week')
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with totals as (
    select l.user_id, sum(l.points)::integer as points, max(l.created_at) as reached
    from public.point_ledger l
    where (p_game is null or l.game_key = p_game)
      and (p_period = 'all' or l.created_at >= private.period_start('week'))
    group by l.user_id
    having sum(l.points) > 0
  ), ranked as (
    select t.*, p.display_name, p.avatar, rank() over (order by t.points desc) as place,
           row_number() over (order by t.points desc, t.reached, t.user_id) as n
    from totals t join public.profiles p on p.id = t.user_id
    where p.leaderboard_visible and p.username is not null
  )
  select jsonb_build_object(
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'place', r.place, 'name', private.public_name(r.display_name), 'avatar', r.avatar, 'points', r.points,
        'isMe', r.user_id is not distinct from (select auth.uid())
      ) order by r.n) from ranked r where r.n <= 50
    ), '[]'::jsonb),
    'me', (select jsonb_build_object('place', r.place, 'points', r.points) from ranked r where r.user_id = (select auth.uid())),
    'players', (select count(*) from ranked)
  );
$$;

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function
  public.save_pack(uuid, text, jsonb), public.create_pack_room(uuid), public.set_room_level(text, integer),
  public.set_room_race(text, integer), public.start_solo(text, text, integer, integer), public.get_leaderboard(text, text)
from public, anon;
grant execute on function
  public.save_pack(uuid, text, jsonb), public.create_pack_room(uuid), public.set_room_level(text, integer),
  public.set_room_race(text, integer), public.start_solo(text, text, integer, integer), public.get_leaderboard(text, text)
to authenticated;
-- Guests can look at the leaderboards too.
grant execute on function public.get_leaderboard(text, text) to anon;
