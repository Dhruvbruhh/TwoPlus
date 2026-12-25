-- 0031 - an enquiry or payment can only point at its own gym's rows
--
-- enquiries.converted_member_id and payments.invoice_id were single-column
-- FKs, so staff could store another gym's id. convert_enquiry() then returned
-- that gym's member, and that gym's invoice counted the payment as its own.
-- Same (id, organization_id) pattern as 0006.
--
-- The old FK is replaced, not kept beside the new one: with two FKs between the
-- same tables PostgREST rejects the apps' invoices -> payments(...) embed as
-- ambiguous. "set null (column)" needs Postgres 15+, and keeps organization_id.
--
-- If this fails with a foreign key violation, a cross-gym link already exists.
-- Investigate that row; do not work around it with NOT VALID.

alter table public.payments drop constraint if exists payments_invoice_id_fkey;
alter table public.invoices drop constraint if exists invoices_id_org_key;
alter table public.invoices
  add constraint invoices_id_org_key unique (id, organization_id);
alter table public.payments
  add constraint payments_invoice_id_fkey
  foreign key (invoice_id, organization_id)
  references public.invoices (id, organization_id) on delete set null (invoice_id);

alter table public.enquiries drop constraint if exists enquiries_converted_member_id_fkey;
alter table public.enquiries
  add constraint enquiries_converted_member_id_fkey
  foreign key (converted_member_id, organization_id)
  references public.members (id, organization_id) on delete set null (converted_member_id);
