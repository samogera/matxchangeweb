-- Logbook details, how a vehicle is tracked, fuel level, and every document a vehicle carries
-- (insurance, inspection, county and NEMA licences, logbook) with uploads and expiry reminders.

alter table vehicles
  add column if not exists chassis_no text,
  add column if not exists engine_no text,
  add column if not exists body_type text,
  add column if not exists logbook_no text,
  add column if not exists owner_name text,
  add column if not exists registered_on date,
  add column if not exists last_inspected_on date,
  add column if not exists tracking_mode text not null default 'manual' check (tracking_mode in ('manual', 'driver_app', 'gps_device')),
  add column if not exists gps_device_id text,
  add column if not exists fuel_tank_l numeric(6,1),
  add column if not exists fuel_level_pct numeric(5,1) check (fuel_level_pct between 0 and 100),
  add column if not exists fuel_level_at timestamptz;

alter table trips add column if not exists revenue_cents bigint check (revenue_cents >= 0);

create table if not exists vehicle_documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  vehicle_id uuid not null references vehicles(id) on delete cascade,
  kind text not null check (kind in ('logbook', 'insurance', 'inspection', 'county_license', 'nema_license', 'ntsa', 'other')),
  number text,
  issuer text,
  issued_on date,
  expires_on date,
  file_path text,
  notes text,
  added_by uuid references auth.users(id) default auth.uid(),
  added_by_org uuid references organizations(id),
  reminded_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists vehicle_documents_vehicle on vehicle_documents(vehicle_id, kind);
create index if not exists vehicle_documents_expiry on vehicle_documents(expires_on) where expires_on is not null;
alter table vehicle_documents enable row level security;

-- Fleet staff manage their own vehicles' documents. Regulators (counties, NEMA) see every vehicle and
-- can issue licences; they can only change the documents they added.
create policy vdoc_fleet on vehicle_documents for all to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role('org_admin', 'fleet_manager')))
  with check (is_super_admin() or (org_id = auth_org() and has_role('org_admin', 'fleet_manager')));
create policy vdoc_fleet_read on vehicle_documents for select to authenticated using (is_fleet_of(org_id) or is_staff_of(org_id));
create policy vdoc_reg_read on vehicle_documents for select to authenticated using (has_role('regulator'));
create policy vdoc_reg_write on vehicle_documents for insert to authenticated
  with check (has_role('regulator') and kind in ('county_license', 'nema_license', 'inspection') and added_by_org = auth_org());
create policy vdoc_reg_edit on vehicle_documents for update to authenticated
  using (has_role('regulator') and added_by_org = auth_org()) with check (has_role('regulator') and added_by_org = auth_org());
create policy vdoc_reg_delete on vehicle_documents for delete to authenticated using (has_role('regulator') and added_by_org = auth_org());
create policy veh_regulator on vehicles for select to authenticated using (has_role('regulator'));

-- Private bucket: files sit under <org_id>/<vehicle_id>/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vehicle-docs', 'vehicle-docs', false, 10485760, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 10485760, allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
create policy vdocs_read on storage.objects for select to authenticated
  using (bucket_id = 'vehicle-docs' and (is_super_admin() or has_role('regulator') or is_fleet_of(((storage.foldername(name))[1])::uuid)));
create policy vdocs_write on storage.objects for insert to authenticated
  with check (bucket_id = 'vehicle-docs' and (has_role('regulator') or (((storage.foldername(name))[1])::uuid = auth_org() and has_role('org_admin', 'fleet_manager'))));
create policy vdocs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'vehicle-docs' and ((storage.foldername(name))[1])::uuid = auth_org() and has_role('org_admin', 'fleet_manager'));

-- Keep the vehicle's insurance and inspection dates in step with the newest document of that kind.
create or replace function vdoc_sync() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'insurance' and new.expires_on is not null then
    update vehicles set insurance_expiry = greatest(coalesce(insurance_expiry, new.expires_on), new.expires_on),
      insurer = coalesce(new.issuer, insurer), insurance_policy = coalesce(new.number, insurance_policy) where id = new.vehicle_id;
  elsif new.kind = 'inspection' then
    update vehicles set inspection_expiry = coalesce(greatest(inspection_expiry, new.expires_on), new.expires_on, inspection_expiry),
      last_inspected_on = coalesce(greatest(last_inspected_on, new.issued_on), new.issued_on, last_inspected_on) where id = new.vehicle_id;
  elsif new.kind = 'logbook' and new.number is not null then
    update vehicles set logbook_no = new.number where id = new.vehicle_id;
  end if;
  if new.added_by_org is not null and new.added_by_org <> new.org_id then
    perform notify_org(new.org_id, array['org_admin', 'fleet_manager']::app_role[], 'trips',
      (select name from organizations where id = new.added_by_org) || ' added a ' || replace(new.kind, '_', ' ') || ' for ' || (select reg_no from vehicles where id = new.vehicle_id),
      coalesce('Valid to ' || to_char(new.expires_on, 'DD Mon YYYY') || '.', null), '/fleet/vehicles/' || new.vehicle_id);
  end if;
  return new;
end $$;
revoke execute on function vdoc_sync() from public, anon, authenticated;
drop trigger if exists vdoc_sync on vehicle_documents;
create trigger vdoc_sync after insert on vehicle_documents for each row execute function vdoc_sync();

