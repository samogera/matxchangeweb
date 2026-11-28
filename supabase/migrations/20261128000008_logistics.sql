-- Fleet & trips: trucks moving material from yards to recyclers, tracked live.

create type vehicle_status as enum ('available', 'on_trip', 'maintenance');
create type vehicle_kind as enum ('truck', 'lorry', 'pickup', 'van', 'tuktuk', 'handcart');
create type trip_status as enum ('planned', 'loading', 'in_transit', 'arrived', 'delivered', 'cancelled');

create table vehicles (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  reg_no text not null,
  kind vehicle_kind not null default 'truck',
  make_model text,
  capacity_kg numeric(12,3) not null check (capacity_kg > 0),
  driver_user_id uuid references auth.users(id) on delete set null,
  driver_name text,
  driver_phone text,
  status vehicle_status not null default 'available',
  active boolean not null default true,
  last_lat numeric(9,6),
  last_lng numeric(9,6),
  last_speed_kmh numeric(6,1),
  last_ping_at timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, reg_no)
);
create index on vehicles(org_id);
create index on vehicles(driver_user_id);

create sequence trip_seq;

create table trips (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  code text not null unique,
  vehicle_id uuid not null references vehicles(id),
  status trip_status not null default 'planned',
  origin_site_id uuid references sites(id),
  origin_name text not null,
  origin_lat numeric(9,6),
  origin_lng numeric(9,6),
  destination_name text not null,
  destination_lat numeric(9,6),
  destination_lng numeric(9,6),
  destination_org_id uuid references organizations(id),
  sales_order_id uuid references sales_orders(id),
  material_summary text,
  load_kg numeric(12,3) not null default 0 check (load_kg >= 0),
  planned_at timestamptz not null default now(),
  departed_at timestamptz,
  eta timestamptz,
  arrived_at timestamptz,
  delivered_at timestamptz,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index on trips(org_id, status);
create index on trips(vehicle_id);
create index on trips(destination_org_id);
create unique index one_live_trip_per_vehicle on trips(vehicle_id) where status in ('loading', 'in_transit', 'arrived');

create table trip_events (
  id bigint generated always as identity primary key,
  trip_id uuid not null references trips(id) on delete cascade,
  org_id uuid not null references organizations(id),
  kind text not null check (kind in ('created', 'loading', 'in_transit', 'arrived', 'delivered', 'cancelled', 'checkpoint', 'note', 'issue')),
  label text not null,
  lat numeric(9,6),
  lng numeric(9,6),
  at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);
create index on trip_events(trip_id, at);

create table vehicle_pings (
  id bigint generated always as identity primary key,
  vehicle_id uuid not null references vehicles(id) on delete cascade,
  org_id uuid not null references organizations(id),
  trip_id uuid references trips(id) on delete set null,
  lat numeric(9,6) not null,
  lng numeric(9,6) not null,
  speed_kmh numeric(6,1),
  at timestamptz not null default now()
);
create index on vehicle_pings(vehicle_id, at desc);
create index on vehicle_pings(trip_id, at);

-- ───────── functions
create or replace function create_trip(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v vehicles%rowtype; s sites%rowtype; v_id uuid; v_code text; v_dest organizations%rowtype;
begin
  select * into v from vehicles where id = (p->>'vehicle_id')::uuid and active;
  if not found then raise exception 'unknown vehicle'; end if;
  perform require_role(v.org_id, 'org_admin', 'yard_operator');
  if v.status = 'maintenance' then raise exception 'vehicle % is in maintenance', v.reg_no; end if;
  if coalesce((p->>'load_kg')::numeric, 0) > v.capacity_kg * 1.1 then
    raise exception 'load is more than 10%% above the % kg capacity of %', v.capacity_kg, v.reg_no;
  end if;
  select * into s from sites where id = (p->>'origin_site_id')::uuid and org_id = v.org_id;
  select * into v_dest from organizations where id = (p->>'destination_org_id')::uuid;
  v_code := 'TR-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('trip_seq')::text, 5, '0');

  insert into trips(org_id, code, vehicle_id, origin_site_id, origin_name, origin_lat, origin_lng,
                    destination_name, destination_lat, destination_lng, destination_org_id, sales_order_id,
                    material_summary, load_kg, planned_at, eta, notes, created_by)
  values (v.org_id, v_code, v.id, s.id, coalesce(s.name, p->>'origin_name', 'Yard'),
          coalesce(s.lat, (p->>'origin_lat')::numeric), coalesce(s.lng, (p->>'origin_lng')::numeric),
          coalesce(nullif(p->>'destination_name', ''), v_dest.name, 'Destination'),
          (p->>'destination_lat')::numeric, (p->>'destination_lng')::numeric, v_dest.id,
          (p->>'sales_order_id')::uuid, p->>'material_summary', coalesce((p->>'load_kg')::numeric, 0),
          coalesce((p->>'planned_at')::timestamptz, now()), (p->>'eta')::timestamptz, p->>'notes', auth.uid())
  returning id into v_id;

  insert into trip_events(trip_id, org_id, kind, label, lat, lng, created_by)
  values (v_id, v.org_id, 'created', 'Trip planned', s.lat, s.lng, auth.uid());
  return v_id;
end $$;

-- Move a trip along. Staff or the assigned driver.
create or replace function set_trip_status(p_trip uuid, p_status trip_status, p_note text default null,
                                           p_lat numeric default null, p_lng numeric default null)
returns void language plpgsql security definer set search_path = public as $$
declare t trips%rowtype; v vehicles%rowtype; ok boolean; v_label text;
begin
  select * into t from trips where id = p_trip for update;
  if not found then raise exception 'unknown trip'; end if;
  select * into v from vehicles where id = t.vehicle_id;
  if not (is_super_admin() or (auth_org() = t.org_id and has_role('org_admin', 'yard_operator'))
          or v.driver_user_id = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  ok := case p_status
          when 'loading' then t.status = 'planned'
          when 'in_transit' then t.status in ('planned', 'loading')
          when 'arrived' then t.status = 'in_transit'
          when 'delivered' then t.status in ('arrived', 'in_transit')
          when 'cancelled' then t.status in ('planned', 'loading')
          else false end;
  if not ok then raise exception 'cannot move a trip from % to %', t.status, p_status; end if;

  update trips set status = p_status,
         departed_at = case when p_status = 'in_transit' then now() else departed_at end,
         arrived_at = case when p_status = 'arrived' then now() else arrived_at end,
         delivered_at = case when p_status = 'delivered' then now() else delivered_at end
   where id = t.id;
  update vehicles set status = case when p_status in ('delivered', 'cancelled') then 'available'::vehicle_status
                                    else 'on_trip'::vehicle_status end
   where id = v.id;

  v_label := case p_status when 'loading' then 'Loading at ' || t.origin_name
                           when 'in_transit' then 'Departed ' || t.origin_name
                           when 'arrived' then 'Arrived at ' || t.destination_name
                           when 'delivered' then 'Delivered to ' || t.destination_name
                           else 'Trip cancelled' end;
  insert into trip_events(trip_id, org_id, kind, label, lat, lng, created_by)
  values (t.id, t.org_id, p_status::text, coalesce(nullif(p_note, ''), v_label),
          coalesce(p_lat, v.last_lat), coalesce(p_lng, v.last_lng), auth.uid());
end $$;

create or replace function add_trip_note(p_trip uuid, p_kind text, p_label text) returns void
language plpgsql security definer set search_path = public as $$
declare t trips%rowtype; v vehicles%rowtype;
begin
  select * into t from trips where id = p_trip;
  if not found then raise exception 'unknown trip'; end if;
  select * into v from vehicles where id = t.vehicle_id;
  if not (is_super_admin() or (auth_org() = t.org_id and has_role('org_admin', 'yard_operator'))
          or v.driver_user_id = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_kind not in ('note', 'issue', 'checkpoint') then raise exception 'bad note kind'; end if;
  insert into trip_events(trip_id, org_id, kind, label, lat, lng, created_by)
  values (t.id, t.org_id, p_kind, p_label, v.last_lat, v.last_lng, auth.uid());
end $$;

-- GPS from the driver's phone (or a tracker using the driver's login)
create or replace function record_ping(p_lat numeric, p_lng numeric, p_speed numeric default null) returns void
language plpgsql security definer set search_path = public as $$
declare v vehicles%rowtype; v_trip uuid;
begin
  select * into v from vehicles where driver_user_id = auth.uid() and active limit 1;
  if not found then raise exception 'no vehicle is assigned to you'; end if;
  if p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'bad coordinates'; end if;
  select id into v_trip from trips where vehicle_id = v.id and status in ('loading', 'in_transit', 'arrived') limit 1;
  insert into vehicle_pings(vehicle_id, org_id, trip_id, lat, lng, speed_kmh) values (v.id, v.org_id, v_trip, p_lat, p_lng, p_speed);
  update vehicles set last_lat = p_lat, last_lng = p_lng, last_speed_kmh = p_speed, last_ping_at = now() where id = v.id;
end $$;

-- ───────── RLS
-- Helpers break the vehicles <-> trips policy cycle (each runs without RLS, scoped to the caller)
create or replace function my_driver_vehicle_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from vehicles where driver_user_id = auth.uid()
$$;
create or replace function inbound_vehicle_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select vehicle_id from trips where destination_org_id = auth_org()
$$;
revoke execute on function my_driver_vehicle_ids(), inbound_vehicle_ids() from public, anon;
grant execute on function my_driver_vehicle_ids(), inbound_vehicle_ids() to authenticated;

alter table vehicles enable row level security;
alter table trips enable row level security;
alter table trip_events enable row level security;
alter table vehicle_pings enable row level security;

create policy veh_staff on vehicles for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy veh_driver on vehicles for select to authenticated using (driver_user_id = auth.uid());
create policy veh_buyer on vehicles for select to authenticated
  using (has_role('buyer') and id in (select inbound_vehicle_ids()));
create policy veh_write on vehicles for all to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role('org_admin')))
  with check (is_super_admin() or (org_id = auth_org() and has_role('org_admin')));

create policy trip_staff on trips for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy trip_driver on trips for select to authenticated
  using (vehicle_id in (select my_driver_vehicle_ids()));
create policy trip_buyer on trips for select to authenticated using (has_role('buyer') and destination_org_id = auth_org());

create policy tev_read on trip_events for select to authenticated using (trip_id in (select id from trips));
create policy ping_read on vehicle_pings for select to authenticated
  using (is_super_admin() or is_staff_of(org_id) or trip_id in (select id from trips));

grant execute on function create_trip(jsonb), set_trip_status(uuid, trip_status, text, numeric, numeric),
  add_trip_note(uuid, text, text), record_ping(numeric, numeric, numeric) to authenticated;
revoke execute on function create_trip(jsonb), set_trip_status(uuid, trip_status, text, numeric, numeric),
  add_trip_note(uuid, text, text), record_ping(numeric, numeric, numeric) from anon, public;

-- audit money-adjacent logistics changes
create trigger trips_audit after insert or update or delete on trips for each row execute function write_audit();
create trigger vehicles_audit after insert or update or delete on vehicles for each row execute function write_audit();

alter publication supabase_realtime add table vehicles, trip_events;
