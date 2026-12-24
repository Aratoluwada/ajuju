-- Stage 1: account management.

-- 1. Record the grants that were applied by hand to the hosted database on
--    24 December 2026. Running them again is harmless. RLS still filters rows.
grant select, update on table public.profiles to authenticated;
grant select on table public.room_members to authenticated;

-- 2. Let a host delete their account without deleting the room, which would
--    also delete the other players' results.
alter table public.rooms alter column host_user_id drop not null;
alter table public.rooms drop constraint if exists rooms_host_user_id_fkey;
alter table public.rooms
  add constraint rooms_host_user_id_fkey
  foreign key (host_user_id) references public.profiles(id) on delete set null;

-- 3. Let signed-in players delete their own account, and nobody else's.
--    Removing the auth user also removes the profile and everything tied to it.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  delete from auth.users where id = current_user_id;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
