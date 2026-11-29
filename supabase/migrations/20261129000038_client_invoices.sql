-- More kinds of places to collect from, and simple invoices any organization can send its clients.
alter table pickup_clients drop constraint if exists pickup_clients_kind_check;
alter table pickup_clients add constraint pickup_clients_kind_check check (kind in ('apartment', 'estate', 'hotel', 'restaurant', 'office', 'school', 'hospital', 'mall', 'market', 'factory', 'business', 'church', 'mosque', 'temple', 'other'));
alter table pickup_clients add column if not exists email text;
alter table pickup_clients add column if not exists created_at timestamptz not null default now();

create table if not exists client_invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  number text,
  client_id uuid references pickup_clients(id) on delete set null,
  bill_to_name text not null,
  bill_to_email text,
  bill_to_phone text,
  bill_to_address text,
  items jsonb not null default '[]',
  tax_pct numeric not null default 0 check (tax_pct >= 0 and tax_pct <= 100),
  subtotal_cents bigint not null default 0,
  tax_cents bigint not null default 0,
  total_cents bigint not null default 0,
  notes text,
  issued_on date not null default current_date,
  due_on date,
  status text not null default 'sent' check (status in ('draft', 'sent', 'paid', 'void')),
  paid_on date,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (org_id, number)
);
create index if not exists client_invoices_org on client_invoices(org_id, issued_on desc);
alter table client_invoices enable row level security;
create policy cinv_staff on client_invoices for all to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role(variadic array['org_admin', 'finance', 'fleet_manager', 'yard_operator']::app_role[])))
  with check (is_super_admin() or (org_id = auth_org() and has_role(variadic array['org_admin', 'finance', 'fleet_manager', 'yard_operator']::app_role[])));

-- Number and totals are worked out by the database so they are always right.
create or replace function client_invoice_prepare() returns trigger language plpgsql security definer set search_path = public as $$
declare sub numeric := 0; it jsonb;
begin
  for it in select * from jsonb_array_elements(coalesce(new.items, '[]')) loop
    sub := sub + coalesce((it->>'qty')::numeric, 0) * coalesce((it->>'unit_cents')::numeric, 0);
  end loop;
  new.subtotal_cents := round(sub);
  new.tax_cents := round(sub * coalesce(new.tax_pct, 0) / 100);
  new.total_cents := new.subtotal_cents + new.tax_cents;
  if new.number is null then
    new.number := 'INV-' || lpad((coalesce((select max(substring(number from '\d+$')::int) from client_invoices where org_id = new.org_id), 0) + 1)::text, 4, '0');
  end if;
  if new.status = 'paid' and new.paid_on is null then new.paid_on := current_date; end if;
  return new;
end $$;
drop trigger if exists client_invoice_prepare on client_invoices;
create trigger client_invoice_prepare before insert or update on client_invoices for each row execute function client_invoice_prepare();

-- When an invoice is paid it shows up in Finances as income.
create or replace function client_invoice_paid() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid') then
    insert into money_entries(org_id, direction, category, description, counterparty, amount_cents, status, paid_on, reference, created_by)
    values (new.org_id, 'in', 'Collection fees', 'Invoice ' || new.number, new.bill_to_name, new.total_cents, 'paid', coalesce(new.paid_on, current_date), new.number, auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists client_invoice_paid on client_invoices;
create trigger client_invoice_paid after insert or update on client_invoices for each row execute function client_invoice_paid();

drop policy if exists cinv_staff on client_invoices;
create policy cinv_staff on client_invoices for all to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role(variadic array['org_admin', 'finance', 'fleet_manager', 'yard_operator', 'buyer', 'producer', 'auditor']::app_role[])))
  with check (is_super_admin() or (org_id = auth_org() and has_role(variadic array['org_admin', 'finance', 'fleet_manager', 'yard_operator', 'buyer', 'producer']::app_role[])));
