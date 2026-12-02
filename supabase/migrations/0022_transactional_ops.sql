-- TwoPlus - 0022_transactional_ops
--
-- Hardens the three money and membership writes from 0018:
--
-- 1. renew_membership binds an operation id to one membership and one new end
--    date, so a retry cannot silently return a different renewal.
-- 2. create_invoice takes the per-gym, per-year counter row with FOR UPDATE
--    before incrementing it, and rejects an operation id reused for a
--    different member or total.
-- 3. convert_enquiry accepts an operation id, stores it on the enquiry, and
--    returns the same member on a retry. A failure after create_member (for
--    example an unknown plan) rolls the whole conversion back.
--
-- Depends on 0018_retry_safe_writes.sql. Re-runnable: columns, indexes and
-- functions are created only if absent or replaced in place.

-- ---------------------------------------------------------------------------
-- 1. Renewal: operation id bound to one membership and end date
-- ---------------------------------------------------------------------------
create or replace function public.renew_membership(
  p_organization_id uuid,
  p_membership_id uuid,
  p_new_end_date date,
  p_amount_minor integer default 0,
  p_note text default null,
  p_request_id uuid default null
)
returns public.member_memberships
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.member_memberships;
  v_prev date;
  v_request public.membership_renewals;
begin
  if not public.org_has_role(p_organization_id, 'owner', 'manager', 'receptionist') then
    raise exception 'You do not have permission to renew memberships' using errcode = '42501';
  end if;

  if p_request_id is not null then
    select * into v_request from public.membership_renewals r
     where r.organization_id = p_organization_id
       and r.client_request_id = p_request_id;
    if found then
      if v_request.membership_id <> p_membership_id
         or v_request.new_end_date <> p_new_end_date
         or v_request.amount_minor <> coalesce(p_amount_minor, 0) then
        raise exception 'This request id was already used for a different renewal'
          using errcode = '23505';
      end if;
      select * into v_row from public.member_memberships
       where id = p_membership_id and organization_id = p_organization_id;
      if found then
        return v_row;
      end if;
      raise exception 'That membership no longer exists in this gym';
    end if;
  end if;

  select * into v_row from public.member_memberships mm
   where mm.id = p_membership_id and mm.organization_id = p_organization_id
   for update;
  if not found then
    raise exception 'That membership does not exist in this gym';
  end if;

  v_prev := v_row.end_date;
  if p_new_end_date is null or p_new_end_date <= v_prev then
    raise exception 'The new end date must be after the current one (%)', v_prev;
  end if;
  if coalesce(p_amount_minor, 0) < 0 then
    raise exception 'The renewal amount cannot be negative';
  end if;

  update public.member_memberships
     set end_date = p_new_end_date,
         status = 'active'
   where id = p_membership_id
   returning * into v_row;

  insert into public.membership_renewals (
    organization_id, membership_id, member_id, previous_end_date,
    new_end_date, extended_days, amount_minor, note, renewed_by, client_request_id
  ) values (
    p_organization_id, p_membership_id, v_row.member_id, v_prev,
    p_new_end_date, (p_new_end_date - v_prev), coalesce(p_amount_minor, 0),
    nullif(trim(p_note), ''), auth.uid(), p_request_id
  );

  -- Not a payment: extending dates leaves receivables as they were.
  perform public.log_activity(
    p_organization_id, v_row.member_id, 'membership.renewed',
    jsonb_build_object('membership_id', p_membership_id, 'from', v_prev, 'to', p_new_end_date)
  );
  return v_row;
end;
$$;

