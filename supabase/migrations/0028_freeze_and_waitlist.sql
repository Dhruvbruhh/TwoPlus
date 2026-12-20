-- 0028 — membership freeze/resume and class waitlist
--
-- A freeze is a paused membership: the member stops training, the days spent
-- frozen are added back to end_date on resume. A waitlist is the fallback when
-- book_class() refuses a full class: cancelling a booking hands the freed seat
-- to the earliest waitlisted member inside the same locked transaction.
--
-- All date arithmetic uses the gym's local calendar, not the server's UTC date:
-- a freeze started at 03:00 IST must count as that day for the member.
--
-- Writes go through SECURITY DEFINER functions only. Neither new table has a
-- write policy, so a client cannot insert a freeze or a waitlist row directly.

-- ---------------------------------------------------------------------------
-- membership_freezes
-- ---------------------------------------------------------------------------
create table if not exists public.membership_freezes (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  membership_id   uuid not null references public.member_memberships(id) on delete cascade,
  member_id       uuid not null,
  frozen_on       date not null,
  resumed_on      date,
  reason          text check (reason is null or char_length(reason) <= 300),
  created_by      uuid,
  created_at      timestamptz default now()
);

-- One open freeze per membership. A resumed freeze stays as history.
create unique index if not exists membership_freezes_one_open_idx
  on public.membership_freezes (membership_id)
  where resumed_on is null;

create index if not exists membership_freezes_org_idx
  on public.membership_freezes (organization_id, created_at desc);

alter table public.membership_freezes enable row level security;

drop policy if exists "freezes read staff" on public.membership_freezes;
create policy "freezes read staff" on public.membership_freezes
  for select using (
    public.org_has_role(organization_id, 'owner', 'manager', 'receptionist')
  );

