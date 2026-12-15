-- 0037 - the waitlist works from the front desk too
--
-- 0028 moved the next waiting member up only when a member cancelled their own
-- seat. Staff cancel by updating class_bookings directly, so the seat stayed
-- empty and anyone could take it ahead of the queue. Promotion now lives in a
-- trigger, so every cancellation runs it, and cancel_class_booking only cancels.
--
-- Staff can also add a member who asked at the desk, and members can see their
-- place in the queue.
--
-- Depends on 0028 and 0033. Re-runnable.

-- Set when staff added the row. Such a member may have no sign-in, which 0033
-- otherwise treats as "no longer linked" and skips.
alter table public.class_waitlist add column if not exists added_by uuid;

-- ---------------------------------------------------------------------------
-- Fill free seats from the queue, oldest first
-- ---------------------------------------------------------------------------
create or replace function public.promote_class_waitlist(p_class_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_class  public.classes%rowtype;
  v_next   public.class_waitlist;
  v_booked integer;
begin
  -- Same lock as book_class, so the seat count cannot race a booking.
  select * into v_class from public.classes c where c.id = p_class_id for update;
  if not found or v_class.status <> 'scheduled' or v_class.starts_at <= now() then
    return;
  end if;

  loop
    select count(*) into v_booked
      from public.class_bookings b
     where b.class_id = p_class_id and b.status = 'booked';
    exit when v_booked >= v_class.capacity;

    select * into v_next
      from public.class_waitlist w
     where w.class_id = p_class_id
       and exists (
         select 1 from public.members m
          where m.id = w.member_id
            and m.status = 'active'
            and (m.user_id is not null or w.added_by is not null)
       )
     order by w.created_at, w.id
     limit 1;
    exit when not found;

    delete from public.class_waitlist w where w.id = v_next.id;
    insert into public.class_bookings (organization_id, class_id, member_id, status)
    values (v_next.organization_id, p_class_id, v_next.member_id, 'booked')
    on conflict (class_id, member_id) do update set status = 'booked';
  end loop;
end;
$$;

revoke all on function public.promote_class_waitlist(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Every booking change keeps the queue right
-- ---------------------------------------------------------------------------
create or replace function public.sync_class_waitlist()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'booked' then
    -- A member with a seat is not waiting for one.
    delete from public.class_waitlist w
     where w.class_id = new.class_id and w.member_id = new.member_id;
  elsif new.status = 'cancelled' and tg_op = 'UPDATE' and old.status <> 'cancelled' then
    perform public.promote_class_waitlist(new.class_id);
  end if;
  return null;
end;
$$;

revoke all on function public.sync_class_waitlist() from public, anon, authenticated;

drop trigger if exists class_bookings_waitlist on public.class_bookings;
create trigger class_bookings_waitlist
  after insert or update of status on public.class_bookings
  for each row execute function public.sync_class_waitlist();

-- ---------------------------------------------------------------------------
-- cancel_class_booking - own booking only; the trigger does the promotion
-- ---------------------------------------------------------------------------
create or replace function public.cancel_class_booking(p_class_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  -- Class first, then booking: the order book_class locks in.
  perform 1 from public.classes c where c.id = p_class_id for update;

  update public.class_bookings b
     set status = 'cancelled'
   where b.class_id = p_class_id
     and b.status = 'booked'
     and exists (
       select 1 from public.members m
        where m.id = b.member_id and m.user_id = v_uid
     );

  if not found then
    raise exception 'No booking to cancel' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.cancel_class_booking(uuid) from public, anon;
grant execute on function public.cancel_class_booking(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- add_to_class_waitlist - staff add a member of their own gym to a full class
-- ---------------------------------------------------------------------------
create or replace function public.add_to_class_waitlist(p_class_id uuid, p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_class  public.classes%rowtype;
  v_booked integer;
begin
  select * into v_class from public.classes c where c.id = p_class_id for update;

  -- One message for "missing" and "another gym", so neither can be probed.
  if not found or not coalesce(
    public.org_has_role(v_class.organization_id, 'owner', 'manager', 'receptionist', 'trainer'), false
  ) then
    raise exception 'You do not have permission to change that waitlist' using errcode = '42501';
  end if;
  if v_class.status <> 'scheduled' or v_class.starts_at <= now() then
    raise exception 'That class is not open for booking' using errcode = '22000';
  end if;
  if not exists (
    select 1 from public.members m
     where m.id = p_member_id
       and m.organization_id = v_class.organization_id
       and m.status = 'active'
  ) then
    raise exception 'Pick an active member of this gym' using errcode = '22000';
  end if;
  if exists (
    select 1 from public.class_bookings b
     where b.class_id = p_class_id and b.member_id = p_member_id and b.status <> 'cancelled'
  ) then
    raise exception 'That member already has a seat' using errcode = '22000';
  end if;

  select count(*) into v_booked
    from public.class_bookings b
   where b.class_id = p_class_id and b.status = 'booked';
  if v_booked < v_class.capacity then
    raise exception 'That class still has seats' using errcode = '22000';
  end if;

  insert into public.class_waitlist (organization_id, class_id, member_id, added_by)
  values (v_class.organization_id, p_class_id, p_member_id, auth.uid())
  on conflict (class_id, member_id) do nothing;
end;
$$;

revoke all on function public.add_to_class_waitlist(uuid, uuid) from public, anon;
grant execute on function public.add_to_class_waitlist(uuid, uuid) to authenticated;

-- Staff may take someone off the queue. There is still no insert or update
-- policy, so nobody can write themselves a better place.
drop policy if exists "waitlist delete staff" on public.class_waitlist;
create policy "waitlist delete staff" on public.class_waitlist
  for delete using (
    public.org_has_role(organization_id, 'owner', 'manager', 'receptionist', 'trainer')
  );

-- ---------------------------------------------------------------------------
-- my_class_waitlist - the caller's own places, as numbers, never names
-- ---------------------------------------------------------------------------
create or replace function public.my_class_waitlist()
returns table (class_id uuid, place integer)
language sql
security definer
set search_path = public, pg_temp
stable
as $$
  select w.class_id,
         (select count(*)::integer from public.class_waitlist a
           where a.class_id = w.class_id and (a.created_at, a.id) <= (w.created_at, w.id))
    from public.class_waitlist w
    join public.members m on m.id = w.member_id
   where m.user_id = auth.uid();
$$;

revoke all on function public.my_class_waitlist() from public, anon;
grant execute on function public.my_class_waitlist() to authenticated;
