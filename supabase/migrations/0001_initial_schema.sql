-- Ajuju Phase 1 foundation
-- Competitive writes are intentionally server-only. Clients read only room-safe data.

create extension if not exists pgcrypto;

create type public.friendship_status as enum ('pending', 'accepted');
create type public.room_status as enum ('lobby', 'active', 'finished', 'expired');
create type public.room_member_role as enum ('host', 'player');
create type public.game_session_status as enum ('waiting', 'active', 'finished', 'abandoned');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text,
  display_name text not null,
  avatar_url text,
  country_code char(2),
  leaderboard_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (
    username is null or username ~ '^[a-zA-Z0-9_]{3,20}$'
  ),
  constraint profiles_country_code_format check (
    country_code is null or country_code ~ '^[A-Z]{2}$'
  )
);

create unique index profiles_username_lower_unique
  on public.profiles (lower(username))
  where username is not null;

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  status public.friendship_status not null default 'pending',
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  constraint friendships_not_self check (user_id <> friend_id),
  constraint friendships_pair_unique unique (user_id, friend_id)
);

create index friendships_friend_status_idx
  on public.friendships (friend_id, status);

create table public.player_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint player_blocks_not_self check (blocker_id <> blocked_id)
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code char(6) not null unique,
  host_user_id uuid not null references public.profiles(id),
  status public.room_status not null default 'lobby',
  selected_game text,
  settings jsonb not null default '{}'::jsonb,
  invite_token_hash text,
  max_players smallint not null default 2,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  constraint rooms_code_format check (code ~ '^[A-Z0-9]{6}$'),
  constraint rooms_max_players check (max_players between 2 and 8),
  constraint rooms_settings_object check (jsonb_typeof(settings) = 'object')
);

create index rooms_status_expiry_idx on public.rooms (status, expires_at);
create index rooms_host_created_idx on public.rooms (host_user_id, created_at desc);

create table public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.room_member_role not null default 'player',
  is_ready boolean not null default false,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  reconnect_until timestamptz,
  primary key (room_id, user_id)
);

create index room_members_user_joined_idx
  on public.room_members (user_id, joined_at desc);

create table public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  game_key text not null,
  mode text not null check (mode in ('turn', 'race', 'live', 'knockout')),
  status public.game_session_status not null default 'waiting',
  state_version bigint not null default 0,
  -- Full authoritative state is server-only. Do not expose hidden answers or seeds.
  state jsonb not null default '{}'::jsonb,
  config jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  deadline_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  constraint game_sessions_state_object check (jsonb_typeof(state) = 'object'),
  constraint game_sessions_config_object check (jsonb_typeof(config) = 'object')
);

create index game_sessions_room_created_idx
  on public.game_sessions (room_id, created_at desc);

create table public.room_events (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms(id) on delete cascade,
  session_id uuid references public.game_sessions(id) on delete cascade,
  sequence bigint not null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint room_events_payload_object check (jsonb_typeof(payload) = 'object'),
  constraint room_events_sequence_unique unique (room_id, sequence)
);

create index room_events_room_sequence_idx
  on public.room_events (room_id, sequence desc);

create table public.game_results (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  placement smallint not null check (placement >= 1),
  game_score integer not null default 0,
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  is_valid boolean not null default true,
  completed_at timestamptz not null default now(),
  constraint game_results_player_once unique (session_id, user_id)
);

create index game_results_user_completed_idx
  on public.game_results (user_id, completed_at desc);
create index game_results_game_lookup_idx
  on public.game_results (room_id, completed_at desc);

create table public.point_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete set null,
  result_id uuid references public.game_results(id) on delete set null,
  points integer not null,
  reason text not null,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create index point_ledger_user_created_idx
  on public.point_ledger (user_id, created_at desc);

create table public.room_reactions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction_key text not null check (
    reaction_key in ('👏', '🔥', '😂', '😮', '😢', '💀', '❤️')
  ),
  created_at timestamptz not null default now()
);

create index room_reactions_room_created_idx
  on public.room_reactions (room_id, created_at desc);

