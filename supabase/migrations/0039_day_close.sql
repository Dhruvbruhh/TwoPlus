-- 0039: end-of-day close.
--
-- The owner (or manager, finance) counts the cash drawer at the end of a
-- business day and saves it against what TwoPlus recorded for that gym-local
-- date. The close is a snapshot: later edits to payments do not rewrite it,
-- so the day's totals stay what the owner signed off. Totals are cash flow,
-- not profit.

create table public.day_closes (
  id                  uuid primary key default gen_random_uuid(),
  organization_id     uuid not null references public.organizations(id) on delete cascade,
  business_date       date not null,
  cash_minor          bigint not null default 0,
  upi_minor           bigint not null default 0,
  card_minor          bigint not null default 0,
  bank_minor          bigint not null default 0,
  other_minor         bigint not null default 0,
  pending_minor       bigint not null default 0,
  refunded_minor      bigint not null default 0,
  expenses_minor      bigint not null default 0,
  payment_count       integer not null default 0,
  counted_cash_minor  bigint not null check (counted_cash_minor >= 0),
  cash_variance_minor bigint not null,
  note                text check (note is null or length(note) <= 1000),
  closed_by           uuid references auth.users(id) on delete set null,
  closed_at           timestamptz not null default now(),
  unique (organization_id, business_date)
);

alter table public.day_closes enable row level security;
create policy day_closes_read on public.day_closes for select to authenticated
  using (public.org_has_role(organization_id, 'owner', 'manager', 'finance'));
-- Writes only through close_day().
revoke insert, update, delete on public.day_closes from anon, authenticated;

-- Live totals for one gym-local date, plus the saved close if there is one.
create or replace function public.day_close_summary(p_organization_id uuid, p_date date default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  v_date date := coalesce(p_date, public.gym_today(p_organization_id));
  v_live jsonb;
  v_close public.day_closes;
begin
  if not public.org_has_role(p_organization_id, 'owner', 'manager', 'finance') then
    raise exception 'Only the owner, a manager or finance can close the day' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'cash_minor',    coalesce(sum(p.amount_minor) filter (where p.status = 'paid' and p.method = 'cash'), 0),
    'upi_minor',     coalesce(sum(p.amount_minor) filter (where p.status = 'paid' and p.method = 'upi'), 0),
    'card_minor',    coalesce(sum(p.amount_minor) filter (where p.status = 'paid' and p.method = 'card'), 0),
    'bank_minor',    coalesce(sum(p.amount_minor) filter (where p.status = 'paid' and p.method = 'bank_transfer'), 0),
    'other_minor',   coalesce(sum(p.amount_minor) filter (where p.status = 'paid' and p.method = 'other'), 0),
    'pending_minor', coalesce(sum(p.amount_minor) filter (where p.status = 'pending'), 0),
    -- shortcut: a refund is counted on the payment's own date, because payments
    -- keep no refund date; add refunded_on if refunds of older payments matter.
    'refunded_minor', coalesce(sum(p.amount_minor) filter (where p.status = 'refunded'), 0),
    'payment_count', count(*) filter (where p.status = 'paid')
  ) into v_live
  from public.payments p
  where p.organization_id = p_organization_id and p.paid_on = v_date;

  v_live := v_live || jsonb_build_object('expenses_minor',
    (select coalesce(sum(e.amount_minor), 0) from public.expenses e
      where e.organization_id = p_organization_id and e.expense_date = v_date));

  select * into v_close from public.day_closes
   where organization_id = p_organization_id and business_date = v_date;

  return jsonb_build_object(
    'business_date', v_date,
    'today', public.gym_today(p_organization_id),
    'live', v_live,
    'close', case when v_close.id is null then null else to_jsonb(v_close) end
  );
end;
$$;

-- Save the close. A second call for the same date returns the saved close
-- unchanged, so a retried request never records the drawer twice.
create or replace function public.close_day(
  p_organization_id uuid,
  p_date date,
  p_counted_cash_minor bigint,
  p_note text default null
)
returns public.day_closes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_summary jsonb;
  v_live jsonb;
  v_row public.day_closes;
begin
  if not public.org_has_role(p_organization_id, 'owner', 'manager', 'finance') then
    raise exception 'Only the owner, a manager or finance can close the day' using errcode = '42501';
  end if;
  if p_date is null or p_date > public.gym_today(p_organization_id) then
    raise exception 'You cannot close a day that has not started yet' using errcode = '22023';
  end if;
  if p_counted_cash_minor is null or p_counted_cash_minor < 0 then
    raise exception 'Enter the cash you counted' using errcode = '22023';
  end if;

  select * into v_row from public.day_closes
   where organization_id = p_organization_id and business_date = p_date;
  if found then
    return v_row;
  end if;

  v_summary := public.day_close_summary(p_organization_id, p_date);
  v_live := v_summary -> 'live';

  insert into public.day_closes (
    organization_id, business_date, cash_minor, upi_minor, card_minor, bank_minor, other_minor,
    pending_minor, refunded_minor, expenses_minor, payment_count,
    counted_cash_minor, cash_variance_minor, note, closed_by
  ) values (
    p_organization_id, p_date,
    (v_live->>'cash_minor')::bigint, (v_live->>'upi_minor')::bigint, (v_live->>'card_minor')::bigint,
    (v_live->>'bank_minor')::bigint, (v_live->>'other_minor')::bigint,
    (v_live->>'pending_minor')::bigint, (v_live->>'refunded_minor')::bigint,
    (v_live->>'expenses_minor')::bigint, (v_live->>'payment_count')::integer,
    p_counted_cash_minor, p_counted_cash_minor - (v_live->>'cash_minor')::bigint,
    nullif(left(trim(coalesce(p_note, '')), 1000), ''), auth.uid()
  )
  on conflict (organization_id, business_date) do nothing
  returning * into v_row;

  if v_row.id is null then
    select * into v_row from public.day_closes
     where organization_id = p_organization_id and business_date = p_date;
  end if;
  return v_row;
end;
$$;

revoke execute on function public.day_close_summary(uuid, date) from public, anon;
revoke execute on function public.close_day(uuid, date, bigint, text) from public, anon;
grant execute on function public.day_close_summary(uuid, date) to authenticated;
grant execute on function public.close_day(uuid, date, bigint, text) to authenticated;
