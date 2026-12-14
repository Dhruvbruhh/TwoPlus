-- 0035 - owners and managers can give their team a sign-in
--
-- The gym names an existing staff record, an email and a role. Whoever signs
-- in with that confirmed email can accept within seven days. The trust rule is
-- the same as claim_member_account (0011): the address is read from auth.users
-- and must be confirmed, so "Confirm email" must stay on in Supabase Auth.

create table if not exists public.staff_invites (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  staff_id        uuid not null references public.staff(id) on delete cascade,
  email           text not null check (email = lower(btrim(email))),
  -- Ownership is never handed over by invite.
  role            text not null check (role in ('manager','trainer','receptionist','finance')),
  invited_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  expires_at      timestamptz not null default now() + interval '7 days',
  accepted_at     timestamptz,
  revoked_at      timestamptz
);

-- One open invite per person per gym.
create unique index if not exists staff_invites_open_staff_idx
  on public.staff_invites (staff_id) where accepted_at is null and revoked_at is null;
create unique index if not exists staff_invites_open_email_idx
  on public.staff_invites (organization_id, email) where accepted_at is null and revoked_at is null;
create index if not exists staff_invites_email_idx on public.staff_invites (email);

alter table public.staff_invites enable row level security;
drop policy if exists "staff invites read" on public.staff_invites;
create policy "staff invites read" on public.staff_invites
  for select using (public.org_has_role(organization_id, 'owner', 'manager'));
-- No write policy on purpose: every change goes through the functions below.

create or replace function public.create_staff_invite(
  p_organization_id uuid,
  p_staff_id uuid,
  p_email text,
  p_role text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_staff public.staff%rowtype;
  v_id uuid;
begin
  if not public.org_has_role(p_organization_id, 'owner', 'manager') then
    raise exception 'Only an owner or manager can invite staff' using errcode = '42501';
  end if;
  if p_role is null or p_role not in ('manager','trainer','receptionist','finance') then
    raise exception 'Choose a role for this person' using errcode = '22023';
  end if;
  if p_role = 'manager' and not public.org_has_role(p_organization_id, 'owner') then
    raise exception 'Only the owner can invite a manager' using errcode = '42501';
  end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid email address' using errcode = '22023';
  end if;

  select * into v_staff from public.staff
   where id = p_staff_id and organization_id = p_organization_id
   for update;
  if not found or v_staff.employment_status <> 'active' then
    raise exception 'Choose an active employee' using errcode = '22023';
  end if;
  if v_staff.user_id is not null then
    raise exception 'This employee already has a login' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.organization_members m
    join auth.users u on u.id = m.user_id
    where m.organization_id = p_organization_id and lower(u.email) = v_email
  ) then
    raise exception 'That email already has access to this gym' using errcode = '22023';
  end if;
  -- A manager must not cancel the owner's manager invite by replacing it.
  if not public.org_has_role(p_organization_id, 'owner') and exists (
    select 1 from public.staff_invites i
    where i.organization_id = p_organization_id
      and (i.staff_id = p_staff_id or i.email = v_email)
      and i.role = 'manager' and i.accepted_at is null and i.revoked_at is null
  ) then
    raise exception 'Only the owner can change a manager invite' using errcode = '42501';
  end if;

  update public.staff_invites i set revoked_at = now()
   where i.organization_id = p_organization_id
     and (i.staff_id = p_staff_id or i.email = v_email)
     and i.accepted_at is null and i.revoked_at is null;

  insert into public.staff_invites (organization_id, staff_id, email, role, invited_by)
  values (p_organization_id, p_staff_id, v_email, p_role, auth.uid())
  returning id into v_id;

  perform public.log_activity(p_organization_id, null, 'staff.invited',
    jsonb_build_object('staff_id', p_staff_id, 'role', p_role));
  return v_id;
end;
$$;

