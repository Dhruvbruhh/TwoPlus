-- TwoPlus — 0029_lead_pipeline
--
-- Adds the lead pipeline: owner/desk follow-ups, trial bookings, lost reasons,
-- campaign/source tracking and a funnel view for the dashboard.
--
-- Re-runnable: columns are `if not exists`, constraints are dropped before
-- create, functions are dropped or replaced, policies are dropped before create.

-- ---------------------------------------------------------------------------
-- 1. New enquiry columns and widened source/status lists
-- ---------------------------------------------------------------------------
alter table public.enquiries add column if not exists assigned_to uuid references auth.users(id) on delete set null;
alter table public.enquiries add column if not exists trial_at timestamptz;
alter table public.enquiries add column if not exists lost_reason text;
alter table public.enquiries add column if not exists campaign text;

alter table public.enquiries drop constraint if exists enquiries_lost_reason_check;
alter table public.enquiries add constraint enquiries_lost_reason_check
  check (lost_reason is null or char_length(lost_reason) <= 300);

alter table public.enquiries drop constraint if exists enquiries_campaign_check;
alter table public.enquiries add constraint enquiries_campaign_check
  check (campaign is null or char_length(campaign) <= 100);

alter table public.enquiries drop constraint if exists enquiries_source_check;
alter table public.enquiries add constraint enquiries_source_check
  check (source in (
    'walk_in','referral','social','website','phone','other',
    'instagram','facebook','google','whatsapp'
  ));

alter table public.enquiries drop constraint if exists enquiries_status_check;
alter table public.enquiries add constraint enquiries_status_check
  check (status in (
    'new','contacted','follow_up','converted','lost',
    'trial_booked','trial_done'
  ));

-- ---------------------------------------------------------------------------
-- 2. Follow-ups
-- ---------------------------------------------------------------------------
create table if not exists public.enquiry_follow_ups (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  enquiry_id      uuid not null references public.enquiries(id) on delete cascade,
  due_at          timestamptz not null,
  done_at         timestamptz,
  outcome         text check (outcome is null or char_length(outcome) <= 500),
  assigned_to     uuid references auth.users(id) on delete set null,
  created_by      uuid,
  created_at      timestamptz not null default now()
);

create index if not exists enquiry_follow_ups_open_idx
  on public.enquiry_follow_ups (organization_id, due_at)
  where done_at is null;

alter table public.enquiry_follow_ups enable row level security;

drop policy if exists "follow ups read" on public.enquiry_follow_ups;
create policy "follow ups read" on public.enquiry_follow_ups
  for select using (public.org_has_role(organization_id, 'owner', 'manager', 'receptionist'));

drop policy if exists "follow ups write" on public.enquiry_follow_ups;
create policy "follow ups write" on public.enquiry_follow_ups
  for insert with check (public.org_has_role(organization_id, 'owner', 'manager', 'receptionist'));

drop policy if exists "follow ups update" on public.enquiry_follow_ups;
create policy "follow ups update" on public.enquiry_follow_ups
  for update using (public.org_has_role(organization_id, 'owner', 'manager', 'receptionist'))
  with check (public.org_has_role(organization_id, 'owner', 'manager', 'receptionist'));

-- No delete policy: follow-ups stay on the record.

-- ---------------------------------------------------------------------------
-- 3. Pipeline functions
-- ---------------------------------------------------------------------------
drop function if exists public.schedule_follow_up(uuid, timestamptz, uuid);
create or replace function public.schedule_follow_up(
  p_enquiry_id uuid,
  p_due_at timestamptz,
  p_assigned_to uuid default null
)
returns public.enquiry_follow_ups
language plpgsql
security definer
set search_path = public
as $$
declare
  v_enq public.enquiries;
  v_row public.enquiry_follow_ups;
begin
  select * into v_enq from public.enquiries e where e.id = p_enquiry_id for update;
  if not found then
    raise exception 'That enquiry does not exist';
  end if;
  if not public.org_has_role(v_enq.organization_id, 'owner', 'manager', 'receptionist') then
    raise exception 'You do not have permission to schedule follow-ups' using errcode = '42501';
  end if;
  if p_due_at is null then
    raise exception 'Choose a follow-up date';
  end if;
  if p_assigned_to is not null and not exists (
    select 1 from public.organization_members m
     where m.organization_id = v_enq.organization_id
       and m.user_id = p_assigned_to
  ) then
    raise exception 'That user is not a member of this gym';
  end if;

  insert into public.enquiry_follow_ups (
    organization_id, enquiry_id, due_at, assigned_to, created_by
  ) values (
    v_enq.organization_id, v_enq.id, p_due_at, p_assigned_to, auth.uid()
  )
  returning * into v_row;

  update public.enquiries
     set status = case when status in ('new', 'contacted') then 'follow_up' else status end,
         follow_up_date = p_due_at::date
   where id = v_enq.id;

  return v_row;
