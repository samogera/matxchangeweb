-- Collector payouts go through Paystack Transfers to M-Pesa (replacing Daraja B2C). SMS sending is switched off.
alter table public.collectors add column if not exists paystack_recipient text;
alter table public.payouts add column if not exists provider text not null default 'paystack';
alter table public.payouts add column if not exists fee_cents bigint;

-- Paystack references must be lowercase letters, digits, - and _.
create or replace function public.claim_payouts(p_limit integer default 10)
returns setof payouts language plpgsql security definer set search_path = public as $$
begin
  return query
  update payouts p
     set status = 'processing', attempts = attempts + 1,
         originator_conversation_id = 'mx-' || replace(p.id::text, '-', '') || '-' || (p.attempts + 1)
   where p.id in (select q.id from payouts q
                   join organizations o on o.id = q.org_id and o.payouts_enabled
                  where q.status = 'queued' and coalesce(q.next_attempt_at, now()) <= now()
                  order by q.created_at
                  limit p_limit
                  for update of q skip locked)
  returning p.*;
end $$;

-- Paystack told us how a transfer ended. The yard's float carries the transfer fee, so the collector gets the full amount.
create or replace function public.record_transfer_result(p_reference text, p_ok boolean, p_desc text, p_transfer_code text, p_fee_cents bigint, p_raw jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare po payouts%rowtype;
begin
  select * into po from payouts where originator_conversation_id = p_reference for update;
  if not found then return; end if;
  update payout_attempts set result = p_raw where originator_conversation_id = p_reference;
  if po.status = 'paid' then return; end if;
  if p_ok then
    update payouts set status = 'paid', mpesa_receipt = p_transfer_code, result_code = 0, result_desc = p_desc, paid_at = now(), fee_cents = p_fee_cents
     where id = po.id;
    if coalesce(p_fee_cents, 0) > 0 then
      insert into wallet_entries(org_id, kind, amount_cents, description, reference)
      values (po.org_id, 'fee', -p_fee_cents, 'Transfer fee for payout to ' || coalesce((select full_name from collectors where id = po.collector_id), 'collector'), p_transfer_code);
    end if;
  else
    update payouts set status = 'failed', result_code = 1, result_desc = coalesce(p_desc, 'Paystack could not send it') where id = po.id;
  end if;
end $$;
revoke all on function public.record_transfer_result(text, boolean, text, text, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.record_transfer_result(text, boolean, text, text, bigint, jsonb) to service_role;

-- No SMS for now: stop the SMS worker.
do $$ begin perform cron.unschedule('sms-dispatch'); exception when others then null; end $$;
