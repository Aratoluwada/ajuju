-- Keep the trusted room entry points callable only by signed-in players.
-- These SECURITY DEFINER functions perform the membership and ownership checks
-- inside their bodies; authenticated access is required by the RLS policies
-- and by the room creation/join RPCs.

revoke all on function public.create_room(smallint) from public, anon;
revoke all on function public.join_room(text) from public, anon;
revoke all on function public.is_room_member(uuid) from public, anon;
revoke all on function public.is_accepted_friend(uuid) from public, anon;

grant execute on function public.create_room(smallint) to authenticated;
grant execute on function public.join_room(text) to authenticated;
grant execute on function public.is_room_member(uuid) to authenticated;
grant execute on function public.is_accepted_friend(uuid) to authenticated;
