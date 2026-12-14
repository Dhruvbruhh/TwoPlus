-- TwoPlus — 0030_payroll
--
-- Salary and payroll, separated from public.staff so no pay figure is ever
-- readable by a manager, receptionist or trainer. Only owner and finance can
-- read staff_compensation; a staff member can read their own payroll entries.
--
-- Re-runnable: tables/indexes are `if not exists`, functions are replaced,
-- policies are dropped before create.

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------
create table if not exists public.staff_compensation (
  id                 uuid primary key default gen_random_uuid(),
  organization_id    uuid not null references public.organizations(id) on delete cascade,
  staff_id           uuid not null references public.staff(id) on delete cascade,
  base_salary_minor  integer not null check (base_salary_minor >= 0),
  commission_bp      integer not null default 0 check (commission_bp between 0 and 10000),
  effective_from     date not null default current_date,
  updated_at         timestamptz default now(),
  unique (staff_id)
);
create index if not exists staff_compensation_org_idx
  on public.staff_compensation (organization_id);

create table if not exists public.payroll_entries (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations(id) on delete cascade,
  staff_id          uuid not null references public.staff(id) on delete cascade,
  period_month      date not null check (extract(day from period_month) = 1),
  base_minor        integer not null default 0 check (base_minor >= 0),
  commission_minor  integer not null default 0 check (commission_minor >= 0),
  deductions_minor  integer not null default 0 check (deductions_minor >= 0),
  status            text not null default 'draft' check (status in ('draft','approved','paid')),
  paid_on           date,
  note              text,
  created_at        timestamptz default now(),
  unique (staff_id, period_month)
);
create index if not exists payroll_entries_org_month_idx
  on public.payroll_entries (organization_id, period_month);

-- ---------------------------------------------------------------------------
-- 2. RLS
-- ---------------------------------------------------------------------------
-- Writes must not point a gym's pay row at another gym's staff member.
create or replace function public.staff_in_org(p_staff_id uuid, p_org uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.staff s where s.id = p_staff_id and s.organization_id = p_org);
$$;
revoke execute on function public.staff_in_org(uuid, uuid) from public, anon;
grant execute on function public.staff_in_org(uuid, uuid) to authenticated;

alter table public.staff_compensation enable row level security;

drop policy if exists "compensation read" on public.staff_compensation;
create policy "compensation read" on public.staff_compensation
  for select using (public.org_has_role(organization_id, 'owner', 'finance'));

drop policy if exists "compensation write" on public.staff_compensation;
create policy "compensation write" on public.staff_compensation
  for insert with check (
    public.org_has_role(organization_id, 'owner', 'finance')
    and public.staff_in_org(staff_id, organization_id)
  );

drop policy if exists "compensation update" on public.staff_compensation;
create policy "compensation update" on public.staff_compensation
  for update using (public.org_has_role(organization_id, 'owner', 'finance'))
  with check (
    public.org_has_role(organization_id, 'owner', 'finance')
    and public.staff_in_org(staff_id, organization_id)
  );

-- A staff member is linked through staff.user_id. The helper is SECURITY
-- DEFINER so the staff row is visible even though staff itself has no
-- self-read policy for a login that is not an organization member.
create or replace function public.staff_user_is_me(p_staff_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.staff s
    where s.id = p_staff_id and s.user_id = auth.uid()
  );
$$;
revoke execute on function public.staff_user_is_me(uuid) from public, anon;
grant execute on function public.staff_user_is_me(uuid) to authenticated;

alter table public.payroll_entries enable row level security;

drop policy if exists "payroll read" on public.payroll_entries;
create policy "payroll read" on public.payroll_entries
  for select using (public.org_has_role(organization_id, 'owner', 'finance'));

drop policy if exists "payroll read self" on public.payroll_entries;
create policy "payroll read self" on public.payroll_entries
  for select using (public.staff_user_is_me(staff_id));

drop policy if exists "payroll write" on public.payroll_entries;
create policy "payroll write" on public.payroll_entries
  for insert with check (
    public.org_has_role(organization_id, 'owner', 'finance')
    and public.staff_in_org(staff_id, organization_id)
  );

drop policy if exists "payroll update" on public.payroll_entries;
create policy "payroll update" on public.payroll_entries
  for update using (public.org_has_role(organization_id, 'owner', 'finance'))
  with check (
    public.org_has_role(organization_id, 'owner', 'finance')
    and public.staff_in_org(staff_id, organization_id)
  );

-- ---------------------------------------------------------------------------
-- 3. Functions
-- ---------------------------------------------------------------------------
drop function if exists public.generate_payroll(uuid, date);
create or replace function public.generate_payroll(
  p_organization_id uuid,
  p_month date
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_month date := date_trunc('month', coalesce(p_month, current_date))::date;
  v_n integer := 0;
begin
  if not public.org_has_role(p_organization_id, 'owner', 'finance') then
    raise exception 'You do not have permission to generate payroll' using errcode = '42501';
  end if;

  insert into public.payroll_entries (organization_id, staff_id, period_month, base_minor)
  select p_organization_id, s.id, v_month, c.base_salary_minor
    from public.staff s
    join public.staff_compensation c
      on c.staff_id = s.id and c.organization_id = s.organization_id
   where s.organization_id = p_organization_id
     and s.employment_status = 'active'
  on conflict (staff_id, period_month) do nothing;

  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke execute on function public.generate_payroll(uuid, date) from public, anon;
grant execute on function public.generate_payroll(uuid, date) to authenticated;

drop function if exists public.approve_payroll_entry(uuid);
create or replace function public.approve_payroll_entry(p_entry_id uuid)
returns public.payroll_entries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.payroll_entries;
begin
  select * into v_row from public.payroll_entries e where e.id = p_entry_id for update;
  if not found then
    raise exception 'That payroll entry does not exist';
  end if;
  if not public.org_has_role(v_row.organization_id, 'owner', 'finance') then
    raise exception 'You do not have permission to approve payroll' using errcode = '42501';
  end if;
  if v_row.status <> 'draft' then
    raise exception 'Only a draft entry can be approved (this one is %)', v_row.status;
  end if;

  update public.payroll_entries
     set status = 'approved'
   where id = p_entry_id
  returning * into v_row;

  return v_row;
end;
$$;

revoke execute on function public.approve_payroll_entry(uuid) from public, anon;
grant execute on function public.approve_payroll_entry(uuid) to authenticated;

drop function if exists public.mark_payroll_paid(uuid, date);
create or replace function public.mark_payroll_paid(
  p_entry_id uuid,
  p_paid_on date default null
)
returns public.payroll_entries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.payroll_entries;
  v_paid date := p_paid_on;
begin
  select * into v_row from public.payroll_entries e where e.id = p_entry_id for update;
  if not found then
    raise exception 'That payroll entry does not exist';
  end if;
  if not public.org_has_role(v_row.organization_id, 'owner', 'finance') then
    raise exception 'You do not have permission to mark payroll paid' using errcode = '42501';
  end if;
  if v_row.status <> 'approved' then
    raise exception 'Only an approved entry can be paid (this one is %)', v_row.status;
  end if;
  if v_paid is null then
    select (now() at time zone coalesce(o.timezone, 'Asia/Kolkata'))::date
      into v_paid
      from public.organizations o
     where o.id = v_row.organization_id;
  end if;

  update public.payroll_entries
     set status = 'paid',
         paid_on = v_paid
   where id = p_entry_id
  returning * into v_row;

  return v_row;
end;
$$;

revoke execute on function public.mark_payroll_paid(uuid, date) from public, anon;
grant execute on function public.mark_payroll_paid(uuid, date) to authenticated;
