-- TwoPlus - 0026_payment_gateway
--
-- Online payments (Razorpay first) without ever trusting the browser to mark
-- money paid. A payment row is written only by gateway_record_payment, which is
-- reachable by the service role alone; the worker calls it after it has verified
-- the webhook signature.
--
-- 1. payments gains the gateway identifiers + a unique thumbprint so a payment
--    cannot be credited twice.
-- 2. payment_intents is the order we asked the gateway to collect, and what it
--    should be worth when the webhook arrives.
-- 3. gateway_events is the append-only inbox: one row per provider event, the
--    unique key makes a replay a no-op.
-- 4. Three SECURITY DEFINER functions. No write policy on any table: the
--    browser and an authenticated user can neither create an intent (except
--    through the service worker) nor mark one paid.
--
-- Re-runnable: columns/indexes/tables are `if not exists`, functions replace.

-- ---------------------------------------------------------------------------
-- 1. Gateway fields on payments
-- ---------------------------------------------------------------------------
alter table public.payments add column if not exists gateway_provider text
  check (gateway_provider in ('razorpay','cashfree'));
alter table public.payments add column if not exists gateway_payment_id text;

create unique index if not exists payments_gateway_payment_key
  on public.payments (gateway_provider, gateway_payment_id)
  where gateway_payment_id is not null;

-- ---------------------------------------------------------------------------
-- 2. Payment intents: the order the worker creates at the gateway
-- ---------------------------------------------------------------------------
create table if not exists public.payment_intents (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations(id) on delete cascade,
  invoice_id        uuid not null references public.invoices(id) on delete cascade,
  member_id         uuid not null,
  provider          text not null check (provider in ('razorpay','cashfree')),
  provider_order_id text,
  amount_minor      integer not null check (amount_minor > 0),
  currency          text not null default 'INR',
  status            text not null default 'created'
                    check (status in ('created','paid','failed','expired')),
  created_by        uuid,
  created_at        timestamptz default now(),
  paid_at           timestamptz,
  unique (provider, provider_order_id)
);

alter table public.payment_intents enable row level security;

drop policy if exists "payment intents read" on public.payment_intents;
create policy "payment intents read" on public.payment_intents
  for select using (public.org_has_role(organization_id, 'owner', 'manager', 'receptionist', 'finance'));

-- No insert/update/delete policies on purpose: intents are written only by the
-- SECURITY DEFINER functions below, and money state only by the webhook path.

-- ---------------------------------------------------------------------------
-- 3. Gateway event inbox
-- ---------------------------------------------------------------------------
create table if not exists public.gateway_events (
  id          bigserial primary key,
  provider    text not null,
  event_id    text not null,
  event_type  text not null,
  payload     jsonb not null,
  outcome     text,
  received_at timestamptz default now(),
  unique (provider, event_id)
);

alter table public.gateway_events enable row level security;
-- No policies: readable and writable only by the service role.

-- ---------------------------------------------------------------------------
-- 4a. Prepare an intent for an invoice
-- ---------------------------------------------------------------------------
create or replace function public.gateway_prepare_order(
  p_invoice_id uuid,
  p_user_id uuid,
  p_provider text
)
returns public.payment_intents
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice public.invoices;
  v_amount integer;
  v_intent public.payment_intents;
  v_is_staff boolean;
  v_is_owner boolean;
begin
  if p_provider not in ('razorpay', 'cashfree') then
    raise exception 'Unsupported payment provider' using errcode = '22023';
  end if;

  select * into v_invoice from public.invoices i where i.id = p_invoice_id;
  if not found then
    raise exception 'That invoice does not exist';
  end if;
  if v_invoice.status in ('void', 'paid') then
    raise exception 'That invoice cannot take a new payment';
  end if;

  v_is_staff := exists (
    select 1 from public.organization_members m
     where m.organization_id = v_invoice.organization_id
       and m.user_id = p_user_id
       and m.role in ('owner', 'manager', 'receptionist', 'finance')
  );
  v_is_owner := exists (
    select 1 from public.members m
     where m.id = v_invoice.member_id
       and m.organization_id = v_invoice.organization_id
       and m.user_id = p_user_id
  );
  if not v_is_staff and not v_is_owner then
    raise exception 'You do not have permission to pay this invoice' using errcode = '42501';
  end if;

  select v_invoice.total_minor - coalesce(sum(p.amount_minor), 0)
    into v_amount
    from public.payments p
   where p.invoice_id = v_invoice.id and p.status = 'paid';

  if v_amount <= 0 then
    raise exception 'That invoice is already settled';
  end if;

  insert into public.payment_intents (
    organization_id, invoice_id, member_id, provider, amount_minor, created_by
  ) values (
    v_invoice.organization_id, v_invoice.id, v_invoice.member_id,
    p_provider, v_amount, p_user_id
  )
  returning * into v_intent;

  return v_intent;
