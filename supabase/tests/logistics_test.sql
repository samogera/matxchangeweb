-- Fleet & trips: driver flow, GPS pings, and who can see what. Runs in a transaction and rolls back.
\set QUIET on
begin;
insert into auth.users(id, phone) values
  ('00000000-0000-0000-0000-0000000000a1', null), ('00000000-0000-0000-0000-0000000000a2', null),
  ('00000000-0000-0000-0000-0000000000a3', null), ('00000000-0000-0000-0000-0000000000a4', null);
insert into organizations(id, name, kind) values
  ('11000000-0000-0000-0000-000000000001', 'Yard A', 'yard'), ('11000000-0000-0000-0000-000000000002', 'Recycler B', 'recycler'),
  ('11000000-0000-0000-0000-000000000003', 'Yard C', 'yard');
insert into sites(id, org_id, name, lat, lng) values ('21000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'Main', -1.25, 36.88);
update profiles set org_id = '11000000-0000-0000-0000-000000000001', role = 'org_admin' where id = '00000000-0000-0000-0000-0000000000a1';
update profiles set org_id = '11000000-0000-0000-0000-000000000001', role = 'driver' where id = '00000000-0000-0000-0000-0000000000a2';
update profiles set org_id = '11000000-0000-0000-0000-000000000002', role = 'buyer' where id = '00000000-0000-0000-0000-0000000000a3';
update profiles set org_id = '11000000-0000-0000-0000-000000000003', role = 'org_admin' where id = '00000000-0000-0000-0000-0000000000a4';

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
insert into vehicles(id, org_id, reg_no, capacity_kg, driver_user_id, driver_name)
values ('31000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'KDA 123X', 3000, '00000000-0000-0000-0000-0000000000a2', 'Otieno');
select create_trip(jsonb_build_object('vehicle_id', '31000000-0000-0000-0000-000000000001', 'origin_site_id', '21000000-0000-0000-0000-000000000001',
  'destination_org_id', '11000000-0000-0000-0000-000000000002', 'destination_lat', -1.32, 'destination_lng', 36.85, 'load_kg', 2400,
  'material_summary', 'PET bales')) as trip \gset
do $$ begin
  begin perform create_trip(jsonb_build_object('vehicle_id', '31000000-0000-0000-0000-000000000001', 'load_kg', 9000)); raise exception 'over capacity allowed';
  exception when others then assert sqlerrm like '%capacity%', sqlerrm; end;
  raise notice 'PASS trip planned, overload refused';
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
select set_trip_status(:'trip', 'loading');
select record_ping(-1.26, 36.87, 32);
select set_trip_status(:'trip', 'in_transit');
select record_ping(-1.29, 36.86, 45);
do $$ begin
  assert (select count(*) from trips) = 1, 'driver sees trip';
  assert (select status from vehicles) = 'on_trip', 'vehicle on trip';
  assert (select count(*) from vehicle_pings) = 2, 'pings';
  assert (select count(*) from trip_events) = 3, 'events';
  raise notice 'PASS driver: loading, departed, GPS pings';
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a3';
do $$ begin
  assert (select count(*) from trips) = 1, 'buyer sees inbound trip';
  assert (select count(*) from vehicles) = 1, 'buyer sees the truck';
  assert (select count(*) from vehicle_pings) = 2, 'buyer sees track';
  raise notice 'PASS recycler follows its inbound truck';
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a4';
do $$ begin
  assert (select count(*) from trips) = 0, 'other yard sees nothing';
  assert (select count(*) from vehicles) = 0, 'other yard sees no trucks';
  begin perform set_trip_status((select id from trips limit 1), 'arrived'); exception when others then null; end;
  raise notice 'PASS other organizations see nothing';
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
select set_trip_status(:'trip', 'arrived');
select set_trip_status(:'trip', 'delivered');
do $$ begin
  assert (select status from trips) = 'delivered', 'delivered';
  assert (select status from vehicles) = 'available', 'vehicle free again';
  begin perform set_trip_status((select id from trips limit 1), 'in_transit'); raise exception 'went backwards';
  exception when others then assert sqlerrm like '%cannot move%', sqlerrm; end;
  raise notice 'PASS trip delivered, truck freed, no going backwards';
end $$;
rollback;
