-- Fleet only for organizations that run their own trucks.
alter table organizations add column if not exists has_fleet boolean not null default false;
update organizations o set has_fleet = true where exists (select 1 from vehicles v where v.org_id = o.id and v.active);

-- Vehicle records: make, year, insurance, inspection and odometer.
alter table vehicles
  add column if not exists make text,
  add column if not exists model text,
  add column if not exists year int check (year between 1960 and 2100),
  add column if not exists color text,
  add column if not exists insurer text,
  add column if not exists insurance_policy text,
  add column if not exists insurance_expiry date,
  add column if not exists inspection_expiry date,
  add column if not exists odometer_km numeric(10,1),
  add column if not exists fuel_type text not null default 'diesel' check (fuel_type in ('diesel', 'petrol', 'electric', 'none'));

-- Fuel log: every fill-up, so cost and consumption can be tracked per truck.
create table if not exists fuel_logs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  vehicle_id uuid not null references vehicles(id) on delete cascade,
  litres numeric(8,2) not null check (litres > 0),
  cost_cents bigint not null check (cost_cents >= 0),
  odometer_km numeric(10,1),
  station text,
  receipt_ref text,
  filled_at timestamptz not null default now(),
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists fuel_logs_vehicle on fuel_logs(vehicle_id, filled_at desc);
alter table fuel_logs enable row level security;
create policy fuel_read on fuel_logs for select to authenticated using (is_super_admin() or is_fleet_of(org_id) or is_staff_of(org_id));
create policy fuel_write on fuel_logs for insert to authenticated
  with check (org_id = auth_org() and has_role('org_admin', 'fleet_manager', 'yard_operator', 'driver'));
create policy fuel_delete on fuel_logs for delete to authenticated using (org_id = auth_org() and has_role('org_admin', 'fleet_manager'));

-- Keep the truck's odometer at the latest reading.
create or replace function fuel_bump_odometer() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.odometer_km is not null then
    update vehicles set odometer_km = greatest(coalesce(odometer_km, 0), new.odometer_km) where id = new.vehicle_id;
  end if;
  return new;
end $$;
revoke execute on function fuel_bump_odometer() from public, anon, authenticated;
drop trigger if exists fuel_odometer on fuel_logs;
create trigger fuel_odometer after insert on fuel_logs for each row execute function fuel_bump_odometer();

-- Demo vehicles get realistic records and two months of fill-ups.
do $$
declare r record; i int; odo numeric;
begin
  update vehicles v set
    make = split_part(v.make_model, ' ', 1), model = nullif(substr(v.make_model, length(split_part(v.make_model, ' ', 1)) + 2), ''),
    year = case v.reg_no when 'KDK 214M' then 2021 when 'KCX 902P' then 2017 when 'KDA 557T' then 2019 else 2022 end,
    color = case v.kind when 'pickup' then 'Silver' else 'White' end,
    insurer = case v.reg_no when 'KDK 214M' then 'Jubilee Allianz' when 'KCX 902P' then 'APA Insurance' when 'KDA 557T' then 'Britam' else 'CIC Insurance' end,
    insurance_policy = 'COM/' || upper(substr(md5(v.reg_no), 1, 8)),
    insurance_expiry = case v.reg_no when 'KDK 214M' then current_date + 210 when 'KCX 902P' then current_date + 12 when 'KDA 557T' then current_date - 9 else current_date + 95 end,
    inspection_expiry = case v.reg_no when 'KDK 214M' then current_date + 120 when 'KCX 902P' then current_date + 64 when 'KDA 557T' then current_date + 20 else current_date + 300 end
  from organizations o where o.id = v.org_id and o.is_demo and v.make is null;

  for r in select v.* from vehicles v join organizations o on o.id = v.org_id where o.is_demo and v.kind <> 'handcart'
           and not exists (select 1 from fuel_logs f where f.vehicle_id = v.id) loop
    odo := case r.reg_no when 'KDK 214M' then 84200 when 'KCX 902P' then 151300 when 'KDA 557T' then 63100 else 42800 end;
    for i in 0..8 loop
      odo := odo + 260 + floor(random() * 140);
      insert into fuel_logs(org_id, vehicle_id, litres, cost_cents, odometer_km, station, receipt_ref, filled_at, created_by)
      values (r.org_id, r.id, round((case r.kind when 'pickup' then 28 else 62 end + random() * 18)::numeric, 1), 0, odo,
              (array['Rubis Thika Road', 'TotalEnergies Kariobangi', 'Shell Outering Road', 'Ola Energy Mombasa Road'])[1 + i % 4],
              'FL' || upper(substr(md5(random()::text), 1, 6)), now() - ((60 - i * 7) || ' days')::interval, r.driver_user_id);
    end loop;
    update fuel_logs set cost_cents = round(litres * 17150) where vehicle_id = r.id and cost_cents = 0;
  end loop;
end $$;
