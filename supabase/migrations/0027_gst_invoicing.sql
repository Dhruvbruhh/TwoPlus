-- TwoPlus - 0027_gst_invoicing
--
-- Configurable Indian GST on membership plans and invoices.
--
-- Invoice totals stay tax-inclusive: applying a rate splits the existing
-- total into taxable value + tax and never changes total_minor, so the dues
-- and payments arithmetic built on it is unchanged. This records the split;
-- it is not a filing. Have a CA confirm rates and SAC codes before claiming
-- compliance.
--
-- Depends on 0001, 0006 and 0022. Re-runnable: columns and constraints are
-- added only if absent, and the function is replaced in place.

-- ---------------------------------------------------------------------------
-- Gym tax identity
-- ---------------------------------------------------------------------------
alter table public.organizations add column if not exists gstin text;
alter table public.organizations add column if not exists state_code text;
alter table public.organizations add column if not exists legal_name text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'organizations_gstin_shape') then
    alter table public.organizations
      add constraint organizations_gstin_shape
      check (gstin is null or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'organizations_state_code_shape') then
    alter table public.organizations
      add constraint organizations_state_code_shape
      check (state_code is null or state_code ~ '^[0-9]{2}$');
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Plan defaults: the rate a plan usually sells at, and its SAC code
-- ---------------------------------------------------------------------------
alter table public.membership_plans
  add column if not exists tax_rate_bp integer not null default 0
  check (tax_rate_bp in (0, 500, 1200, 1800, 2800));
alter table public.membership_plans add column if not exists sac_code text;

-- ---------------------------------------------------------------------------
-- Invoice tax snapshot: one row keeps the rate and split used at the time
-- ---------------------------------------------------------------------------
alter table public.invoices add column if not exists tax_rate_bp integer not null default 0;
alter table public.invoices add column if not exists taxable_minor integer;
alter table public.invoices add column if not exists cgst_minor integer not null default 0;
alter table public.invoices add column if not exists sgst_minor integer not null default 0;
alter table public.invoices add column if not exists igst_minor integer not null default 0;
alter table public.invoices add column if not exists place_of_supply text;
alter table public.invoices add column if not exists customer_gstin text;
alter table public.invoices add column if not exists sac_code text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'invoices_customer_gstin_shape') then
    alter table public.invoices
      add constraint invoices_customer_gstin_shape
      check (customer_gstin is null or customer_gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$');
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- apply_invoice_gst - split a tax-inclusive total into CGST/SGST or IGST
-- ---------------------------------------------------------------------------
create or replace function public.apply_invoice_gst(
  p_invoice_id uuid,
  p_tax_rate_bp integer,
  p_place_of_supply text default null,
  p_customer_gstin text default null,
  p_sac_code text default null
)
returns public.invoices
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.invoices;
  v_org public.organizations;
  v_taxable integer;
  v_tax integer;
  v_cgst integer;
  v_sgst integer;
  v_igst integer;
begin
  select * into v_row from public.invoices i where i.id = p_invoice_id;
  if not found then
    raise exception 'That invoice does not exist';
  end if;

  if not public.org_has_role(v_row.organization_id, 'owner', 'manager', 'finance') then
    raise exception 'You do not have permission to apply GST to invoices' using errcode = '42501';
  end if;

  if v_row.status = 'void' then
    raise exception 'A void invoice cannot be updated';
  end if;

  if p_tax_rate_bp is null or p_tax_rate_bp not in (0, 500, 1200, 1800, 2800) then
    raise exception 'Unsupported GST rate';
  end if;

  select * into v_org from public.organizations o where o.id = v_row.organization_id;
  if p_tax_rate_bp > 0 and v_org.gstin is null then
    raise exception 'Add your GSTIN in settings before charging GST';
  end if;

  -- tax-inclusive: the customer pays the same total before and after.
  v_taxable := round(v_row.total_minor * 10000.0 / (10000 + p_tax_rate_bp))::integer;
  v_tax := v_row.total_minor - v_taxable;

  if p_place_of_supply is null or p_place_of_supply = v_org.state_code then
    v_cgst := floor(v_tax / 2.0)::integer;
    v_sgst := v_tax - v_cgst;
    v_igst := 0;
  else
    v_cgst := 0;
    v_sgst := 0;
    v_igst := v_tax;
  end if;

  update public.invoices
     set tax_rate_bp = p_tax_rate_bp,
         taxable_minor = v_taxable,
         cgst_minor = v_cgst,
         sgst_minor = v_sgst,
         igst_minor = v_igst,
         place_of_supply = p_place_of_supply,
         customer_gstin = p_customer_gstin,
         sac_code = p_sac_code
   where id = p_invoice_id
   returning * into v_row;

  return v_row;
end;
$$;

revoke execute on function public.apply_invoice_gst(uuid, integer, text, text, text) from public, anon;
grant execute on function public.apply_invoice_gst(uuid, integer, text, text, text) to authenticated;
