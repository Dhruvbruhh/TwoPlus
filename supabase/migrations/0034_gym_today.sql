-- 0034 - "today" is the gym's calendar day, not the server's
--
-- The database clock runs in UTC. Between 00:00 and 05:30 in India that is
-- still yesterday, so a correct date from the app was refused as "in the
-- future" and an omitted one was stored a day early.
--
-- Ship with the app build that sends the local date.

create or replace function public.gym_today(p_organization_id uuid)
returns date
language sql
security definer
set search_path = public
stable
as $$
  select (now() at time zone coalesce(
    (select o.timezone from public.organizations o where o.id = p_organization_id),
    'Asia/Kolkata'))::date;
$$;

-- Only the definer functions below call it.
revoke execute on function public.gym_today(uuid) from public, anon, authenticated;

-- Seven functions differ only in this one expression, so rewrite it in place
-- rather than restating several hundred lines. Re-running finds nothing to do.
do $$
declare
  v_name text;
  v_fn   regprocedure;
  v_def  text;
begin
  foreach v_name in array array[
    'assign_diet_plan', 'assign_membership', 'assign_workout_plan',
    'create_invoice', 'create_member', 'generate_payroll', 'record_payment'
  ] loop
    if not exists (
      select 1 from pg_proc
      where pronamespace = 'public'::regnamespace and proname = v_name
    ) then
      raise exception '0034: function % is missing; apply earlier migrations first', v_name;
    end if;
    for v_fn in
      select p.oid::regprocedure from pg_proc p
      where p.pronamespace = 'public'::regnamespace
        and p.proname = v_name
        and p.prosrc like '%current_date%'
    loop
      v_def := pg_get_functiondef(v_fn);
      if v_def not like '%p_organization_id uuid%' or v_def not like '%SECURITY DEFINER%' then
        raise exception '0034: % is not the expected definition', v_fn;
      end if;
      execute replace(v_def, 'current_date', 'public.gym_today(p_organization_id)');
    end loop;
  end loop;
end $$;

-- A CHECK cannot look up the gym. No timezone is more than a day ahead of UTC.
alter table public.fitness_measurements
  drop constraint if exists fitness_measurements_measured_on_check;
alter table public.fitness_measurements
  add constraint fitness_measurements_measured_on_check
  check (measured_on <= current_date + 1);

-- shortcut: a column default cannot see the row's gym, so it assumes India;
-- the app always sends a date. Revisit when a gym outside India signs up.
do $$
declare r record;
begin
  for r in
    select table_name, column_name from information_schema.columns
    where table_schema = 'public' and column_default ilike 'current_date'
  loop
    execute format(
      'alter table public.%I alter column %I set default (now() at time zone ''Asia/Kolkata'')::date',
      r.table_name, r.column_name);
  end loop;
end $$;