-- Daily: remind fleet managers 30 days, 7 days and 1 day before a document or the insurance/inspection runs out.
create or replace function remind_expiring_documents() returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in
    select d.id, d.org_id, d.vehicle_id, v.reg_no, d.kind, d.expires_on, d.expires_on - current_date as days
    from vehicle_documents d join vehicles v on v.id = d.vehicle_id and v.active
    where d.expires_on - current_date in (30, 7, 1, 0) and (d.reminded_at is null or d.reminded_at::date < current_date)
      and not exists (select 1 from vehicle_documents n where n.vehicle_id = d.vehicle_id and n.kind = d.kind and n.expires_on > d.expires_on)
  loop
    perform notify_org(r.org_id, array['org_admin', 'fleet_manager']::app_role[], 'trips',
      initcap(replace(r.kind, '_', ' ')) || ' for ' || r.reg_no || case when r.days = 0 then ' expires today' when r.days = 1 then ' expires tomorrow' else ' expires in ' || r.days || ' days' end,
      'Renew it and upload the new document so the truck can keep moving loads.', '/fleet/vehicles/' || r.vehicle_id);
    update vehicle_documents set reminded_at = now() where id = r.id;
    n := n + 1;
  end loop;
  -- Vehicles whose dates were typed in directly, without a document record.
  for r in
    select v.id, v.org_id, v.reg_no, x.what, x.d, x.d - current_date as days from vehicles v
    cross join lateral (values ('Insurance', v.insurance_expiry), ('Inspection', v.inspection_expiry)) x(what, d)
    where v.active and x.d - current_date in (30, 7, 1, 0)
      and not exists (select 1 from vehicle_documents d where d.vehicle_id = v.id and d.kind = lower(x.what) and d.expires_on = x.d)
      and not exists (select 1 from user_notifications u join profiles p on p.id = u.user_id where p.org_id = v.org_id
                      and u.title like x.what || ' for ' || v.reg_no || '%' and u.created_at::date = current_date)
  loop
    perform notify_org(r.org_id, array['org_admin', 'fleet_manager']::app_role[], 'trips',
      r.what || ' for ' || r.reg_no || case when r.days = 0 then ' expires today' when r.days = 1 then ' expires tomorrow' else ' expires in ' || r.days || ' days' end,
      'Renew it and upload the new document so the truck can keep moving loads.', '/fleet/vehicles/' || r.id);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function remind_expiring_documents() from public, anon, authenticated;
select cron.schedule('vehicle-doc-reminders', '0 5 * * *', $$ select public.remind_expiring_documents() $$);

-- Demo: logbook details, tracking modes, fuel levels, trip revenue and a few documents.
do $$
declare rv record;
begin
  for rv in select vh.* from vehicles vh join organizations o on o.id = vh.org_id where o.is_demo loop
    update vehicles set
      chassis_no = upper(substr(md5(rv.reg_no || 'c'), 1, 17)), engine_no = upper(substr(md5(rv.reg_no || 'e'), 1, 10)),
      body_type = case rv.kind when 'pickup' then 'Pick-up' when 'lorry' then 'Lorry, flat bed' else 'Box body' end,
      logbook_no = 'NTSA-' || upper(substr(md5(rv.reg_no || 'l'), 1, 8)), owner_name = (select name from organizations where id = rv.org_id),
      registered_on = make_date(coalesce(rv.year, 2020), 3, 14),
      last_inspected_on = coalesce(rv.inspection_expiry, current_date + 180) - 365,
      tracking_mode = case when rv.driver_user_id is not null then 'driver_app' when rv.reg_no = 'KDA 557T' then 'gps_device' else 'manual' end,
      gps_device_id = case when rv.reg_no = 'KDA 557T' then 'TELTONIKA-FMB920-358480' end,
      fuel_tank_l = case rv.kind when 'pickup' then 80 when 'lorry' then 200 else 140 end,
      fuel_level_pct = case rv.reg_no when 'KDK 214M' then 62 when 'KCX 902P' then 88 when 'KDA 557T' then 15 else 47 end,
      fuel_level_at = now() - interval '25 minutes'
    where id = rv.id;
    insert into vehicle_documents(org_id, vehicle_id, kind, number, issuer, issued_on, expires_on, added_by_org)
    values (rv.org_id, rv.id, 'logbook', 'NTSA-' || upper(substr(md5(rv.reg_no || 'l'), 1, 8)), 'NTSA', make_date(coalesce(rv.year, 2020), 3, 14), null, rv.org_id),
           (rv.org_id, rv.id, 'insurance', rv.insurance_policy, rv.insurer, rv.insurance_expiry - 365, rv.insurance_expiry, rv.org_id),
           (rv.org_id, rv.id, 'inspection', 'INSP-' || upper(substr(md5(rv.reg_no || 'i'), 1, 6)), 'NTSA Likoni Road inspection centre', rv.inspection_expiry - 365, rv.inspection_expiry, rv.org_id);
  end loop;
  insert into vehicle_documents(org_id, vehicle_id, kind, number, issuer, issued_on, expires_on, added_by_org)
  select v.org_id, v.id, 'county_license', 'NCC-WTL-' || upper(substr(md5(v.reg_no || 'w'), 1, 6)), 'Nairobi City County · Environment', current_date - 340,
         current_date + case v.reg_no when 'KDK 214M' then 25 else 140 end, (select id from organizations where is_demo and kind = 'county' limit 1)
  from vehicles v join organizations o on o.id = v.org_id and o.is_demo where v.kind <> 'pickup';
  update trips t set revenue_cents = round(t.load_kg * case when t.material_summary ilike '%pet%' then 3300 when t.material_summary ilike '%card%' then 1600 else 2400 end)
  where t.org_id in (select id from organizations where is_demo) and t.revenue_cents is null;
end $$;
