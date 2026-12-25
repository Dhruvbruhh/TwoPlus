-- Refund a confirmed payment.
--
-- Balances, collections and the day close all sum payments whose status is
-- 'paid', so a refund flips that status to 'refunded' and every total follows.
-- What a direct row update lacks, and this adds: a required reason, an activity
-- entry, a refusal for pending or failed payments, and a safe retry.
--
-- shortcut: whole-payment refunds only. A partial refund needs a refunds table
-- that every total subtracts; build that when a gym asks for part refunds.
-- shortcut: a refund counts on the payment's own date in the day close, not on
-- the refund date; move it to its own dated row with the partial-refund table.

create or replace function public.refund_payment(
  p_payment_id uuid,
  p_reason text
)
returns public.payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.payments;
  v_reason text := left(trim(coalesce(p_reason, '')), 500);
begin
  select * into v_row from public.payments where id = p_payment_id for update;
  if not found or not public.org_has_role(v_row.organization_id, 'owner', 'manager', 'finance') then
    raise exception 'You do not have permission to refund payments' using errcode = '42501';
  end if;
  -- A retry after a lost response returns the refund already made.
  if v_row.status = 'refunded' then
    return v_row;
  end if;
  if v_row.status <> 'paid' then
    raise exception 'Only a confirmed payment can be refunded';
  end if;
  if length(v_reason) < 3 then
    raise exception 'Enter a reason for the refund';
  end if;

  update public.payments
     set status = 'refunded', updated_at = now()
   where id = p_payment_id
  returning * into v_row;

  perform public.log_activity(
    v_row.organization_id, v_row.member_id, 'payment.refunded',
    jsonb_build_object('payment_id', v_row.id, 'amount_minor', v_row.amount_minor,
                       'method', v_row.method, 'reason', v_reason)
  );
  return v_row;
end;
$$;

revoke execute on function public.refund_payment(uuid, text) from public, anon;
grant execute on function public.refund_payment(uuid, text) to authenticated;
