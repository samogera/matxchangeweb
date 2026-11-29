-- Drivers report problems with their vehicle and send renewed documents (licence, insurance, inspection...).
-- Fleet managers see them in one inbox; accepting a renewal updates the vehicle or driver record.
create table if not exists driver_reports (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  vehicle_id uuid references vehicles(id) on delete set null,
  driver_user_id uuid references auth.users(id) on delete set null,
  type text not null check (type in ('issue', 'renewal')),
  kind text not null check (kind in ('mechanical', 'tyres', 'accident', 'breakdown', 'fuel', 'insurance', 'inspection', 'county_license', 'nema_license', 'driver_licence', 'psv_badge', 'other')),
  urgency text not null default 'normal' check (urgency in ('low', 'normal', 'urgent')),
  description text,
  number text,
  issuer text,
  expires_on date,
  file_path text,
  status text not null default 'open' check (status in ('open', 'seen', 'accepted', 'rejected', 'resolved')),
  manager_note text,
  handled_by uuid references auth.users(id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists driver_reports_org on driver_reports(org_id, status, created_at desc);
create index if not exists driver_reports_driver on driver_reports(driver_user_id, created_at desc);
alter table driver_reports enable row level security;
create policy dr_fleet on driver_reports for all to authenticated
  using (is_super_admin() or ((org_id = auth_org()) and has_role(variadic array['org_admin', 'fleet_manager']::app_role[])))
  with check (is_super_admin() or ((org_id = auth_org()) and has_role(variadic array['org_admin', 'fleet_manager']::app_role[])));
create policy dr_driver_read on driver_reports for select to authenticated using (driver_user_id = auth.uid());
create policy dr_driver_insert on driver_reports for insert to authenticated
  with check (driver_user_id = auth.uid() and org_id = auth_org() and status = 'open'
    and (vehicle_id is null or vehicle_id in (select id from vehicles where driver_user_id = auth.uid())));

-- Drivers can see the documents of the vehicle they drive.
create policy vdoc_driver_read on vehicle_documents for select to authenticated
  using (vehicle_id in (select id from vehicles where driver_user_id = auth.uid()));

-- Uploads from drivers go to vehicle-docs/<org>/driver-reports/<user>/...
create policy vdocs_driver_write on storage.objects for insert to authenticated
  with check (bucket_id = 'vehicle-docs' and (storage.foldername(name))[1]::uuid = auth_org()
    and (storage.foldername(name))[2] = 'driver-reports' and (storage.foldername(name))[3] = auth.uid()::text);
create policy vdocs_driver_read on storage.objects for select to authenticated
  using (bucket_id = 'vehicle-docs' and (storage.foldername(name))[2] = 'driver-reports' and (storage.foldername(name))[3] = auth.uid()::text);

create or replace function driver_report_notify() returns trigger language plpgsql security definer set search_path = public as $$
declare reg text; who text;
begin
  select reg_no into reg from vehicles where id = new.vehicle_id;
  select full_name into who from profiles where id = new.driver_user_id;
  perform notify_org(new.org_id, array['org_admin', 'fleet_manager']::app_role[], 'trips',
    case when new.type = 'renewal' then coalesce(who, 'A driver') || ' sent a renewed ' || replace(new.kind, '_', ' ')
         else case when new.urgency = 'urgent' then 'Urgent: ' else '' end || coalesce(who, 'A driver') || ' reported a ' || replace(new.kind, '_', ' ') || ' problem' end
      || coalesce(' on ' || reg, ''),
    coalesce(left(new.description, 180), case when new.expires_on is not null then 'Valid to ' || to_char(new.expires_on, 'DD Mon YYYY') || '. Check and accept it.' end),
    '/fleet/reports');
  return new;
end $$;
drop trigger if exists driver_report_notify on driver_reports;
create trigger driver_report_notify after insert on driver_reports for each row execute function driver_report_notify();

-- Manager handles a report. Accepting a renewal writes it to the vehicle or driver record.
create or replace function handle_driver_report(p_id uuid, p_action text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r driver_reports;
begin
  select * into r from driver_reports where id = p_id;
  if r.id is null then raise exception 'Report not found.'; end if;
  if not (is_super_admin() or (r.org_id = auth_org() and has_role(variadic array['org_admin', 'fleet_manager']::app_role[]))) then
    raise exception 'Only the fleet manager can do this.';
  end if;
  if p_action not in ('seen', 'accepted', 'rejected', 'resolved') then raise exception 'Unknown action.'; end if;
  if p_action = 'accepted' and r.type = 'renewal' then
    if r.kind = 'driver_licence' then
      update drivers set licence_expiry = coalesce(r.expires_on, licence_expiry), licence_no = coalesce(r.number, licence_no), reminded_at = null
        where user_id = r.driver_user_id and org_id = r.org_id;
    elsif r.kind = 'psv_badge' then
      update drivers set psv_badge_expiry = coalesce(r.expires_on, psv_badge_expiry), reminded_at = null
        where user_id = r.driver_user_id and org_id = r.org_id;
    elsif r.vehicle_id is not null then
      insert into vehicle_documents(org_id, vehicle_id, kind, number, issuer, expires_on, file_path, notes, added_by, added_by_org)
      values (r.org_id, r.vehicle_id, r.kind, r.number, r.issuer, r.expires_on, r.file_path, 'Sent by the driver', r.driver_user_id, r.org_id);
    end if;
  end if;
  update driver_reports set status = p_action, manager_note = coalesce(p_note, manager_note), handled_by = auth.uid(), handled_at = now() where id = p_id;
  if p_action <> 'seen' and r.driver_user_id is not null then
    perform notify_user(r.driver_user_id, 'trips',
      case p_action when 'accepted' then 'Your ' || replace(r.kind, '_', ' ') || ' was accepted'
                    when 'rejected' then 'Your ' || replace(r.kind, '_', ' ') || ' needs another look'
                    else 'Your ' || replace(r.kind, '_', ' ') || ' report was resolved' end,
      p_note, '/drive');
  end if;
end $$;
grant execute on function handle_driver_report(uuid, text, text) to authenticated;

-- Driver logs a fill-up for the vehicle they drive and, optionally, the gauge reading after it.
create or replace function driver_log_fuel(p_litres numeric, p_cost_cents bigint, p_odometer numeric, p_station text, p_level numeric)
returns void language plpgsql security definer set search_path = public as $$
declare v vehicles;
begin
  select * into v from vehicles where driver_user_id = auth.uid() and active limit 1;
  if v.id is null then raise exception 'No vehicle is assigned to you.'; end if;
  if coalesce(p_litres, 0) <= 0 then raise exception 'Enter the litres.'; end if;
  insert into fuel_logs(org_id, vehicle_id, litres, cost_cents, odometer_km, station, created_by)
  values (v.org_id, v.id, p_litres, coalesce(p_cost_cents, 0), p_odometer, nullif(trim(p_station), ''), auth.uid());
  if p_level is not null then
    update vehicles set fuel_level_pct = least(100, greatest(0, p_level)), fuel_level_at = now() where id = v.id;
  end if;
end $$;
grant execute on function driver_log_fuel(numeric, bigint, numeric, text, numeric) to authenticated;

-- Demo accounts never get emails (their addresses don't exist), whatever their switches say.
create or replace function pending_notification_emails(p_limit int default 50)
returns table (id bigint, email text, full_name text, category text, title text, body text, link text, wants boolean)
language sql security definer set search_path = public as $$
  select n.id, u.email::text, p.full_name, n.category, n.title, n.body, n.link,
         u.email is not null and u.email not ilike '%@demo.matxchange.co.ke'
           and coalesce((p.notify -> 'email' ->> n.category)::boolean, true)
    from user_notifications n
    join auth.users u on u.id = n.user_id
    join profiles p on p.id = n.user_id
   where n.email_status = 'pending' and n.created_at > now() - interval '2 days'
   order by n.created_at limit p_limit;
$$;
revoke execute on function pending_notification_emails(int) from public, anon, authenticated;
grant execute on function pending_notification_emails(int) to service_role;
