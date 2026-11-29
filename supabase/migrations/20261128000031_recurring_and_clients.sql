-- Recurring bills (rent, wages, internet...) and the businesses a fleet collects from.
alter table money_entries add column if not exists repeats text not null default 'none' check (repeats in ('none', 'weekly', 'monthly', 'quarterly', 'yearly'));
update money_entries set repeats = 'monthly' where category in ('Rent', 'Internet & phones', 'Utilities') and repeats = 'none';

create table if not exists pickup_clients (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  kind text not null default 'business' check (kind in ('apartment', 'estate', 'hotel', 'restaurant', 'office', 'school', 'hospital', 'mall', 'market', 'factory', 'business', 'other')),
  contact_name text,
  contact_phone text,
  address text,
  ward text,
  lat numeric(9,6),
  lng numeric(9,6),
  pickup_days text[] not null default '{}',
  waste_types text[] not null default '{}',
  fee_cents bigint check (fee_cents >= 0),
  fee_period text not null default 'monthly' check (fee_period in ('per_pickup', 'weekly', 'monthly')),
  est_kg_per_pickup numeric(10,1),
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists pickup_clients_org on pickup_clients(org_id);
alter table pickup_clients enable row level security;
create policy pc_read on pickup_clients for select to authenticated using (is_super_admin() or is_fleet_of(org_id) or is_staff_of(org_id) or (org_id = auth_org() and has_role('driver')));
create policy pc_write on pickup_clients for all to authenticated
  using (org_id = auth_org() and has_role('org_admin', 'fleet_manager', 'yard_operator'))
  with check (org_id = auth_org() and has_role('org_admin', 'fleet_manager', 'yard_operator'));

insert into pickup_clients(org_id, name, kind, contact_name, contact_phone, address, ward, lat, lng, pickup_days, waste_types, fee_cents, fee_period, est_kg_per_pickup, notes)
select o.id, x.name, x.kind, x.cn, x.cp, x.addr, x.ward, x.lat, x.lng, x.days, x.waste, x.fee, x.period, x.kg, x.notes
from organizations o cross join (values
  ('Garden Estate Apartments, Block C', 'apartment', 'Mary Wairimu (caretaker)', '254711222333', 'Garden Estate Road', 'Roysambu', -1.2290, 36.8760, array['Mon','Thu'], array['PET bottles','Cardboard','Mixed'], 1500000, 'monthly', 180.0, 'Gate code at the guard house. Bins behind Block C.'),
  ('Sarova Panafric Hotel', 'hotel', 'John Mutiso (housekeeping)', '254722333444', 'Kenyatta Avenue', 'Upper Hill', -1.2925, 36.8150, array['Mon','Wed','Fri'], array['Glass bottles','PET bottles','Cardboard'], 4500000, 'monthly', 320.0, 'Loading bay on the service road. Weigh in front of their supervisor.'),
  ('Java House, Thika Road Mall', 'restaurant', 'Esther (manager)', '254733444555', 'TRM, Thika Road', 'Roysambu', -1.2196, 36.8886, array['Tue','Sat'], array['Cardboard','PET bottles'], 60000, 'per_pickup', 45.0, null),
  ('Kariobangi North Primary School', 'school', 'Head teacher', '254744555666', 'Outering Road', 'Kariobangi North', -1.2520, 36.8830, array['Fri'], array['White office paper','Cardboard'], 0, 'monthly', 60.0, 'Free pickup: school recycling club.'),
  ('Lucky Summer Estate', 'estate', 'Residents association', '254755666777', 'Lucky Summer', 'Baba Dogo', -1.2390, 36.9000, array['Sat'], array['Mixed','PET bottles','HDPE'], 2000000, 'monthly', 400.0, null)
) x(name, kind, cn, cp, addr, ward, lat, lng, days, waste, fee, period, kg, notes)
where o.is_demo and o.name = 'Kariobangi Recovery Yard' and not exists (select 1 from pickup_clients p where p.org_id = o.id);
