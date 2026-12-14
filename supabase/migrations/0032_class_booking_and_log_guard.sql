-- 0032 - class bookings stay inside one gym; activity log entries cannot be forged
--
-- class_bookings.class_id and member_id were single-column FKs, so staff could
-- book into another gym's class and use up its seats. Same fix as 0031: replace
-- the FK, do not add a second one, or PostgREST embeds become ambiguous.
--
-- If this fails with a foreign key violation, a cross-gym booking already
-- exists. Investigate that row; do not work around it with NOT VALID.

alter table public.class_bookings drop constraint if exists class_bookings_class_id_fkey;
alter table public.classes drop constraint if exists classes_id_org_key;
alter table public.classes
  add constraint classes_id_org_key unique (id, organization_id);
alter table public.class_bookings
  add constraint class_bookings_class_id_fkey
  foreign key (class_id, organization_id)
  references public.classes (id, organization_id) on delete cascade;

alter table public.class_bookings drop constraint if exists class_bookings_member_id_fkey;
alter table public.class_bookings
  add constraint class_bookings_member_id_fkey
  foreign key (member_id, organization_id)
  references public.members (id, organization_id) on delete cascade;

-- log_activity() trusts its arguments. Only SECURITY DEFINER functions call it,
-- and they run as the owner, so signed-in users never need to.
revoke execute on function public.log_activity(uuid, uuid, text, jsonb) from authenticated;
