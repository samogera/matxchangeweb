-- Paystack payments: client invoices, marketplace order invoices, wallet top-ups and plan invoices.
-- Rows are written only by the `paystack` edge function (service role). A payment is applied only
-- after the function has re-checked it with Paystack's verify API.

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  purpose text not null check (purpose in ('client_invoice', 'order_invoice', 'wallet_topup', 'plan')),
  target_id uuid,
  org_id uuid references public.organizations(id) on delete set null,
  payer_org_id uuid references public.organizations(id) on delete set null,
  amount_cents bigint not null check (amount_cents >= 100),
  fee_cents bigint,
  currency text not null default 'KES',
  email text,
  status text not null default 'pending' check (status in ('pending', 'success', 'failed', 'abandoned')),
  channel text,
  paystack_id bigint,
  gateway_response text,
  paid_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists payments_org_idx on public.payments (org_id, created_at desc);
create index if not exists payments_payer_idx on public.payments (payer_org_id, created_at desc);
create index if not exists payments_target_idx on public.payments (target_id);
alter table public.payments enable row level security;
drop policy if exists payments_read on public.payments;
create policy payments_read on public.payments for select using (
  (select is_super_admin())
  or ((org_id = (select auth_org()) or payer_org_id = (select auth_org()))
      and has_role('org_admin', 'finance', 'auditor', 'buyer', 'fleet_manager', 'yard_operator', 'producer'))
);

-- Pay links for client invoices: long random token, so the public pay page can't be guessed.
alter table public.client_invoices add column if not exists pay_token text;
update public.client_invoices set pay_token = replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '') where pay_token is null;
alter table public.client_invoices alter column pay_token set default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
alter table public.client_invoices alter column pay_token set not null;
create unique index if not exists client_invoices_pay_token_key on public.client_invoices (pay_token);

-- Plan requests: an organization asks for a plan, MatXchange sends an invoice, the org pays it.
create table if not exists public.plan_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  plan text not null check (plan in ('starter', 'growth', 'enterprise')),
  billing text not null default 'monthly' check (billing in ('monthly', 'quarterly', 'yearly')),
  notes text,
  status text not null default 'requested' check (status in ('requested', 'invoiced', 'paid', 'cancelled')),
  invoice_no text unique,
  amount_cents bigint check (amount_cents is null or amount_cents >= 100),
  due_on date,
  pay_token text not null unique default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  requested_by uuid default auth.uid(),
  invoiced_by uuid,
  invoiced_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists plan_requests_org_idx on public.plan_requests (org_id, created_at desc);
alter table public.plan_requests enable row level security;
drop policy if exists plan_req_read on public.plan_requests;
create policy plan_req_read on public.plan_requests for select using (
  (select is_super_admin()) or (org_id = (select auth_org()) and has_role('org_admin', 'finance', 'auditor'))
);
drop policy if exists plan_req_insert on public.plan_requests;
create policy plan_req_insert on public.plan_requests for insert with check (
  org_id = (select auth_org()) and has_role('org_admin', 'finance') and status = 'requested' and amount_cents is null and invoice_no is null
);
drop policy if exists plan_req_cancel on public.plan_requests;
create policy plan_req_cancel on public.plan_requests for update using (
  org_id = (select auth_org()) and has_role('org_admin', 'finance') and status = 'requested'
) with check (status in ('requested', 'cancelled') and amount_cents is null);
drop policy if exists plan_req_super on public.plan_requests;
create policy plan_req_super on public.plan_requests for all using ((select is_super_admin())) with check ((select is_super_admin()));

create sequence if not exists public.plan_invoice_seq;

-- Super admin turns a request into an invoice.
create or replace function public.invoice_plan_request(p_id uuid, p_amount_cents bigint, p_due_on date default null)
returns text language plpgsql security definer set search_path = public as $$
declare n text;
begin
  if not is_super_admin() then raise exception 'only MatXchange admins can send plan invoices'; end if;
  if p_amount_cents < 100 then raise exception 'amount must be at least KES 1'; end if;
  n := 'MXP-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('plan_invoice_seq')::text, 4, '0');
  update plan_requests
     set status = 'invoiced', amount_cents = p_amount_cents, due_on = coalesce(p_due_on, current_date + 7),
         invoice_no = coalesce(invoice_no, n), invoiced_by = auth.uid(), invoiced_at = now()
   where id = p_id and status in ('requested', 'invoiced')
  returning invoice_no into n;
  if n is null then raise exception 'request not found or already paid'; end if;
  return n;