revoke execute on function public.renew_membership(uuid, uuid, date, integer, text, uuid) from public, anon;
grant execute on function public.renew_membership(uuid, uuid, date, integer, text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Invoice numbering: explicit row lock and a bound operation id
-- ---------------------------------------------------------------------------
create or replace function public.create_invoice(
  p_organization_id uuid,
  p_member_id uuid,
  p_total_minor integer,
  p_membership_id uuid default null,
  p_issued_on date default null,
  p_due_on date default null,
  p_notes text default null,
  p_request_id uuid default null
)
returns public.invoices
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.invoices;
  v_issued date := coalesce(p_issued_on, current_date);
  v_year integer := extract(year from coalesce(p_issued_on, current_date))::integer;
  v_prefix text;
  v_num integer;
begin
  if not public.org_has_role(p_organization_id, 'owner', 'manager', 'finance', 'receptionist') then
    raise exception 'You do not have permission to raise invoices' using errcode = '42501';
  end if;

  if p_request_id is not null then
    select * into v_row from public.invoices
     where organization_id = p_organization_id
       and client_request_id = p_request_id;
    if found then
      if v_row.member_id <> p_member_id or v_row.total_minor <> p_total_minor then
        raise exception 'This request id was already used for a different invoice'
          using errcode = '23505';
      end if;
      return v_row;
    end if;
  end if;

  if p_total_minor is null or p_total_minor < 0 then
    raise exception 'Enter an invoice total of zero or more';
  end if;
  if p_due_on is not null and p_due_on < v_issued then
    raise exception 'The due date cannot be before the issue date';
  end if;
  if not exists (
    select 1 from public.members m
     where m.id = p_member_id and m.organization_id = p_organization_id
  ) then
    raise exception 'That member is not in this gym';
  end if;
  if p_membership_id is not null and not exists (
    select 1 from public.member_memberships mm
     where mm.id = p_membership_id
       and mm.organization_id = p_organization_id
       and mm.member_id = p_member_id
  ) then
    raise exception 'That membership does not belong to this member';
  end if;

  v_prefix := 'INV-' || v_year || '-';

  -- Seed from the highest number already issued, then lock the counter row
  -- before taking the next number. Concurrent creates wait on this row instead
  -- of reading the same last_number.
  insert into public.org_invoice_counters (organization_id, year, last_number)
  select p_organization_id, v_year,
         coalesce(max(nullif(regexp_replace(substr(i.invoice_number, length(v_prefix) + 1), '[^0-9]', '', 'g'), '')::integer), 0)
    from public.invoices i
   where i.organization_id = p_organization_id
     and i.invoice_number like v_prefix || '%'
  on conflict (organization_id, year) do nothing;

  select last_number into v_num
    from public.org_invoice_counters
   where organization_id = p_organization_id and year = v_year
   for update;

  v_num := v_num + 1;

  update public.org_invoice_counters
     set last_number = v_num
   where organization_id = p_organization_id and year = v_year;

  insert into public.invoices (
    organization_id, member_id, membership_id, invoice_number, issued_on,
    due_on, total_minor, status, notes, created_by, client_request_id
  ) values (
    p_organization_id, p_member_id, p_membership_id,
    v_prefix || lpad(v_num::text, 4, '0'), v_issued, p_due_on, p_total_minor,
    'issued', nullif(trim(p_notes), ''), auth.uid(), p_request_id
  )
  returning * into v_row;

  perform public.log_activity(
    p_organization_id, p_member_id, 'invoice.created',
    jsonb_build_object('invoice_id', v_row.id, 'invoice_number', v_row.invoice_number, 'total_minor', p_total_minor)
  );
  return v_row;
end;
$$;

revoke execute on function public.create_invoice(uuid, uuid, integer, uuid, date, date, text, uuid) from public, anon;
grant execute on function public.create_invoice(uuid, uuid, integer, uuid, date, date, text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Enquiry conversion: operation id, one member, one enquiry
-- ---------------------------------------------------------------------------
alter table public.enquiries add column if not exists client_request_id uuid;
create unique index if not exists enquiries_org_request_key
  on public.enquiries (organization_id, client_request_id)
  where client_request_id is not null;

drop function if exists public.convert_enquiry(uuid, text, text, uuid, date, date);
create or replace function public.convert_enquiry(
  p_enquiry_id uuid,
  p_first_name text default null,
  p_last_name text default null,
  p_plan_id uuid default null,
  p_start_date date default null,
  p_end_date date default null,
  p_request_id uuid default null
)
returns public.members
language plpgsql
security definer
set search_path = public
as $$
declare
  v_enq public.enquiries;
  v_member public.members;
  v_first text;
  v_last text;
  v_ms public.member_memberships;
  v_request_enquiry uuid;
begin
  select * into v_enq from public.enquiries e where e.id = p_enquiry_id for update;
  if not found then
    raise exception 'That enquiry does not exist';
  end if;
  if not public.org_has_role(v_enq.organization_id, 'owner', 'manager', 'receptionist') then
    raise exception 'You do not have permission to convert enquiries' using errcode = '42501';
  end if;

  if p_request_id is not null then
    select e.id into v_request_enquiry
      from public.enquiries e
     where e.organization_id = v_enq.organization_id
       and e.client_request_id = p_request_id;
    if found then
      if v_request_enquiry <> p_enquiry_id then
        raise exception 'This request id was already used for a different enquiry'
          using errcode = '23505';
      end if;
      select * into v_member from public.members
       where id = v_enq.converted_member_id;
      if found then
        return v_member;
      end if;
    end if;
  end if;

  -- Replay of a conversion that already committed.
  if v_enq.status = 'converted' and v_enq.converted_member_id is not null then
    select * into v_member from public.members where id = v_enq.converted_member_id;
    if found then
      return v_member;
    end if;
  end if;
  if v_enq.status = 'lost' then
    raise exception 'This enquiry is marked lost; reopen it before converting';
  end if;

  -- An earlier, interrupted conversion (the old two-call client flow) may have
  -- created the member without marking the enquiry. Same phone in the same gym
  -- is the same person: link instead of failing on the duplicate guard.
  select * into v_member from public.members m
   where m.organization_id = v_enq.organization_id
     and m.status <> 'archived'
     and regexp_replace(m.phone, '[^0-9]', '', 'g') = regexp_replace(v_enq.phone, '[^0-9]', '', 'g')
   order by m.created_at
   limit 1;

  if not found then
    v_first := nullif(trim(coalesce(p_first_name, split_part(trim(v_enq.name), ' ', 1))), '');
    v_last := coalesce(nullif(trim(p_last_name), ''),
                       nullif(trim(substr(trim(v_enq.name), length(split_part(trim(v_enq.name), ' ', 1)) + 1)), ''),
                       '');
    v_member := public.create_member(
      v_enq.organization_id, coalesce(v_first, trim(v_enq.name)), v_last,
      v_enq.phone, v_enq.email
    );
  end if;

  if p_plan_id is not null and not exists (
    select 1 from public.member_memberships mm
     where mm.member_id = v_member.id and mm.plan_id = p_plan_id
       and mm.status in ('scheduled', 'active')
  ) then
    v_ms := public.assign_membership(v_enq.organization_id, v_member.id, p_plan_id, p_start_date);
    -- The desk may set a different expiry than the plan length.
    if p_end_date is not null and p_end_date > v_ms.start_date and p_end_date <> v_ms.end_date then
      update public.member_memberships set end_date = p_end_date where id = v_ms.id;
    end if;
  end if;

  update public.enquiries
     set status = 'converted',
         converted_member_id = v_member.id,
         client_request_id = coalesce(client_request_id, p_request_id)
   where id = v_enq.id;

  perform public.log_activity(
    v_enq.organization_id, v_member.id, 'enquiry.converted',
    jsonb_build_object('enquiry_id', v_enq.id, 'source', v_enq.source)
  );
  return v_member;
end;
$$;

revoke execute on function public.convert_enquiry(uuid, text, text, uuid, date, date, uuid) from public, anon;
grant execute on function public.convert_enquiry(uuid, text, text, uuid, date, date, uuid) to authenticated;