end;
$$;

revoke execute on function public.gateway_prepare_order(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.gateway_prepare_order(uuid, uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- 4b. Bind the gateway's order id to the intent
-- ---------------------------------------------------------------------------
create or replace function public.gateway_attach_order(
  p_intent_id uuid,
  p_provider_order_id text
)
returns void
language sql
security definer
set search_path = public
as $$
  update public.payment_intents
     set provider_order_id = p_provider_order_id
   where id = p_intent_id
     and status = 'created'
     and provider_order_id is null;
$$;

revoke execute on function public.gateway_attach_order(uuid, text) from public, anon, authenticated;
grant execute on function public.gateway_attach_order(uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- 4c. Record a verified gateway payment
-- ---------------------------------------------------------------------------
create or replace function public.gateway_record_payment(
  p_provider text,
  p_event_id text,
  p_event_type text,
  p_payload jsonb,
  p_order_id text,
  p_payment_id text,
  p_amount_minor integer,
  p_method text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_pk bigint;
  v_intent public.payment_intents;
  v_timezone text;
  v_method text;
  v_outcome text;
begin
  -- Claim the event first. A replay of the same provider event stops here.
  insert into public.gateway_events (provider, event_id, event_type, payload)
  values (p_provider, p_event_id, p_event_type, p_payload)
  on conflict (provider, event_id) do nothing
  returning id into v_event_pk;

  if v_event_pk is null then
    return 'duplicate';
  end if;

  select * into v_intent
    from public.payment_intents
   where provider = p_provider and provider_order_id = p_order_id
   for update;

  if not found then
    v_outcome := 'rejected:unknown_order';
    update public.gateway_events set outcome = v_outcome
     where provider = p_provider and event_id = p_event_id;
    return v_outcome;
  end if;

  if p_amount_minor is distinct from v_intent.amount_minor then
    v_outcome := 'rejected:amount_mismatch';
    update public.gateway_events set outcome = v_outcome
     where provider = p_provider and event_id = p_event_id;
    return v_outcome;
  end if;

  if v_intent.status = 'paid' then
    update public.gateway_events set outcome = 'duplicate'
     where provider = p_provider and event_id = p_event_id;
    return 'duplicate';
  end if;

  v_method := case p_method
    when 'card' then 'card'
    when 'upi' then 'upi'
    when 'netbanking' then 'bank_transfer'
    else 'other'
  end;

  select coalesce(o.timezone, 'Asia/Kolkata') into v_timezone
    from public.organizations o
   where o.id = v_intent.organization_id;

  insert into public.payments (
    organization_id, member_id, invoice_id, amount_minor, method, status,
    paid_on, description, recorded_by, gateway_provider, gateway_payment_id
  ) values (
    v_intent.organization_id, v_intent.member_id, v_intent.invoice_id,
    p_amount_minor, v_method, 'paid',
    (now() at time zone coalesce(v_timezone, 'Asia/Kolkata'))::date,
    'Online payment (' || p_provider || ')', null,
    p_provider, p_payment_id
  )
  on conflict do nothing;

  update public.payment_intents
     set status = 'paid', paid_at = now()
   where id = v_intent.id;

  update public.gateway_events set outcome = 'recorded'
   where provider = p_provider and event_id = p_event_id;

  return 'recorded';
end;
$$;

revoke execute on function public.gateway_record_payment(text, text, text, jsonb, text, text, integer, text) from public, anon, authenticated;
grant execute on function public.gateway_record_payment(text, text, text, jsonb, text, text, integer, text) to service_role;
