-- 0036 - one phone number, however it was typed
--
-- "98765 43210", "098765 43210" and "+91 98765 43210" are the same Indian
-- mobile, but the duplicate checks compared raw digits and saw three people.
-- Only the comparison changes; stored numbers are left as they were typed.
-- Same rule as phoneKey() in src/lib/member-import.ts.

create or replace function public.phone_key(p_phone text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when length(d) = 12 and d like '91%' then substr(d, 3)
    when length(d) = 11 and d like '0%' then substr(d, 2)
    else d
  end
  from (select regexp_replace(p_phone, '[^0-9]', '', 'g') as d) x;
$$;

-- Same in-place rewrite as 0034; a second run finds nothing to change.
do $$
declare
  v_name text;
  v_fn   regprocedure;
  v_new  text;
begin
  foreach v_name in array array['create_member', 'convert_enquiry'] loop
    if not exists (
      select 1 from pg_proc
      where pronamespace = 'public'::regnamespace and proname = v_name
    ) then
      raise exception '0036: function % is missing; apply earlier migrations first', v_name;
    end if;
    for v_fn in
      select p.oid::regprocedure from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.proname = v_name
    loop
      v_new := regexp_replace(pg_get_functiondef(v_fn),
        'regexp_replace\(([a-z_.]*phone), ''\[\^0-9\]'', '''', ''g''\)',
        'public.phone_key(\1)', 'g');
      if v_new not like '%public.phone_key(%' then
        raise exception '0036: % is not the expected definition', v_fn;
      end if;
      execute v_new;
    end loop;
  end loop;
end $$;
