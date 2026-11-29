-- Who a company buys from (garages, fuel stations, insurers, parts and tyre shops) and every
-- service or repair on a vehicle, with its cost, so maintenance shows on the vehicle and in Finances.
create table if not exists vendors (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  kind text not null default 'garage' check (kind in ('garage', 'fuel', 'insurer', 'parts', 'tyres', 'inspection', 'transport', 'utilities', 'other')),
  contact_name text,
  phone text,
  email text,
  location text,
  kra_pin text,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists vendors_org on vendors(org_id);
alter table vendors enable row level security;
create policy vendors_read on vendors for select to authenticated using (is_super_admin() or (org_id = auth_org()));
create policy vendors_write on vendors for all to authenticated
  using (org_id = auth_org() and has_role('org_admin', 'fleet_manager', 'finance', 'buyer', 'producer'))
  with check (org_id = auth_org() and has_role('org_admin', 'fleet_manager', 'finance', 'buyer', 'producer'));

create table if not exists vehicle_maintenance (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  vehicle_id uuid not null references vehicles(id) on delete cascade,
  kind text not null default 'service' check (kind in ('service', 'repair', 'tyres', 'parts', 'bodywork', 'electrical', 'other')),
  description text not null,
  vendor_id uuid references vendors(id) on delete set null,
  cost_cents bigint not null default 0 check (cost_cents >= 0),
  odometer_km numeric(10,1),
  done_on date,
  status text not null default 'done' check (status in ('done', 'scheduled')),
  next_due_on date,
  next_due_km numeric(10,1),
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists vehicle_maintenance_vehicle on vehicle_maintenance(vehicle_id, done_on desc);
alter table vehicle_maintenance enable row level security;
create policy vm_read on vehicle_maintenance for select to authenticated
  using (is_super_admin() or is_fleet_of(org_id) or (org_id = auth_org() and has_role('finance', 'auditor')));
create policy vm_write on vehicle_maintenance for all to authenticated
  using (org_id = auth_org() and has_role('org_admin', 'fleet_manager'))
  with check (org_id = auth_org() and has_role('org_admin', 'fleet_manager'));

-- Remind fleet managers a week before a scheduled service.
create or replace function remind_services() returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select m.*, v.reg_no from vehicle_maintenance m join vehicles v on v.id = m.vehicle_id and v.active
           where (m.status = 'scheduled' and m.done_on - current_date in (7, 1)) or (m.next_due_on - current_date in (7, 1)) loop
    perform notify_org(r.org_id, array['org_admin', 'fleet_manager']::app_role[], 'trips',
      'Service due for ' || r.reg_no || ' on ' || to_char(coalesce(case when r.status = 'scheduled' then r.done_on end, r.next_due_on), 'DD Mon'),
      r.description, '/fleet/vehicles/' || r.vehicle_id);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function remind_services() from public, anon, authenticated;
select cron.schedule('service-reminders', '10 5 * * *', $$ select public.remind_services() $$);

-- Demo vendors and service history.
do $$
declare y uuid; g1 uuid; g2 uuid; t uuid; v record;
begin
  select id into y from organizations where is_demo and name = 'Kariobangi Recovery Yard';
  if y is null or exists (select 1 from vendors where org_id = y) then return; end if;
  insert into vendors(org_id, name, kind, contact_name, phone, location) values (y, 'Ruaraka Isuzu Service Centre', 'garage', 'Service desk', '254720111222', 'Ruaraka, Thika Road') returning id into g1;
  insert into vendors(org_id, name, kind, contact_name, phone, location) values (y, 'Juja Road Auto Spares', 'parts', 'Abdi', '254721333444', 'Juja Road') returning id into g2;
  insert into vendors(org_id, name, kind, contact_name, phone, location) values (y, 'Bridgestone Tyre Centre, Industrial Area', 'tyres', null, '254722555666', 'Industrial Area') returning id into t;
  insert into vendors(org_id, name, kind, phone, location) values
    (y, 'Rubis Thika Road', 'fuel', null, 'Thika Road'), (y, 'Jubilee Allianz', 'insurer', '254709949000', 'Upper Hill'),
    (y, 'Kenya Power', 'utilities', '254703070707', 'Nationwide');
  for v in select * from vehicles where org_id = y loop
    insert into vehicle_maintenance(org_id, vehicle_id, kind, description, vendor_id, cost_cents, odometer_km, done_on, next_due_on, next_due_km) values
      (y, v.id, 'service', 'Full service: engine oil, filters, brake check', g1, case v.kind when 'pickup' then 1850000 else 3200000 end, coalesce(v.odometer_km, 80000) - 4200, current_date - 46, current_date + 44, coalesce(v.odometer_km, 80000) + 5800),
      (y, v.id, 'tyres', 'Two rear tyres replaced', t, case v.kind when 'pickup' then 2400000 else 5600000 end, coalesce(v.odometer_km, 80000) - 1500, current_date - 19, null, null);
  end loop;
  insert into vehicle_maintenance(org_id, vehicle_id, kind, description, vendor_id, cost_cents, done_on, status)
  select y, id, 'repair', 'Clutch plate replacement', g2, 4100000, current_date + 6, 'scheduled' from vehicles where org_id = y and reg_no = 'KDA 557T';
end $$;
