-- 0023 - gym profile logo and trainer notes
--
-- The owner can now put a logo on the workspace, and a coach can leave a note on
-- a member they train. Both are additive: existing rows keep working and no data
-- is rewritten.

alter table public.organizations
  add column if not exists logo_url text;

-- member_internal_notes was owner/manager only. A trainer already reads the
-- member's workout history, so let them record the note they were going to send
-- over WhatsApp anyway.
drop policy if exists "internal notes read" on public.member_internal_notes;
create policy "internal notes read" on public.member_internal_notes
  for select using (public.org_has_role(organization_id, 'owner', 'manager', 'trainer'));

drop policy if exists "internal notes write" on public.member_internal_notes;
create policy "internal notes write" on public.member_internal_notes
  for insert with check (public.org_has_role(organization_id, 'owner', 'manager', 'trainer'));
