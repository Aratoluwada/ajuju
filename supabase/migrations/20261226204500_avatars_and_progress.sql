-- The new design: a cartoon avatar for every player, and stickers and totals
-- that follow them between devices.

-- Which of the drawings in public/art/avatars the player picked.
alter table public.profiles add column if not exists avatar smallint not null default 0
  constraint profiles_avatar_check check (avatar between 0 and 8);

-- Stickers, games played and personal bests. The app writes this itself, so it
-- is only for the player's own enjoyment. Never use it for points or rankings:
-- those come from game_results and point_ledger, which players can't write to.
alter table public.profiles add column if not exists progress jsonb not null default '{}'::jsonb
  constraint profiles_progress_check check (jsonb_typeof(progress) = 'object' and pg_column_size(progress) < 8192);

-- Rooms and matches now include everyone's avatar.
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

revoke all on all functions in schema private from public, anon, authenticated;