create or replace function public.revoke_staff_invite(p_invite_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.staff_invites%rowtype;
begin
  select * into v from public.staff_invites where id = p_invite_id for update;
  if not found
     or not public.org_has_role(v.organization_id, 'owner', 'manager')
     or (v.role = 'manager' and not public.org_has_role(v.organization_id, 'owner')) then
    raise exception 'You cannot cancel this invite' using errcode = '42501';
  end if;
  if v.accepted_at is not null then
    raise exception 'This invite was already accepted' using errcode = '22023';
  end if;
  if v.revoked_at is not null then return; end if;
  update public.staff_invites set revoked_at = now() where id = v.id;
  perform public.log_activity(v.organization_id, null, 'staff.invite_revoked',
    jsonb_build_object('staff_id', v.staff_id, 'role', v.role));
end;
$$;

-- Invites waiting for the signed-in person's own confirmed address.
create or replace function public.my_staff_invites()
returns table (id uuid, gym_name text, role text, expires_at timestamptz)
language sql
security definer
set search_path = public
stable
as $$
  select i.id, o.name, i.role, i.expires_at
  from public.staff_invites i
  join public.organizations o on o.id = i.organization_id
  join auth.users u on lower(u.email) = i.email
  where u.id = auth.uid()
    and u.email_confirmed_at is not null
    and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
  order by i.created_at desc;
$$;

create or replace function public.accept_staff_invite(p_invite_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v public.staff_invites%rowtype;
begin
  select lower(u.email) into v_email from auth.users u
   where u.id = v_uid and u.email_confirmed_at is not null
   for update;  -- one acceptance at a time per person
  if v_email is null then
    raise exception 'Sign in and confirm your email address first' using errcode = '28000';
  end if;

  -- One message for every bad invite, so a guess learns nothing.
  select * into v from public.staff_invites i
   where i.id = p_invite_id and i.email = v_email
     and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
   for update;
  if not found then
    raise exception 'This invite is no longer valid. Ask the gym to send a new one.' using errcode = '22023';
  end if;

  -- shortcut: the app opens one workspace per login; lift this when it gets a
  -- gym switcher.
  if exists (select 1 from public.organization_members m where m.user_id = v_uid) then
    raise exception 'This login already belongs to a gym workspace. Use a different email.' using errcode = '22023';
  end if;

  update public.staff set user_id = v_uid, email = coalesce(email, v_email)
   where id = v.staff_id and organization_id = v.organization_id
     and user_id is null and employment_status = 'active';
  if not found then
    raise exception 'This invite is no longer valid. Ask the gym to send a new one.' using errcode = '22023';
  end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (v.organization_id, v_uid, v.role);
  update public.staff_invites set accepted_at = now() where id = v.id;
  perform public.log_activity(v.organization_id, null, 'staff.invite_accepted',
    jsonb_build_object('staff_id', v.staff_id, 'role', v.role));
  return v.organization_id;
end;
$$;

-- Removing someone's access frees their staff record for a new invite and
-- cancels invites they sent but nobody accepted yet.
create or replace function public.after_org_access_removed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.staff set user_id = null
   where organization_id = old.organization_id and user_id = old.user_id;
  update public.staff_invites set revoked_at = now()
   where organization_id = old.organization_id and invited_by = old.user_id
     and accepted_at is null and revoked_at is null;
  return null;
end;
$$;
drop trigger if exists after_org_access_removed on public.organization_members;
create trigger after_org_access_removed after delete on public.organization_members
  for each row execute function public.after_org_access_removed();

revoke execute on function public.after_org_access_removed() from public, anon, authenticated;
revoke execute on function public.create_staff_invite(uuid, uuid, text, text) from public, anon;
revoke execute on function public.revoke_staff_invite(uuid) from public, anon;
revoke execute on function public.my_staff_invites() from public, anon;
revoke execute on function public.accept_staff_invite(uuid) from public, anon;
grant execute on function public.create_staff_invite(uuid, uuid, text, text) to authenticated;
grant execute on function public.revoke_staff_invite(uuid) to authenticated;
grant execute on function public.my_staff_invites() to authenticated;
grant execute on function public.accept_staff_invite(uuid) to authenticated;
