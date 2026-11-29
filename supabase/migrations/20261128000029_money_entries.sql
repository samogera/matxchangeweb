-- Money in and out that MatXchange doesn't already record: bills, rent, salaries, wages, other income.
-- Together with payouts, fuel, invoices and purchases this gives every organization its profit and spending.
create table if not exists money_entries (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  direction text not null check (direction in ('in', 'out')),
  category text not null,
  description text not null,
  counterparty text,
  amount_cents bigint not null check (amount_cents > 0),
  status text not null default 'paid' check (status in ('paid', 'due')),
  due_on date,
  paid_on date,
  reference text,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists money_entries_org on money_entries(org_id, created_at desc);
alter table money_entries enable row level security;
create policy money_read on money_entries for select to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role('org_admin', 'finance', 'buyer', 'producer', 'fleet_manager', 'auditor')));
create policy money_write on money_entries for all to authenticated
  using (org_id = auth_org() and has_role('org_admin', 'finance', 'buyer', 'producer'))
  with check (org_id = auth_org() and has_role('org_admin', 'finance', 'buyer', 'producer'));

-- Any organization member who manages money or the fleet can see their own org's fuel costs.
drop policy if exists fuel_read on fuel_logs;
create policy fuel_read on fuel_logs for select to authenticated
  using (is_super_admin() or is_fleet_of(org_id) or is_staff_of(org_id) or (org_id = auth_org() and has_role('buyer', 'producer')));

-- Demo bills and income so every demo organization has a profit and loss to look at.
insert into money_entries(org_id, direction, category, description, counterparty, amount_cents, status, due_on, paid_on, reference)
select o.id, x.dir, x.cat, x.descr, x.cp, x.amt, x.st, current_date + x.due, case when x.st = 'paid' then current_date - x.ago end, 'DEMO-' || upper(substr(md5(o.id::text || x.descr), 1, 6))
from organizations o
cross join (values
  ('out', 'Rent', 'Yard rent, November', 'Kariobangi Landlords Ltd', 8500000, 'paid', 0, 26),
  ('out', 'Wages', 'Sorters and loaders, weekly wages', 'Casual staff', 4200000, 'paid', 0, 5),
  ('out', 'Utilities', 'Kenya Power, yard lighting and baler', 'Kenya Power', 1860000, 'paid', 0, 12),
  ('out', 'Licences', 'County waste handling permit renewal', 'Nairobi City County', 2500000, 'due', 9, 0),
  ('out', 'Maintenance', 'Baler hydraulic service', 'Hydratech Kenya', 3400000, 'due', 4, 0),
  ('out', 'Internet & phones', 'Safaricom business bundle', 'Safaricom', 450000, 'paid', 0, 18),
  ('in', 'Other income', 'Scrap metal sold to walk-in buyer', 'Walk-in buyer', 1250000, 'paid', 0, 9)
) x(dir, cat, descr, cp, amt, st, due, ago)
where o.is_demo and o.kind in ('yard', 'aggregator')
  and not exists (select 1 from money_entries m where m.org_id = o.id);

insert into money_entries(org_id, direction, category, description, counterparty, amount_cents, status, due_on, paid_on)
select o.id, x.dir, x.cat, x.descr, x.cp, x.amt, x.st, current_date + x.due, case when x.st = 'paid' then current_date - x.ago end
from organizations o
cross join (values
  ('in', 'Sales', 'Washed PET flakes to Kenyan bottlers', 'Pwani Beverages Ltd', 186000000, 'paid', 0, 11),
  ('in', 'Sales', 'Pellets, export lot 14', 'Mombasa export agent', 94000000, 'due', 14, 0),
  ('out', 'Energy', 'Factory power, November', 'Kenya Power', 21000000, 'paid', 0, 6),
  ('out', 'Wages', 'Factory payroll', 'Staff', 38000000, 'paid', 0, 2),
  ('out', 'Logistics', 'Third-party haulage', 'Siginon Freight', 6200000, 'due', 6, 0)
) x(dir, cat, descr, cp, amt, st, due, ago)
where o.is_demo and o.kind = 'recycler'
  and not exists (select 1 from money_entries m where m.org_id = o.id);
