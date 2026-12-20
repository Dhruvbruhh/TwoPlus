-- 0019 — under-18 members: parent/guardian consent, and no progress photos
--
-- DPDP Act 2023 s.9 (in force with the DPDP Rules from 13 May 2027) requires
-- verifiable consent from a parent or lawful guardian before a child's
-- personal data is processed. The gym collects it at the desk; this records
-- who gave it and when, so the member app can stay closed until it exists.
--
-- Progress photographs of a child are the most sensitive thing the app could
-- hold and serve no purpose a gym needs, so known minors cannot upload them.
-- "Known" means date_of_birth is set and less than 18 years ago; a member
-- with no date of birth is not blocked here (the CRM now requires it for new
-- members).
--
-- Additive and re-runnable. Do not edit after it is applied; add 0020 instead.

alter table public.members add column if not exists guardian_name text;
alter table public.members add column if not exists guardian_phone text;
alter table public.members add column if not exists guardian_consent_at timestamptz;

comment on column public.members.guardian_consent_at is
  'When a parent or guardian consented to processing for a member under 18 (DPDP s.9). Null for adults.';

-- True when the member's recorded date of birth makes them under 18 today.
create or replace function public.member_is_minor(p_member_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select m.date_of_birth > (current_date - interval '18 years')
       from public.members m
      where m.id = p_member_id),
    false
  );
$$;

revoke all on function public.member_is_minor(uuid) from public;
grant execute on function public.member_is_minor(uuid) to authenticated;

-- Restrictive: applies on top of the existing "progress photos insert self"
-- policy (0017), so a minor's insert is refused whatever else allows it.
drop policy if exists "progress photos not for minors" on public.member_progress_photos;
create policy "progress photos not for minors" on public.member_progress_photos
  as restrictive
  for insert to authenticated
  with check (not public.member_is_minor(member_id));
