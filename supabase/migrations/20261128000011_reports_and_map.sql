-- Waste reports (filed step by step from the app) and locations for the network map.

create type report_kind as enum ('illegal_dumping', 'collection_request', 'contamination', 'spill', 'overflowing_point', 'other');
create type report_status as enum ('submitted', 'under_review', 'actioned', 'closed');

create sequence report_seq;

create table waste_reports (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  reporter_id uuid not null references auth.users(id),
  reporter_org_id uuid references organizations(id),
  kind report_kind not null,
  waste_types text[] not null default '{}',
  quantity_band text,
  urgency text not null default 'normal' check (urgency in ('low', 'normal', 'high')),
  location_name text,
  county text,
  lat numeric(9,6),
  lng numeric(9,6),
  description text,
  status report_status not null default 'submitted',
  assigned_org_id uuid references organizations(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on waste_reports(status, created_at desc);
create index on waste_reports(reporter_id);
create index on waste_reports(assigned_org_id);

create table report_events (
  id bigint generated always as identity primary key,
  report_id uuid not null references waste_reports(id) on delete cascade,
  status report_status,
  label text not null,
  by_user uuid references auth.users(id),
  at timestamptz not null default now()
);
create index on report_events(report_id, at);

-- collectors and sites on the map (collector location only with their consent, captured at registration)
alter table collectors add column lat numeric(9,6), add column lng numeric(9,6);

create or replace function is_regulator() returns boolean
language sql stable security definer set search_path = public as $$ select has_role('regulator') $$;

create or replace function file_report(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_ref text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  v_ref := 'RP-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('report_seq')::text, 5, '0');
  insert into waste_reports(ref, reporter_id, reporter_org_id, kind, waste_types, quantity_band, urgency,
                            location_name, county, lat, lng, description)
  values (v_ref, auth.uid(), auth_org(), (p->>'kind')::report_kind,
          coalesce(array(select jsonb_array_elements_text(p->'waste_types')), '{}'),
          p->>'quantity_band', coalesce(p->>'urgency', 'normal'), p->>'location_name', p->>'county',
          (p->>'lat')::numeric, (p->>'lng')::numeric, left(p->>'description', 2000))
  returning id into v_id;
  insert into report_events(report_id, status, label, by_user) values (v_id, 'submitted', 'Report submitted', auth.uid());
  return v_id;
end $$;

create or replace function move_report(p_report uuid, p_status report_status, p_note text default null, p_assign uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare r waste_reports%rowtype;
begin
  select * into r from waste_reports where id = p_report for update;
  if not found then raise exception 'unknown report'; end if;
  if not (is_super_admin() or is_regulator()
          or (r.assigned_org_id is not null and auth_org() = r.assigned_org_id and has_role('org_admin'))) then
    raise exception 'only regulators, platform admins or the assigned organization can update reports' using errcode = '42501';
  end if;
  update waste_reports set status = p_status, assigned_org_id = coalesce(p_assign, assigned_org_id), updated_at = now() where id = r.id;
  insert into report_events(report_id, status, label, by_user)
  values (r.id, p_status, coalesce(nullif(p_note, ''), case p_status when 'under_review' then 'Under review'
                                                                   when 'actioned' then 'Action taken'
                                                                   when 'closed' then 'Report closed' else 'Updated' end), auth.uid());
end $$;

alter table waste_reports enable row level security;
alter table report_events enable row level security;

create policy rep_read on waste_reports for select to authenticated
  using (reporter_id = auth.uid() or is_super_admin() or is_regulator()
         or (assigned_org_id is not null and is_staff_of(assigned_org_id))
         or (reporter_org_id is not null and auth_org() = reporter_org_id and has_role('org_admin')));
create policy rev_read on report_events for select to authenticated using (report_id in (select id from waste_reports));

-- regulators read the whole network (organizations and sites are already readable by all signed-in users)
create policy batch_regulator_read on batches for select to authenticated using (is_regulator());
create policy cert_regulator_read on epr_certificates for select to authenticated using (is_regulator());
create policy credit_regulator_read on epr_credits for select to authenticated using (is_regulator());

-- Network map: yards/recyclers and anonymous collector points (no names or phone numbers).
-- Platform admins and regulators see everything; org staff see their own collectors plus all yards and recyclers.
create or replace function network_map() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare everything boolean := is_super_admin() or is_regulator();
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  return jsonb_build_object(
    'sites', (select coalesce(jsonb_agg(jsonb_build_object('lat', s.lat, 'lng', s.lng, 'name', s.name, 'org', o.name, 'kind', o.kind,
                 'collectors', (select count(*) from collectors k where k.org_id = o.id and k.active))), '[]')
                from sites s join organizations o on o.id = s.org_id
               where s.active and s.lat is not null and o.kind in ('yard', 'aggregator', 'recycler')),
    'collectors', (select coalesce(jsonb_agg(jsonb_build_array(round(k.lat, 3), round(k.lng, 3), o.kind)), '[]')
                     from collectors k join organizations o on o.id = k.org_id
                    where k.active and k.lat is not null and (everything or k.org_id = auth_org())),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('lat', r.lat, 'lng', r.lng, 'ref', r.ref, 'kind', r.kind, 'status', r.status)), '[]')
                  from waste_reports r where r.lat is not null and r.status <> 'closed' and (everything or r.reporter_org_id = auth_org() or r.assigned_org_id = auth_org()))
  );
end $$;
grant execute on function network_map() to authenticated;

revoke execute on function file_report(jsonb), move_report(uuid, report_status, text, uuid) from public, anon;
grant execute on function file_report(jsonb), move_report(uuid, report_status, text, uuid), is_regulator() to authenticated;
