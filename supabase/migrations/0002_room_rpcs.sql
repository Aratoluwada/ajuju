-- Trusted room creation/joining RPCs.
-- These functions run with the migration owner and are the only client entry points
-- for creating a room or adding a player to one.

create or replace function public.create_room(p_max_players smallint default 2)
returns table (room_id uuid, room_code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  candidate_code text;
  created_room_id uuid;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  attempt integer;
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_max_players < 2 or p_max_players > 8 then
    raise exception 'Room capacity must be between 2 and 8' using errcode = '22023';
  end if;

  for attempt in 1..10 loop
    select string_agg(
      substr(alphabet, (get_byte(gen_random_bytes(6), position - 1) % length(alphabet)) + 1, 1),
      '' order by position
    )
    into candidate_code
    from generate_series(1, 6) as positions(position);

    insert into public.rooms (code, host_user_id, max_players)
    values (candidate_code, current_user_id, p_max_players)
    on conflict (code) do nothing
    returning id into created_room_id;

    exit when created_room_id is not null;
  end loop;

  if created_room_id is null then
    raise exception 'Could not allocate a room code. Please retry.' using errcode = '54000';
  end if;

  insert into public.room_members (room_id, user_id, role)
  values (created_room_id, current_user_id, 'host');

  return query select created_room_id, candidate_code;
end;
$$;

create or replace function public.join_room(p_code text)
returns table (room_id uuid, room_code text, room_state public.room_status)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  target_room public.rooms%rowtype;
  existing_member public.room_members%rowtype;
  current_member_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_code is null or length(trim(p_code)) <> 6 then
    raise exception 'Enter a valid six-character room code' using errcode = '22023';
  end if;

  select *
  into target_room
  from public.rooms r
  where r.code = upper(trim(p_code))
  for update;

  if target_room.id is null then
    raise exception 'Room not found' using errcode = 'P0002';
  end if;

  select *
  into existing_member
  from public.room_members rm
  where rm.room_id = target_room.id
    and rm.user_id = current_user_id;

  if existing_member.room_id is not null then
    if existing_member.left_at is null then
      return query select target_room.id, target_room.code::text, target_room.status;
      return;
    end if;

    if existing_member.reconnect_until is not null
      and existing_member.reconnect_until >= now()
      and target_room.status = 'active'
    then
      update public.room_members
      set left_at = null, reconnect_until = null
      where room_id = target_room.id and user_id = current_user_id;

      return query select target_room.id, target_room.code::text, target_room.status;
      return;
    end if;

    raise exception 'Your reconnect window has expired' using errcode = '55000';
  end if;

  if target_room.status <> 'lobby' or target_room.expires_at <= now() then
    raise exception 'This room is no longer accepting players' using errcode = '55000';
  end if;

  select count(*)
  into current_member_count
  from public.room_members rm
  where rm.room_id = target_room.id
    and rm.left_at is null;

  if current_member_count >= target_room.max_players then
    raise exception 'This room is full' using errcode = '54000';
  end if;

  if exists (
    select 1
    from public.room_members rm
    join public.player_blocks b
      on (b.blocker_id = current_user_id and b.blocked_id = rm.user_id)
      or (b.blocker_id = rm.user_id and b.blocked_id = current_user_id)
    where rm.room_id = target_room.id
      and rm.left_at is null
  ) then
    raise exception 'You cannot join this room' using errcode = '42501';
  end if;

  insert into public.room_members (room_id, user_id, role)
  values (target_room.id, current_user_id, 'player');

  return query select target_room.id, target_room.code::text, target_room.status;
end;
$$;

revoke all on function public.create_room(smallint) from public;
revoke all on function public.join_room(text) from public;
grant execute on function public.create_room(smallint) to authenticated;
grant execute on function public.join_room(text) to authenticated;
