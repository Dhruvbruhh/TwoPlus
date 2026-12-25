-- 0044: demo requests accept a mobile number from any country.
--
-- Indian numbers stay stored as 10 digits, so existing rows and the per-phone
-- limit are unaffected. Any other number is stored as +<country code><number>
-- and must arrive with a leading + or 00. No rows are changed.

alter table public.demo_requests drop constraint demo_requests_phone_check;
alter table public.demo_requests add constraint demo_requests_phone_check
  check (phone ~ '^([6-9][0-9]{9}|\+[1-9][0-9]{7,14})$');

-- Same signature as 0038, so its grants stay in place.
create or replace function public.submit_demo_request(
  p_client_request_id uuid,
  p_name text,
  p_gym_name text,
  p_phone text,
  p_city text default null,
  p_member_count text default null,
  p_message text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_digits text := regexp_replace(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), '^00', '');
  v_phone text;
  v_row public.demo_requests;
begin
  if p_client_request_id is null then
    raise exception 'Missing request id' using errcode = '22023';
  end if;

  -- Retry of a request that already landed: same answer, no second row.
  select * into v_row from public.demo_requests where client_request_id = p_client_request_id;
  if found then
    return jsonb_build_object('reference', v_row.reference, 'created_at', v_row.created_at, 'duplicate', true);
  end if;

  if length(trim(coalesce(p_name, ''))) < 2 then
    raise exception 'Enter your name' using errcode = '22023';
  end if;
  if length(trim(coalesce(p_gym_name, ''))) < 2 then
    raise exception 'Enter your gym name' using errcode = '22023';
  end if;
  if trim(coalesce(p_phone, '')) ~ '^(\+|00)' and v_digits !~ '^91' then
    v_phone := '+' || v_digits;
  else
    -- Drop a +91 or leading 0 only when exactly 10 digits remain; never cut a longer typo down.
    v_phone := regexp_replace(v_digits, '^(91|0)([0-9]{10})$', '\2');
  end if;
  if v_phone !~ '^([6-9][0-9]{9}|\+[1-9][0-9]{7,14})$' then
    raise exception 'Enter your mobile number with its country code, like +44 7700 900123' using errcode = '22023';
  end if;

  -- shortcut: limits are per phone and platform-wide, not per IP; add a Worker
  -- or Turnstile check if spam gets past them.
  if (select count(*) from public.demo_requests
      where phone = v_phone and created_at > now() - interval '1 day') >= 3 then
    raise exception 'We already have your request. We will call you soon.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.demo_requests where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Too many requests right now. Please try again in an hour.' using errcode = 'P0001';
  end if;

  insert into public.demo_requests
    (client_request_id, reference, name, gym_name, phone, city, member_count, message)
  values (
    p_client_request_id,
    'D-' || upper(substr(replace(p_client_request_id::text, '-', ''), 1, 6)),
    left(trim(p_name), 80),
    left(trim(p_gym_name), 120),
    v_phone,
    nullif(left(trim(coalesce(p_city, '')), 80), ''),
    p_member_count,
    nullif(left(trim(coalesce(p_message, '')), 1000), '')
  )
  -- Two concurrent retries of the same request: the loser reads the winner's row.
  on conflict (client_request_id) do nothing
  returning * into v_row;

  if v_row.id is null then
    select * into v_row from public.demo_requests where client_request_id = p_client_request_id;
    return jsonb_build_object('reference', v_row.reference, 'created_at', v_row.created_at, 'duplicate', true);
  end if;
  return jsonb_build_object('reference', v_row.reference, 'created_at', v_row.created_at, 'duplicate', false);
end;
$$;