drop policy if exists "freezes read own" on public.membership_freezes;
create policy "freezes read own" on public.membership_freezes
  for select using (
    exists (
      select 1 from public.members m
      where m.id = membership_freezes.member_id
        and m.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- freeze_membership — pause an active membership from today
-- ---------------------------------------------------------------------------
create or replace function public.freeze_membership(
  p_membership_id uuid,
  p_reason text default null
)
returns public.membership_freezes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row    public.member_memberships;
  v_freeze public.membership_freezes;
  v_today  date;
begin
  select * into v_row
  from public.member_memberships mm
  where mm.id = p_membership_id
  for update;

  if not found then
    raise exception 'That membership does not exist' using errcode = 'P0002';
  end if;

  if not public.org_has_role(v_row.organization_id, 'owner', 'manager', 'receptionist') then
    raise exception 'You do not have permission to freeze memberships' using errcode = '42501';
  end if;

  if v_row.status <> 'active' then
    raise exception 'Only an active membership can be frozen' using errcode = '22000';
  end if;

  if exists (
    select 1 from public.membership_freezes f
    where f.membership_id = p_membership_id
      and f.resumed_on is null
  ) then
    raise exception 'That membership is already frozen' using errcode = '22000';
  end if;

  select (now() at time zone coalesce(o.timezone, 'Asia/Kolkata'))::date into v_today
  from public.organizations o
  where o.id = v_row.organization_id;

  insert into public.membership_freezes (
    organization_id, membership_id, member_id, frozen_on, reason, created_by
  ) values (
    v_row.organization_id, p_membership_id, v_row.member_id, v_today,
    nullif(trim(p_reason), ''), auth.uid()
  )
  returning * into v_freeze;

  update public.member_memberships
     set status = 'frozen'
   where id = p_membership_id;

  return v_freeze;
end;
$$;

revoke execute on function public.freeze_membership(uuid, text) from public, anon;
grant execute on function public.freeze_membership(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- resume_membership — push end_date out by the days spent frozen
-- ---------------------------------------------------------------------------
create or replace function public.resume_membership(p_membership_id uuid)
returns public.member_memberships
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row    public.member_memberships;
  v_freeze public.membership_freezes;
  v_today  date;
  v_days   integer;
begin
  select * into v_row
  from public.member_memberships mm
  where mm.id = p_membership_id
  for update;

  if not found then
    raise exception 'That membership does not exist' using errcode = 'P0002';
  end if;

  if not public.org_has_role(v_row.organization_id, 'owner', 'manager', 'receptionist') then
    raise exception 'You do not have permission to resume memberships' using errcode = '42501';
  end if;

  select * into v_freeze
  from public.membership_freezes f
  where f.membership_id = p_membership_id
    and f.resumed_on is null;

  if not found then
    raise exception 'That membership is not frozen' using errcode = '22000';
  end if;

  select (now() at time zone coalesce(o.timezone, 'Asia/Kolkata'))::date into v_today
  from public.organizations o
  where o.id = v_row.organization_id;

  -- A freeze dated in the future (clock or data slip) adds nothing.
  v_days := greatest(0, v_today - v_freeze.frozen_on);

  update public.member_memberships
     set end_date = end_date + v_days,
         status = 'active'
   where id = p_membership_id
   returning * into v_row;

  update public.membership_freezes
     set resumed_on = v_today
   where id = v_freeze.id;

  return v_row;
end;
$$;

revoke execute on function public.resume_membership(uuid) from public, anon;
grant execute on function public.resume_membership(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- class_waitlist
-- ---------------------------------------------------------------------------
create table if not exists public.class_waitlist (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  class_id        uuid not null references public.classes(id) on delete cascade,
  member_id       uuid not null,
  created_at      timestamptz not null default now(),
  unique (class_id, member_id)
);

alter table public.class_waitlist enable row level security;

drop policy if exists "waitlist read own" on public.class_waitlist;
create policy "waitlist read own" on public.class_waitlist
  for select using (
    exists (
      select 1 from public.members m
      where m.id = class_waitlist.member_id
        and m.user_id = auth.uid()
    )
  );

drop policy if exists "waitlist read staff" on public.class_waitlist;
create policy "waitlist read staff" on public.class_waitlist
  for select using (
    public.org_has_role(organization_id, 'owner', 'manager', 'receptionist', 'trainer')
  );

-- ---------------------------------------------------------------------------
-- join_class_waitlist — only for a full class in the caller's own gym
-- ---------------------------------------------------------------------------
create or replace function public.join_class_waitlist(p_class_id uuid)
returns public.class_waitlist
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_member public.members%rowtype;
  v_class  public.classes%rowtype;
  v_row    public.class_waitlist;
  v_booked integer;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  select * into v_member
  from public.members m
  where m.user_id = v_uid;

  if not found then
    raise exception 'No member record is linked to this account'
      using errcode = '42501';
  end if;

  -- Same lock as book_class: the seat count below must not race a booking.
  select * into v_class
  from public.classes c
  where c.id = p_class_id
  for update;

  if not found then
    raise exception 'That class does not exist' using errcode = 'P0002';
  end if;

  if v_class.organization_id <> v_member.organization_id then
    raise exception 'That class belongs to another gym' using errcode = '42501';
  end if;

  -- Already waitlisted: return the existing row so a retry is harmless.
  select * into v_row
  from public.class_waitlist w
  where w.class_id = p_class_id
    and w.member_id = v_member.id;

  if found then
    return v_row;
  end if;

  if exists (
    select 1 from public.class_bookings b
    where b.class_id = p_class_id
      and b.member_id = v_member.id
      and b.status <> 'cancelled'
  ) then
    raise exception 'You already hold a booking for that class' using errcode = '22000';
  end if;

  select count(*) into v_booked
  from public.class_bookings b
  where b.class_id = p_class_id
    and b.status = 'booked';

  if v_booked < v_class.capacity then
    raise exception 'That class still has seats' using errcode = '22000';
  end if;

  insert into public.class_waitlist (organization_id, class_id, member_id)
  values (v_class.organization_id, p_class_id, v_member.id)
  on conflict (class_id, member_id) do nothing
  returning * into v_row;

  if v_row.id is null then
    select * into v_row
    from public.class_waitlist w
    where w.class_id = p_class_id
      and w.member_id = v_member.id;
  end if;

  return v_row;
end;
$$;

revoke execute on function public.join_class_waitlist(uuid) from public, anon;
grant execute on function public.join_class_waitlist(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- leave_class_waitlist — remove the caller's own waitlist row
-- ---------------------------------------------------------------------------
create or replace function public.leave_class_waitlist(p_class_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member uuid;
begin
  select m.id into v_member
  from public.members m
  where m.user_id = auth.uid();

  if v_member is null then
    return;
  end if;

  delete from public.class_waitlist w
  where w.class_id = p_class_id
    and w.member_id = v_member;
end;
$$;

revoke execute on function public.leave_class_waitlist(uuid) from public, anon;
grant execute on function public.leave_class_waitlist(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- cancel_class_booking — unchanged, plus one waitlist promotion
--
-- The class row is locked first so the promoted booking is serialised against
-- a concurrent book_class(). The promotion only fires while the booked count
-- is still below capacity, so a capacity that was lowered after the bookings
-- were taken can never be exceeded.
-- ---------------------------------------------------------------------------
create or replace function public.cancel_class_booking(p_class_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid    uuid := auth.uid();
  v_class  public.classes%rowtype;
  v_next   public.class_waitlist;
  v_booked integer;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  select * into v_class
  from public.classes c
  where c.id = p_class_id
  for update;

  update public.class_bookings b
     set status = 'cancelled'
   where b.class_id = p_class_id
     and b.status = 'booked'
     and exists (
       select 1
       from public.members m
       where m.id = b.member_id
         and m.user_id = v_uid
     );

  if not found then
    raise exception 'No booking to cancel' using errcode = 'P0002';
  end if;

  select * into v_next
  from public.class_waitlist w
  where w.class_id = p_class_id
  order by w.created_at, w.id
  limit 1;

  if found then
    select count(*) into v_booked
    from public.class_bookings b
    where b.class_id = p_class_id
      and b.status = 'booked';

    if v_booked < v_class.capacity then
      delete from public.class_waitlist w where w.id = v_next.id;

      insert into public.class_bookings (organization_id, class_id, member_id, status)
      values (v_next.organization_id, p_class_id, v_next.member_id, 'booked')
      on conflict (class_id, member_id) do update
        set status = 'booked';
    end if;
  end if;
end;
$$;
