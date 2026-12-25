-- 0033 - member privacy inside one gym
--
-- 1. Staff could point a member record at any sign-in, skipping the email
--    proof in claim_member_account.
-- 2. Health flags sat on public.members, which every staff role reads. They
--    move to public.member_health: owner, manager, trainer and the member.
--    Measurements and progress photo rows now follow the same rule.
-- 3. Account and gym erasure missed freezes, waitlist rows, linked enquiries
--    and stored files. Hosted Storage also refuses SQL deletes on
--    storage.objects, so delete_my_account could not succeed there at all.
--    The app now removes files through the Storage API first (erasable_files
--    lists them) and the database refuses to finish while any remain.
-- 4. Upload buckets had no size or type limit.
--
-- Deploy the matching app build with this migration: the previous build reads
-- health flags from public.members, so it would show every member as having
-- none, and it cannot delete an account that still has stored photos.

-- ---------------------------------------------------------------------------
-- 1. Only database functions may link or unlink a sign-in
-- ---------------------------------------------------------------------------
-- Security invoker on purpose: current_user is the API role for a direct write
-- and the function owner inside claim_member_account / delete_my_account.
create or replace function public.members_keep_link()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('anon', 'authenticated')
     and new.user_id is distinct from (case when tg_op = 'UPDATE' then old.user_id end) then
    raise exception 'A member links their own sign-in; staff cannot set it'
      using errcode = '42501';
  end if;
  if tg_op = 'UPDATE'
     and old.user_id is not null
     and new.user_id is not null
     and new.user_id <> old.user_id then
    raise exception 'This member account is already linked to a different sign-in'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists members_keep_link on public.members;
create trigger members_keep_link before insert or update of user_id on public.members
  for each row execute function public.members_keep_link();

-- ---------------------------------------------------------------------------
-- 2. Health details
-- ---------------------------------------------------------------------------
create table if not exists public.member_health (
  member_id       uuid primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  health_flags    text[] not null default '{}',
  clearance_date  date,
  updated_at      timestamptz not null default now(),
  foreign key (member_id, organization_id)
    references public.members (id, organization_id) on delete cascade
);
create index if not exists member_health_org_idx on public.member_health (organization_id);

alter table public.member_health enable row level security;

-- No write policy: set_member_safety is the only way in.
drop policy if exists "member health read" on public.member_health;
create policy "member health read" on public.member_health
  for select to authenticated using (
    public.org_has_role(organization_id, 'owner', 'manager', 'trainer')
    or exists (
      select 1 from public.members m
       where m.id = member_id and m.user_id = auth.uid()
    )
  );
revoke all on public.member_health from anon, authenticated;
grant select on public.member_health to authenticated;

-- Copy before dropping. Guarded so the file can be run again.
do $$
begin
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'members' and column_name = 'health_flags'
  ) then
    insert into public.member_health (member_id, organization_id, health_flags, clearance_date)
    select id, organization_id, health_flags, clearance_date
      from public.members
     where health_flags <> '{}' or clearance_date is not null
    on conflict (member_id) do nothing;

    alter table public.members drop column health_flags, drop column clearance_date;
  end if;
end;
$$;

