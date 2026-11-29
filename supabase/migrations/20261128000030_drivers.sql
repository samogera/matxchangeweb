-- Drivers: licence, what they drive and what they're paid. Licence expiry reminders go to the driver
-- (if they use the app) and to the fleet managers.
create table if not exists drivers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  phone text,
  national_id text,
  licence_no text,
  licence_classes text,
  licence_expiry date,
  psv_badge_expiry date,
  pay_cents bigint check (pay_cents >= 0),
  pay_period text not null default 'monthly' check (pay_period in ('monthly', 'weekly', 'daily', 'per_trip')),
  started_on date,
  active boolean not null default true,
  reminded_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists drivers_org on drivers(org_id);
alter table drivers enable row level security;
create policy drivers_fleet on drivers for all to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role('org_admin', 'fleet_manager')))
  with check (is_super_admin() or (org_id = auth_org() and has_role('org_admin', 'fleet_manager')));
create policy drivers_read on drivers for select to authenticated using (is_fleet_of(org_id) or user_id = auth.uid() or has_role('regulator'));

alter table vehicles add column if not exists driver_id uuid references drivers(id) on delete set null;

create or replace function remind_driver_licences() returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; t text;
begin
  for r in
    select d.*, x.what, x.d as exp, x.d - current_date as days from drivers d
    cross join lateral (values ('Driving licence', d.licence_expiry), ('PSV badge', d.psv_badge_expiry)) x(what, d)
    where d.active and x.d - current_date in (30, 14, 7, 1, 0) and (d.reminded_at is null or d.reminded_at::date < current_date)
  loop
    t := r.what || ' for ' || r.full_name || case when r.days = 0 then ' expires today' when r.days = 1 then ' expires tomorrow' else ' expires in ' || r.days || ' days' end;
    perform notify_org(r.org_id, array['org_admin', 'fleet_manager']::app_role[], 'trips', t,
      'Ask them to renew it on eCitizen (NTSA) and update their record, so they stay legal on the road.', '/fleet/drivers');
    perform notify_user(r.user_id, 'account', 'Your ' || lower(r.what) || case when r.days = 0 then ' expires today' when r.days = 1 then ' expires tomorrow' else ' expires in ' || r.days || ' days' end,
      'Renew it on eCitizen (NTSA) and send the new expiry date to your fleet manager.', '/drive');
    update drivers set reminded_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function remind_driver_licences() from public, anon, authenticated;
select cron.schedule('driver-licence-reminders', '5 5 * * *', $$ select public.remind_driver_licences() $$);

-- Demo drivers, linked to their trucks.
insert into drivers(org_id, user_id, full_name, phone, national_id, licence_no, licence_classes, licence_expiry, psv_badge_expiry, pay_cents, pay_period, started_on)
select v.org_id, v.driver_user_id, v.driver_name, v.driver_phone, lpad((20000000 + abs(hashtext(v.reg_no)) % 9999999)::text, 8, '0'),
       'DL-' || upper(substr(md5(v.driver_name), 1, 7)), case v.kind when 'pickup' then 'B, C1' else 'B, C, CE' end,
       current_date + case v.reg_no when 'KDK 214M' then 21 when 'KDG 118Q' then 410 else 160 end, null,
       case v.kind when 'pickup' then 3200000 else 4500000 end, 'monthly', current_date - 400
from vehicles v join organizations o on o.id = v.org_id and o.is_demo
where v.driver_name is not null and v.driver_name <> 'Not assigned'
  and not exists (select 1 from drivers d where d.org_id = v.org_id and d.full_name = v.driver_name);
insert into drivers(org_id, full_name, phone, licence_no, licence_classes, licence_expiry, pay_cents, pay_period, started_on)
select o.id, 'Peter Njoroge', '254722000606', 'DL-PNJ8821', 'B, C, CE', current_date - 3, 150000, 'daily', current_date - 90
from organizations o where o.is_demo and o.name = 'Kariobangi Recovery Yard'
  and not exists (select 1 from drivers d where d.org_id = o.id and d.full_name = 'Peter Njoroge');
update vehicles v set driver_id = d.id from drivers d where d.org_id = v.org_id and d.full_name = v.driver_name and v.driver_id is null;