end $$;
revoke all on function public.invoice_plan_request(uuid, bigint, date) from public, anon;
grant execute on function public.invoice_plan_request(uuid, bigint, date) to authenticated;

-- Applies a payment Paystack has confirmed. Idempotent: a second call for the same reference does nothing.
create or replace function public.apply_payment(
  p_reference text, p_status text, p_amount_cents bigint, p_fee_cents bigint,
  p_channel text, p_paystack_id bigint, p_response text, p_paid_at timestamptz
) returns jsonb language plpgsql security definer set search_path = public as $$
declare p payments%rowtype; label text; pr plan_requests%rowtype;
begin
  select * into p from payments where reference = p_reference for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'unknown reference'); end if;
  if p.status = 'success' then
    return jsonb_build_object('ok', true, 'status', 'success', 'purpose', p.purpose, 'target_id', p.target_id, 'already', true);
  end if;

  if p_status <> 'success' or p_amount_cents < p.amount_cents then
    update payments set status = case when p_status in ('failed', 'abandoned') then p_status else status end,
           gateway_response = p_response, channel = coalesce(p_channel, channel), updated_at = now()
     where id = p.id;
    return jsonb_build_object('ok', true, 'status', case when p_status = 'success' then 'failed' else p_status end, 'purpose', p.purpose, 'target_id', p.target_id);
  end if;

  update payments set status = 'success', fee_cents = p_fee_cents, channel = p_channel, paystack_id = p_paystack_id,
         gateway_response = p_response, paid_at = coalesce(p_paid_at, now()), updated_at = now()
   where id = p.id;
  label := case when p_channel = 'mobile_money' then 'mobile money' when p_channel is null then 'Paystack' else p_channel end;

  if p.purpose = 'client_invoice' then
    update client_invoices set status = 'paid', paid_on = (coalesce(p_paid_at, now()) at time zone 'Africa/Nairobi')::date
     where id = p.target_id returning 'Invoice ' || number || ' paid by ' || label into label;
    insert into wallet_entries(org_id, kind, amount_cents, description, reference)
      values (p.org_id, 'sale_receipt', p.amount_cents, coalesce(label, 'Invoice paid'), p.reference);
  elsif p.purpose = 'order_invoice' then
    update invoices set status = 'paid', paid_at = coalesce(p_paid_at, now()), payment_ref = p.reference
     where id = p.target_id returning 'Invoice ' || invoice_no || ' paid by the buyer' into label;
    insert into wallet_entries(org_id, kind, amount_cents, description, reference)
      values (p.org_id, 'sale_receipt', p.amount_cents, coalesce(label, 'Marketplace sale paid'), p.reference);
  elsif p.purpose = 'wallet_topup' then
    insert into wallet_entries(org_id, kind, amount_cents, description, reference, created_by)
      values (p.org_id, 'topup', p.amount_cents, 'Float top-up by ' || label, p.reference, p.created_by);
  elsif p.purpose = 'plan' then
    update plan_requests set status = 'paid', paid_at = coalesce(p_paid_at, now()) where id = p.target_id returning * into pr;
    if found then update organizations set plan = pr.plan where id = pr.org_id; end if;
  end if;

  -- Paystack's fee comes off what lands in the wallet; plan payments go to MatXchange, not a wallet.
  if coalesce(p_fee_cents, 0) > 0 and p.purpose <> 'plan' and p.org_id is not null then
    insert into wallet_entries(org_id, kind, amount_cents, description, reference)
      values (p.org_id, 'fee', -p_fee_cents, 'Paystack fee', p.reference);
  end if;

  return jsonb_build_object('ok', true, 'status', 'success', 'purpose', p.purpose, 'target_id', p.target_id);
end $$;
revoke all on function public.apply_payment(text, text, bigint, bigint, text, bigint, text, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_payment(text, text, bigint, bigint, text, bigint, text, timestamptz) to service_role;

-- Audit trail for the new tables, like the rest of the money tables.
drop trigger if exists payments_audit on public.payments;
create trigger payments_audit after insert or update or delete on public.payments for each row execute function write_audit();
drop trigger if exists plan_requests_audit on public.plan_requests;
create trigger plan_requests_audit after insert or update or delete on public.plan_requests for each row execute function write_audit();