create or replace function public.set_member_safety(
  p_member_id uuid,
  p_goal text,
  p_health_flags text[],
  p_clearance_date date
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_trainer uuid;
  v_reads_health boolean;
begin
  select organization_id, trainer_id
    into v_org, v_trainer
    from public.members
   where id = p_member_id;

  if v_org is null then
    raise exception 'Member not found';
  end if;

  v_reads_health :=
    public.org_has_role(v_org, 'owner', 'manager')
    or (
      public.org_has_role(v_org, 'trainer')
      and v_trainer is not null
      and v_trainer = (
        select s.id
          from public.staff s
         where s.organization_id = v_org
           and s.user_id = auth.uid()
         limit 1
      )
    );

  if not (v_reads_health or public.org_has_role(v_org, 'receptionist')) then
    raise exception 'Not allowed to edit this member';
  end if;

  update public.members
     set goal = nullif(trim(p_goal), '')
   where id = p_member_id;

  -- The front desk records health details at sign-up but cannot read them back,
  -- so its form always opens blank. Its save may add, never erase.
  insert into public.member_health as h (member_id, organization_id, health_flags, clearance_date)
  values (p_member_id, v_org, coalesce(p_health_flags, '{}'), p_clearance_date)
  on conflict (member_id) do update
    set health_flags = case when v_reads_health then excluded.health_flags
          else array(select distinct unnest(h.health_flags || excluded.health_flags)) end,
        clearance_date = case when v_reads_health then excluded.clearance_date
          else coalesce(excluded.clearance_date, h.clearance_date) end,
        updated_at = now();
end;
$$;

drop policy if exists "measurements read" on public.fitness_measurements;
create policy "measurements read" on public.fitness_measurements
  for select using (public.org_has_role(organization_id, 'owner', 'manager', 'trainer'));
drop policy if exists "measurements write" on public.fitness_measurements;
create policy "measurements write" on public.fitness_measurements
  for insert with check (public.org_has_role(organization_id, 'owner', 'manager', 'trainer'));

drop policy if exists "progress photos read" on public.member_progress_photos;
create policy "progress photos read" on public.member_progress_photos
  for select using (public.org_has_role(organization_id, 'owner', 'manager', 'trainer'));

-- ---------------------------------------------------------------------------
-- 3. Erasure
-- ---------------------------------------------------------------------------
-- Files the caller must remove through the Storage API before an erasure: with
-- no argument their own member files, with a gym id everything that gym stored.
create or replace function public.erasable_files(p_organization_id uuid default null)
returns table (bucket_id text, name text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_prefix text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_organization_id is not null then
    if not public.org_has_role(p_organization_id, 'owner') then
      raise exception 'Only the workspace owner can remove this workspace' using errcode = '42501';
    end if;
    v_prefix := p_organization_id::text || '/';
  else
    -- Same refusal as delete_my_account, before any file is touched.
    if exists (select 1 from public.organizations where owner_id = auth.uid()) then
      raise exception
        'This sign-in owns a gym. Transfer or close the gym before deleting the account.'
        using errcode = '42501';
    end if;
    select m.organization_id::text || '/' || m.id::text || '/'
      into v_prefix
      from public.members m
     where m.user_id = auth.uid();
  end if;

  return query
    select o.bucket_id::text, o.name::text
      from storage.objects o
     where o.bucket_id in ('member-photos', 'member-progress', 'workspace-media')
       and starts_with(o.name, v_prefix);
end;
$$;

revoke all on function public.erasable_files(uuid) from public, anon;
grant execute on function public.erasable_files(uuid) to authenticated;

-- The Storage API checks select and delete as the caller.
drop policy if exists "member photos read own" on storage.objects;
create policy "member photos read own" on storage.objects
  for select to authenticated using (
    bucket_id = 'member-photos'
    and exists (
      select 1 from public.members m
       where m.user_id = auth.uid()
         and starts_with(storage.objects.name, m.organization_id::text || '/' || m.id::text || '/')
    )
  );
drop policy if exists "member photos delete own" on storage.objects;
create policy "member photos delete own" on storage.objects
  for delete to authenticated using (
    bucket_id = 'member-photos'
    and exists (
      select 1 from public.members m
       where m.user_id = auth.uid()
         and starts_with(storage.objects.name, m.organization_id::text || '/' || m.id::text || '/')
    )
  );
-- A gym's files outlive an archived or deleted member row, so the owner's
-- access goes by gym folder, not by member.
drop policy if exists "progress photos read by owner" on storage.objects;
create policy "progress photos read by owner" on storage.objects
  for select to authenticated using (
    bucket_id = 'member-progress'
    and exists (
      select 1 from public.organizations g
       where g.id::text = split_part(storage.objects.name, '/', 1)
         and public.org_has_role(g.id, 'owner')
    )
  );
drop policy if exists "progress photos delete by owner" on storage.objects;
create policy "progress photos delete by owner" on storage.objects
  for delete to authenticated using (
    bucket_id = 'member-progress'
    and exists (
      select 1 from public.organizations g
       where g.id::text = split_part(storage.objects.name, '/', 1)
         and public.org_has_role(g.id, 'owner')
    )
  );

create or replace function public.delete_my_account()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_member  uuid;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  -- erasable_files also refuses gym owners, before anything is touched.
  if exists (select 1 from public.erasable_files()) then
    raise exception 'Your stored photos must be removed first. Please update the app and try again.'
      using errcode = '55000';
  end if;

  select m.id into v_member from public.members m where m.user_id = v_uid;

  if v_member is not null then
    delete from public.member_health where member_id = v_member;
    delete from public.member_progress_photos where member_id = v_member;
    delete from public.fitness_measurements where member_id = v_member;
    -- workout_sets hangs off workout_sessions by cascade; this is the parent.
    delete from public.workout_sessions where member_id = v_member;
    delete from public.member_workout_assignments where member_id = v_member;
    delete from public.member_diet_assignments where member_id = v_member;
    delete from public.class_bookings where member_id = v_member;
    delete from public.class_waitlist where member_id = v_member;
    delete from public.membership_freezes where member_id = v_member;
    delete from public.attendance where member_id = v_member;
    delete from public.member_internal_notes where member_id = v_member;

    -- The enquiry they joined from keeps its place in the funnel counts only.
    delete from public.enquiry_follow_ups f
     using public.enquiries e
     where f.enquiry_id = e.id and e.converted_member_id = v_member;
    update public.enquiries
       set name = 'Deleted', phone = '0000000000', email = null, notes = null
     where converted_member_id = v_member;

    -- Money stays, tied to a row that no longer identifies anyone.
    -- phone is NOT NULL and 0006's members_phone_shape check runs on every
    -- update, so the placeholder must match '^[0-9+() -]{6,20}$': '' would
    -- abort the whole delete with a check-constraint error.
    update public.members
       set first_name = 'Deleted',
           last_name = '',
           email = null,
           phone = '0000000000',
           date_of_birth = null,
           gender = null,
           address = null,
           emergency_contact_name = null,
           emergency_contact_phone = null,
           notes = null,
           photo_url = null,
           guardian_name = null,
           guardian_phone = null,
           guardian_consent_at = null,
           goal = null,
           diet_preference = null,
           status = 'archived',
           user_id = null
     where id = v_member;
  end if;

  -- Last: the sign-in itself. profiles, notifications and any platform role row
  -- reference auth.users with on delete cascade, so they go with it.
  delete from auth.users where id = v_uid;

  return jsonb_build_object('member_erased', v_member is not null);
end;
$$;

create or replace function public.delete_organization(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.org_has_role(target, 'owner') then
    raise exception 'Only the workspace owner can remove this workspace'
      using errcode = '42501';
  end if;

  if exists (select 1 from public.erasable_files(target)) then
    raise exception 'This gym still has stored photos. Remove them first.'
      using errcode = '55000';
  end if;

  delete from public.organizations where id = target;
end;
$$;

-- Same as 0028 except the marked lines: a freed seat goes to the first waiting
-- member who is still active and still has a sign-in.
create or replace function public.cancel_class_booking(p_class_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid    uuid := auth.uid();
  v_class  public.classes%rowtype;
  v_next   public.class_waitlist;
  v_booked integer;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  select * into v_class
  from public.classes c
  where c.id = p_class_id
  for update;

  update public.class_bookings b
     set status = 'cancelled'
   where b.class_id = p_class_id
     and b.status = 'booked'
     and exists (
       select 1
       from public.members m
       where m.id = b.member_id
         and m.user_id = v_uid
     );

  if not found then
    raise exception 'No booking to cancel' using errcode = 'P0002';
  end if;

  select * into v_next
  from public.class_waitlist w
  where w.class_id = p_class_id
    and exists (                                        -- 0033
      select 1 from public.members m
       where m.id = w.member_id
         and m.status = 'active'
         and m.user_id is not null
    )
  order by w.created_at, w.id
  limit 1;

  if found then
    select count(*) into v_booked
    from public.class_bookings b
    where b.class_id = p_class_id
      and b.status = 'booked';

    if v_booked < v_class.capacity then
      delete from public.class_waitlist w where w.id = v_next.id;

      insert into public.class_bookings (organization_id, class_id, member_id, status)
      values (v_next.organization_id, p_class_id, v_next.member_id, 'booked')
      on conflict (class_id, member_id) do update
        set status = 'booked';
    end if;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Upload limits. SVG stays out: it can carry script.
-- ---------------------------------------------------------------------------
update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
 where id in ('member-photos', 'member-progress', 'workspace-media');
