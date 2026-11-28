-- What a fleet manager can see and do: their org's vehicles, drivers, trips and GPS.
create or replace function is_fleet_of(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth_org() = p_org and has_role('org_admin', 'yard_operator', 'fleet_manager')
$$;

create policy veh_fleet on vehicles for select to authenticated using (is_fleet_of(org_id));
drop policy if exists veh_write on vehicles;
create policy veh_write on vehicles for all to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role('org_admin', 'fleet_manager')))
  with check (is_super_admin() or (org_id = auth_org() and has_role('org_admin', 'fleet_manager')));
create policy trip_fleet on trips for select to authenticated using (is_fleet_of(org_id));
drop policy if exists ping_read on vehicle_pings;
create policy ping_read on vehicle_pings for select to authenticated
  using (is_super_admin() or is_staff_of(org_id) or is_fleet_of(org_id) or trip_id in (select id from trips));
-- Fleet managers and yard staff can see their drivers' profiles (name, phone).
create policy profile_fleet_drivers on profiles for select to authenticated
  using (role = 'driver' and is_fleet_of(org_id));

-- Trip functions: let fleet managers plan trips and update their status.
do $$
declare f regprocedure; src text;
begin
  foreach f in array array['create_trip(jsonb)'::regprocedure, 'set_trip_status(uuid,trip_status,text,numeric,numeric)'::regprocedure, 'add_trip_note(uuid,text,text)'::regprocedure] loop
    src := pg_get_functiondef(f);
    src := replace(src, '''org_admin'', ''yard_operator'')', '''org_admin'', ''yard_operator'', ''fleet_manager'')');
    execute src;
  end loop;
end $$;

-- Access requests can ask for the fleet manager role.
do $$
declare f regprocedure; src text;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and prosrc like '%when ''driver'' then ''driver''%' loop
    src := pg_get_functiondef(f);
    src := replace(src, 'when ''driver'' then ''driver''', 'when ''driver'' then ''driver'' when ''fleet_manager'' then ''fleet_manager''');
    execute src;
  end loop;
end $$;

-- Demo: a fleet manager at Kariobangi Recovery Yard.
do $$
declare y uuid; u uuid := gen_random_uuid();
begin
  select id into y from organizations where is_demo and name = 'Kariobangi Recovery Yard';
  if y is null or exists (select 1 from auth.users where email = 'joseph.mwangi@demo.matxchange.co.ke') then return; end if;
  insert into auth.users(instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', 'joseph.mwangi@demo.matxchange.co.ke', now(),
          '{"provider":"email","providers":["email"]}', '{"full_name":"Joseph Mwangi"}', now() - interval '30 days', now());
  update profiles set role = 'fleet_manager', org_id = y, onboarded = true, title = 'Fleet manager',
    notify = '{"email":{"payouts":false,"trips":false,"reports":false,"account":false,"marketplace":false}}'::jsonb where id = u;
end $$;
