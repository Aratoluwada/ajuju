-- Player reports, an error log and an admin page to deal with both.
--
-- Admins are listed in private.admins. Players can't see or change that table,
-- and no account is named here because this repository is public.

create table private.admins (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table private.admins enable row level security;

create function private.is_admin()
returns boolean
language sql stable set search_path = ''
as $$ select exists (select 1 from private.admins a where a.user_id = (select auth.uid())); $$;

create function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$ select private.is_admin(); $$;

-- ---------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------

-- Reports now go through report_player, which limits them.
drop policy "reports_insert_reporter" on public.player_reports;
revoke insert, update, delete on public.player_reports from anon, authenticated;
create index player_reports_reported_idx on public.player_reports (reported_user_id, status);

create function public.report_player(p_user uuid, p_reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := private.require_player();
begin
  if p_user = v_user then raise exception 'You can''t report yourself.'; end if;
  if p_reason is null or p_reason not in ('inappropriate_name', 'harassment', 'cheating', 'other') then raise exception 'Pick a reason from the list.'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_user) then raise exception 'We can''t find that player.'; end if;

  -- One player's requests queue here.
  perform 1 from public.profiles p where p.id = v_user for update;
  -- Reporting the same thing again within a month adds nothing.
  if exists (
    select 1 from public.player_reports r
    where r.reporter_id = v_user and r.reported_user_id = p_user and r.reason = p_reason and r.created_at > now() - interval '30 days'
  ) then return; end if;
  if (select count(*) from public.player_reports r where r.reporter_id = v_user and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'You''ve sent a lot of reports today. Try again tomorrow.';
  end if;
  insert into public.player_reports (reporter_id, reported_user_id, reason) values (v_user, p_user, p_reason);
end;
$$;

-- What everyone else sees. A name reported by three different players is hidden
-- until an admin has looked at it.
create function private.shown_name(p_user uuid, p_name text)
returns text
language sql stable set search_path = ''
as $$
  select case
    when (select count(distinct r.reporter_id) from public.player_reports r
          where r.reported_user_id = p_user and r.reason = 'inappropriate_name' and r.status = 'open') >= 3 then 'Mystery player'
    else private.public_name(p_name)
  end;
$$;

-- As before, but signed-in players also get an id for each row, to report it.
create or replace function public.get_leaderboard(p_game text default null, p_period text default 'week')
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
        'id', case when (select auth.uid()) is not null then r.user_id end,
        'place', r.place, 'name', private.shown_name(r.user_id, r.display_name), 'avatar', r.avatar, 'points', r.points,
        'isMe', r.user_id is not distinct from (select auth.uid())
      ) order by r.n) from ranked r where r.n <= 50
    ), '[]'::jsonb),
    'me', (select jsonb_build_object('place', r.place, 'points', r.points) from ranked r where r.user_id = (select auth.uid())),
    'players', (select count(*) from ranked)
  );
$$;

-- ---------------------------------------------------------------------------
-- Errors. Nothing here says who was playing.
-- ---------------------------------------------------------------------------

create table private.app_errors (
  -- The same error on the same page is counted, not stored again.
  fingerprint text primary key,
  message text not null,
  page text not null,
  browser text not null,
  times integer not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
alter table private.app_errors enable row level security;

create function public.log_error(p_message text, p_page text, p_browser text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_message text := left(btrim(coalesce(p_message, '')), 300);
  v_page text := left(btrim(coalesce(p_page, '')), 100);
  v_key text := md5(v_message || '|' || v_page);
begin
  if v_message = '' then return; end if;
  update private.app_errors e set times = e.times + 1, last_seen = now(), browser = left(coalesce(p_browser, ''), 60) where e.fingerprint = v_key;
  if found then return; end if;
  delete from private.app_errors e where e.last_seen < now() - interval '90 days';
  -- Anyone can call this, so it can only ever fill a small table.
  if (select count(*) from private.app_errors) >= 300 then return; end if;
  insert into private.app_errors (fingerprint, message, page, browser)
  values (v_key, v_message, v_page, left(coalesce(p_browser, ''), 60))
  on conflict (fingerprint) do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- The admin page
-- ---------------------------------------------------------------------------

-- Null for everyone who isn't an admin.
create function public.admin_overview()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then return null; end if;
  return jsonb_build_object(
    'players', (select count(*) from public.profiles p where p.username is not null),
    'newPlayers', (select count(*) from public.profiles p where p.username is not null and p.created_at > now() - interval '7 days'),
    'games', (select count(*) from public.game_sessions s where s.created_at > now() - interval '7 days' and s.status = 'finished'),
    'reports', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.reporters desc, x.latest desc) from (
        select p.id, p.display_name as name, p.username, p.avatar,
               count(distinct r.reporter_id) as reporters, max(r.created_at) as latest,
               jsonb_agg(distinct r.reason) as reasons
        from public.player_reports r join public.profiles p on p.id = r.reported_user_id
        where r.status = 'open'
        group by p.id
        order by 5 desc, 6 desc limit 100
      ) x
    ), '[]'::jsonb),
    'errors', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.fingerprint, 'message', e.message, 'page', e.page, 'browser', e.browser, 'times', e.times, 'lastSeen', e.last_seen) order by e.last_seen desc)
      from (select * from private.app_errors order by last_seen desc limit 50) e
    ), '[]'::jsonb)
  );
end;
$$;

-- Closes every open report about a player, after giving them a plain nickname
-- if p_reset_name is true.
create function public.admin_close_reports(p_user uuid, p_reset_name boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_admin() then raise exception 'Only an admin can do this.'; end if;
  if p_reset_name then
    update public.profiles p set display_name = 'Player-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5)) where p.id = p_user;
  end if;
  update public.player_reports r set status = case when p_reset_name then 'resolved' else 'dismissed' end
  where r.reported_user_id = p_user and r.status = 'open';
  return public.admin_overview();
end;
$$;

create function public.admin_clear_error(p_id text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_admin() then raise exception 'Only an admin can do this.'; end if;
  delete from private.app_errors e where e.fingerprint = p_id;
  return public.admin_overview();
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------

revoke all on private.admins, private.app_errors from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function
  public.is_admin(), public.report_player(uuid, text), public.log_error(text, text, text), public.admin_overview(),
  public.admin_close_reports(uuid, boolean), public.admin_clear_error(text)
from public, anon;
grant execute on function
  public.is_admin(), public.report_player(uuid, text), public.admin_overview(),
  public.admin_close_reports(uuid, boolean), public.admin_clear_error(text)
to authenticated;
grant execute on function public.log_error(text, text, text) to anon, authenticated;