create table public.player_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_user_id uuid references public.profiles(id) on delete set null,
  room_id uuid references public.rooms(id) on delete set null,
  reason text not null check (
    reason in ('inappropriate_name', 'harassment', 'cheating', 'other')
  ),
  details text,
  status text not null default 'open' check (
    status in ('open', 'reviewing', 'resolved', 'dismissed')
  ),
  created_at timestamptz not null default now(),
  constraint player_reports_not_self check (
    reported_user_id is null or reporter_id <> reported_user_id
  )
);

create index player_reports_status_created_idx
  on public.player_reports (status, created_at);

-- Profiles are created without copying email, phone, or other auth PII into the public profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, 'Player' || '-' || upper(substr(replace(new.id::text, '-', ''), 1, 5)))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

-- SECURITY DEFINER helpers avoid recursive RLS evaluation on room membership.
create or replace function public.is_room_member(target_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.room_members rm
    where rm.room_id = target_room_id
      and rm.user_id = (select auth.uid())
      and rm.left_at is null
  );
$$;

create or replace function public.is_accepted_friend(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.friendships f
    where f.status = 'accepted'
      and (
        (f.user_id = (select auth.uid()) and f.friend_id = target_user_id)
        or (f.friend_id = (select auth.uid()) and f.user_id = target_user_id)
      )
  );
$$;

revoke all on function public.is_room_member(uuid) from public;
revoke all on function public.is_accepted_friend(uuid) from public;
grant execute on function public.is_room_member(uuid) to authenticated;
grant execute on function public.is_accepted_friend(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.player_blocks enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.game_sessions enable row level security;
alter table public.room_events enable row level security;
alter table public.game_results enable row level security;
alter table public.point_ledger enable row level security;
alter table public.room_reactions enable row level security;
alter table public.player_reports enable row level security;

-- Profile visibility is limited to self, accepted friends, and current room members.
create policy "profiles_select_visible"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or public.is_accepted_friend(id)
    or exists (
      select 1
      from public.room_members mine
      join public.room_members theirs on theirs.room_id = mine.room_id
      where mine.user_id = (select auth.uid())
        and mine.left_at is null
        and theirs.user_id = profiles.id
        and theirs.left_at is null
    )
  );

create policy "profiles_update_self"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "friendships_select_participant"
  on public.friendships for select to authenticated
  using (user_id = (select auth.uid()) or friend_id = (select auth.uid()));

create policy "friendships_request_self"
  on public.friendships for insert to authenticated
  with check (user_id = (select auth.uid()) and user_id <> friend_id);

create policy "friendships_accept_receiver"
  on public.friendships for update to authenticated
  using (friend_id = (select auth.uid()) and status = 'pending')
  with check (friend_id = (select auth.uid()) and status = 'accepted');

create policy "blocks_select_blocker"
  on public.player_blocks for select to authenticated
  using (blocker_id = (select auth.uid()));

create policy "blocks_insert_blocker"
  on public.player_blocks for insert to authenticated
  with check (blocker_id = (select auth.uid()) and blocker_id <> blocked_id);

create policy "blocks_delete_blocker"
  on public.player_blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

create policy "rooms_select_members"
  on public.rooms for select to authenticated
  using (public.is_room_member(id));

create policy "room_members_select_room"
  on public.room_members for select to authenticated
  using (public.is_room_member(room_id));

-- Full game state, results, and points are deliberately not directly readable or writable
-- from client sessions. Trusted functions will expose only player-safe snapshots.
create policy "room_events_select_members"
  on public.room_events for select to authenticated
  using (public.is_room_member(room_id));

create policy "reactions_select_room_members"
  on public.room_reactions for select to authenticated
  using (public.is_room_member(room_id));

create policy "reports_select_reporter"
  on public.player_reports for select to authenticated
  using (reporter_id = (select auth.uid()));

create policy "reports_insert_reporter"
  on public.player_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and (reported_user_id is null or reported_user_id <> (select auth.uid()))
  );

-- No client policies are defined for game_sessions, game_results, or point_ledger.
-- Their mutations and reads must go through trusted server operations.