end;
$$;

revoke execute on function public.schedule_follow_up(uuid, timestamptz, uuid) from public, anon;
grant execute on function public.schedule_follow_up(uuid, timestamptz, uuid) to authenticated;

drop function if exists public.complete_follow_up(uuid, text);
create or replace function public.complete_follow_up(
  p_follow_up_id uuid,
  p_outcome text
)
returns public.enquiry_follow_ups
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.enquiry_follow_ups;
begin
  select * into v_row from public.enquiry_follow_ups f where f.id = p_follow_up_id for update;
  if not found then
    raise exception 'That follow-up does not exist';
  end if;
  if not public.org_has_role(v_row.organization_id, 'owner', 'manager', 'receptionist') then
    raise exception 'You do not have permission to complete follow-ups' using errcode = '42501';
  end if;

  update public.enquiry_follow_ups
     set done_at = now(),
         outcome = nullif(trim(p_outcome), '')
   where id = p_follow_up_id
  returning * into v_row;

  return v_row;
end;
$$;

revoke execute on function public.complete_follow_up(uuid, text) from public, anon;
grant execute on function public.complete_follow_up(uuid, text) to authenticated;

drop function if exists public.book_trial(uuid, timestamptz);
create or replace function public.book_trial(
  p_enquiry_id uuid,
  p_trial_at timestamptz
)
returns public.enquiries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.enquiries;
begin
  select * into v_row from public.enquiries e where e.id = p_enquiry_id for update;
  if not found then
    raise exception 'That enquiry does not exist';
  end if;
  if not public.org_has_role(v_row.organization_id, 'owner', 'manager', 'receptionist') then
    raise exception 'You do not have permission to book trials' using errcode = '42501';
  end if;
  if p_trial_at is null then
    raise exception 'Choose a trial time';
  end if;

  update public.enquiries
     set status = 'trial_booked',
         trial_at = p_trial_at
   where id = p_enquiry_id
  returning * into v_row;

  return v_row;
end;
$$;

revoke execute on function public.book_trial(uuid, timestamptz) from public, anon;
grant execute on function public.book_trial(uuid, timestamptz) to authenticated;

drop function if exists public.mark_enquiry_lost(uuid, text);
create or replace function public.mark_enquiry_lost(
  p_enquiry_id uuid,
  p_reason text
)
returns public.enquiries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.enquiries;
begin
  select * into v_row from public.enquiries e where e.id = p_enquiry_id for update;
  if not found then
    raise exception 'That enquiry does not exist';
  end if;
  if not public.org_has_role(v_row.organization_id, 'owner', 'manager', 'receptionist') then
    raise exception 'You do not have permission to mark enquiries lost' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'Enter a reason before marking the enquiry lost';
  end if;

  update public.enquiries
     set status = 'lost',
         lost_reason = trim(p_reason)
   where id = p_enquiry_id
  returning * into v_row;

  return v_row;
end;
$$;

revoke execute on function public.mark_enquiry_lost(uuid, text) from public, anon;
grant execute on function public.mark_enquiry_lost(uuid, text) to authenticated;

drop function if exists public.lead_funnel(uuid, date, date);
create or replace function public.lead_funnel(
  p_organization_id uuid,
  p_from date,
  p_to date
)
returns table(source text, status text, n bigint)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.org_has_role(p_organization_id, 'owner', 'manager', 'receptionist') then
    raise exception 'You do not have permission to read the lead funnel' using errcode = '42501';
  end if;

  -- Days are the gym's local calendar days, not UTC days.
  return query
    select e.source::text, e.status::text, count(*)::bigint
      from public.enquiries e
      join public.organizations o on o.id = e.organization_id
     where e.organization_id = p_organization_id
       and (p_from is null or (e.created_at at time zone coalesce(o.timezone, 'Asia/Kolkata'))::date >= p_from)
       and (p_to is null or (e.created_at at time zone coalesce(o.timezone, 'Asia/Kolkata'))::date <= p_to)
     group by e.source::text, e.status::text
     order by e.source::text, e.status::text;
end;
$$;

revoke execute on function public.lead_funnel(uuid, date, date) from public, anon;
grant execute on function public.lead_funnel(uuid, date, date) to authenticated;
