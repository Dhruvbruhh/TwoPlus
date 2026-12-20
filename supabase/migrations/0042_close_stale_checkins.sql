-- TwoPlus - 0042_close_stale_checkins
--
-- attendance_open_checkin_idx allows one open visit per member, ever. Most
-- desks never check people out, so a member left open yesterday was refused
-- at the door today ("already has an open check-in"), on both the direct
-- insert and record_attendance (which only de-duplicates within 3 hours).
--
-- Before a new check-in, close that member's open visits that started more
-- than 3 hours earlier. They get check_out = check_in: the real leaving time is
-- unknown, and the app shows an equal pair as "Not checked out" rather than
-- inventing a duration. A visit opened within 3 hours still blocks a second
-- check-in, so a double tap at the desk stays a no-op.
--
-- Re-runnable.

create or replace function public.close_stale_checkins()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.attendance a
     set check_out = a.check_in
   where a.member_id = new.member_id
     and a.organization_id = new.organization_id
     and a.check_out is null
     and a.check_in < coalesce(new.check_in, now()) - interval '3 hours';
  return new;
end;
$$;

revoke execute on function public.close_stale_checkins() from public, anon, authenticated;

drop trigger if exists attendance_close_stale on public.attendance;
create trigger attendance_close_stale
  before insert on public.attendance
  for each row execute function public.close_stale_checkins();
