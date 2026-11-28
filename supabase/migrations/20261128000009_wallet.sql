-- Wallet: how each organization funds payouts, its float balance and full money history.
-- Only masked identifiers are stored (last 4 digits). Full card or account numbers never touch this database.

create type pay_method_kind as enum ('mpesa', 'bank', 'card');
create type wallet_entry_kind as enum ('topup', 'payout', 'fee', 'refund', 'adjustment', 'sale_receipt');

create table payment_methods (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  kind pay_method_kind not null,
  label text not null,                       -- "M-Pesa B2C float", "Equity payroll account"
  provider text,                             -- Safaricom, Equity Bank, Visa, Mastercard…
  holder_name text,
  last4 text check (last4 ~ '^[0-9]{4}$'),
  shortcode text,                            -- M-Pesa paybill/B2C shortcode (public business number)
  branch text,
  expiry text check (expiry ~ '^(0[1-9]|1[0-2])/[0-9]{2}$'),
  is_default boolean not null default false,
  active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index on payment_methods(org_id);
create unique index one_default_method on payment_methods(org_id) where is_default and active;

create table wallet_entries (
  id bigint generated always as identity primary key,
  org_id uuid not null references organizations(id) on delete cascade,
  method_id uuid references payment_methods(id) on delete set null,
  kind wallet_entry_kind not null,
  amount_cents bigint not null check (amount_cents <> 0),   -- + money in, - money out
  description text not null,
  reference text,
  payout_id uuid unique references payouts(id),             -- one ledger line per paid payout
  created_by uuid references auth.users(id),
  at timestamptz not null default now()
);
create index on wallet_entries(org_id, at desc);

-- Balance reported by the provider itself (e.g. Daraja AccountBalance), kept for reconciliation
create table balance_snapshots (
  id bigint generated always as identity primary key,
  org_id uuid not null references organizations(id) on delete cascade,
  method_id uuid references payment_methods(id) on delete set null,
  balance_cents bigint not null,
  source text not null default 'provider',
  at timestamptz not null default now()
);
create index on balance_snapshots(org_id, at desc);

-- Collectors choose how they are paid (M-Pesa by default)
alter table collectors
  add column payout_method pay_method_kind not null default 'mpesa' check (payout_method in ('mpesa', 'bank')),
  add column bank_name text,
  add column bank_account_last4 text check (bank_account_last4 ~ '^[0-9]{4}$');

-- Every paid payout writes one ledger line automatically
create or replace function ledger_on_payout() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    insert into wallet_entries(org_id, method_id, kind, amount_cents, description, reference, payout_id)
    select new.org_id, (select id from payment_methods where org_id = new.org_id and kind = 'mpesa' and active order by is_default desc limit 1),
           'payout', -new.amount_cents,
           'Payout to ' || coalesce((select full_name from collectors where id = new.collector_id), 'collector'),
           new.mpesa_receipt, new.id
    on conflict (payout_id) do nothing;
  end if;
  return new;
end $$;
create trigger payouts_ledger after update on payouts for each row execute function ledger_on_payout();

create or replace function record_topup(p_method uuid, p_amount_cents bigint, p_reference text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare m payment_methods%rowtype;
begin
  select * into m from payment_methods where id = p_method and active;
  if not found then raise exception 'unknown payment method'; end if;
  perform require_role(m.org_id, 'finance', 'org_admin');
  if p_amount_cents <= 0 then raise exception 'amount must be positive'; end if;
  if coalesce(trim(p_reference), '') = '' then raise exception 'a transaction reference is required'; end if;
  insert into wallet_entries(org_id, method_id, kind, amount_cents, description, reference, created_by)
  values (m.org_id, m.id, 'topup', p_amount_cents, coalesce(nullif(p_note, ''), 'Float top-up from ' || m.label), p_reference, auth.uid());
end $$;

create or replace function set_default_method(p_method uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m payment_methods%rowtype;
begin
  select * into m from payment_methods where id = p_method and active;
  if not found then raise exception 'unknown payment method'; end if;
  perform require_role(m.org_id, 'finance', 'org_admin');
  update payment_methods set is_default = false where org_id = m.org_id and is_default;
  update payment_methods set is_default = true where id = m.id;
end $$;

create or replace view v_wallet with (security_invoker = true) as
select o.id as org_id,
       coalesce((select sum(amount_cents) from wallet_entries w where w.org_id = o.id), 0) as balance_cents,
       coalesce((select sum(amount_cents) from wallet_entries w where w.org_id = o.id and w.amount_cents > 0 and w.at >= now() - interval '30 days'), 0) as in_30d_cents,
       coalesce((select -sum(amount_cents) from wallet_entries w where w.org_id = o.id and w.amount_cents < 0 and w.at >= now() - interval '30 days'), 0) as out_30d_cents,
       coalesce((select sum(amount_cents) from payouts p where p.org_id = o.id and p.status in ('pending_approval', 'queued', 'processing')), 0) as committed_cents,
       (select balance_cents from balance_snapshots b where b.org_id = o.id order by at desc limit 1) as provider_balance_cents,
       (select at from balance_snapshots b where b.org_id = o.id order by at desc limit 1) as provider_balance_at
  from organizations o;

alter table payment_methods enable row level security;
alter table wallet_entries enable row level security;
alter table balance_snapshots enable row level security;

create policy pm_read on payment_methods for select to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role('org_admin', 'finance', 'auditor')));
create policy pm_write on payment_methods for all to authenticated
  using (org_id = auth_org() and has_role('org_admin', 'finance'))
  with check (org_id = auth_org() and has_role('org_admin', 'finance'));
create policy we_read on wallet_entries for select to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role('org_admin', 'finance', 'auditor')));
create policy bs_read on balance_snapshots for select to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role('org_admin', 'finance', 'auditor')));

revoke execute on function ledger_on_payout() from public, anon, authenticated;
revoke execute on function record_topup(uuid, bigint, text, text), set_default_method(uuid) from public, anon;
grant execute on function record_topup(uuid, bigint, text, text), set_default_method(uuid) to authenticated;

create trigger payment_methods_audit after insert or update or delete on payment_methods for each row execute function write_audit();
create trigger wallet_entries_immutable before update or delete on wallet_entries for each row execute function block_audit_changes();
