-- 0024 - member goal, health flags and doctor clearance
--
-- Additive: existing rows keep working, and the app falls back gracefully when
-- this migration has not been applied yet. The narrow RPC lets a trainer edit
-- the safety fields on a member they train without granting trainers a blanket
-- update policy on public.members.
--
-- Do not apply from the agent; the owner applies migrations when ready.

alter table public.members
  add column if not exists goal text,
  add column if not exists health_flags text[] not null default '{}',
  add column if not exists clearance_date date;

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
begin
  select organization_id, trainer_id
    into v_org, v_trainer
    from public.members
   where id = p_member_id;

  if v_org is null then
    raise exception 'Member not found';
  end if;

  if not (
    public.org_has_role(v_org, 'owner', 'manager', 'receptionist')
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
    )
  ) then
    raise exception 'Not allowed to edit this member';
  end if;

  update public.members
     set goal = nullif(trim(p_goal), ''),
         health_flags = coalesce(p_health_flags, '{}'),
         clearance_date = p_clearance_date
   where id = p_member_id;
end;
$$;

revoke all on function public.set_member_safety(uuid, text, text[], date) from public;
grant execute on function public.set_member_safety(uuid, text, text[], date) to authenticated;
