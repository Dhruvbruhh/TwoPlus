-- 0025 - member diet preference (veg, non-veg, eggetarian, vegan)
--
-- Additive and nullable. The app falls back when this is not applied yet.
-- Do not apply from the agent; the owner applies migrations when ready.

alter table public.members
  add column if not exists diet_preference text
  check (diet_preference in ('veg', 'nonveg', 'egg', 'vegan'));

-- Same permission rule as set_member_safety (0024): owner, manager,
-- receptionist, or the trainer assigned to this member.
create or replace function public.set_member_diet_preference(
  p_member_id uuid,
  p_diet_preference text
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
     set diet_preference = nullif(trim(p_diet_preference), '')
   where id = p_member_id;
end;
$$;

revoke all on function public.set_member_diet_preference(uuid, text) from public;
grant execute on function public.set_member_diet_preference(uuid, text) to authenticated;
