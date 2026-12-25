-- 0021 - a member records that they accepted the privacy notice.
--
-- The member app shows the notice before the tabs render; this stamps when it
-- was accepted, once. The account row itself is not extended: delete_my_account
-- anonymises the member and the timestamp is not identity data.

alter table public.members add column if not exists privacy_notice_accepted_at timestamptz;

create or replace function public.accept_privacy_notice()
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid      uuid := auth.uid();
  v_accepted timestamptz;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  update public.members
     set privacy_notice_accepted_at = now()
   where user_id = v_uid
     and privacy_notice_accepted_at is null;

  select m.privacy_notice_accepted_at
    into v_accepted
    from public.members m
   where m.user_id = v_uid
   limit 1;

  return v_accepted;
end;
$$;

revoke all on function public.accept_privacy_notice() from public;
grant execute on function public.accept_privacy_notice() to authenticated;
