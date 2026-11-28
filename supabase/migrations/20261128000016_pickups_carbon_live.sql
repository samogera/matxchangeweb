-- Collectors log their own pickups; carbon accounting ready for the Kenya National Carbon Registry; live activity feed.

-- ───────── pickups logged by collectors (waste pickers) on their phones
create table if not exists pickups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  collector_id uuid references collectors(id) on delete set null,
  org_id uuid references organizations(id),           -- yard they plan to sell to, if chosen
  material_id uuid references materials(id),
  material_text text check (material_text is null or length(material_text) <= 80),
  est_kg numeric(10,2) not null check (est_kg > 0 and est_kg <= 20000),
  location_name text check (location_name is null or length(location_name) <= 120),
  ward text check (ward is null or length(ward) <= 80),
  lat numeric(9,6), lng numeric(9,6),
  note text check (note is null or length(note) <= 300),
  status text not null default 'logged' check (status in ('logged', 'sold', 'cancelled')),
  collected_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists pickups_user_idx on pickups (user_id, collected_at desc);
create index if not exists pickups_org_idx on pickups (org_id, collected_at desc);
alter table pickups enable row level security;
create policy pickups_own on pickups for select to authenticated using (user_id = auth.uid() or is_super_admin() or (org_id is not null and org_id = auth_org()));
create policy pickups_insert on pickups for insert to authenticated with check (user_id = auth.uid());
create policy pickups_own_update on pickups for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on pickups to authenticated;

-- link a pickup to the picker's collector record when one exists
create or replace function pickups_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.collector_id is null then
    select id into new.collector_id from collectors where user_id = new.user_id order by created_at desc limit 1;
  end if;
  return new;
end $$;
drop trigger if exists pickups_fill on pickups;
create trigger pickups_fill before insert on pickups for each row execute function pickups_fill();
create trigger pickups_audit after insert or update or delete on pickups for each row execute function write_audit();
create trigger waste_reports_audit after insert or update on waste_reports for each row execute function write_audit();

-- ───────── carbon: emission factors per material, and issuances prepared for KNCR
alter table materials add column if not exists co2e_kg_per_kg numeric(8,3) not null default 1.0 check (co2e_kg_per_kg >= 0);
update materials set co2e_kg_per_kg = case
  when name ~* 'alumin' then 9.0
  when name ~* 'copper|brass' then 3.0
  when name ~* 'pet|hdpe|ldpe|pp|plastic|polyeth|polyprop' then 1.5
  when name ~* 'steel|iron|scrap metal|ferrous|tin' then 1.5
  when name ~* 'paper|card|carton|kraft' then 0.9
  when name ~* 'glass' then 0.3
  when name ~* 'organic|food|compost' then 0.25
  else co2e_kg_per_kg end;

create table if not exists carbon_projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  methodology text not null default 'Recycling of waste materials (avoided virgin production)',
  standard text not null default 'Kenya National Carbon Registry',
  market text not null default 'voluntary' check (market in ('voluntary', 'compliance', 'article6')),
  kncr_project_id text,
  county text,
  status text not null default 'draft' check (status in ('draft', 'submitted', 'registered', 'suspended')),
  notes text,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists carbon_issuances (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references carbon_projects(id),
  period_start date not null,
  period_end date not null check (period_end >= period_start),
  material_kg numeric(14,3) not null,
  tco2e numeric(14,3) not null,
  receipts integer not null,
  collectors integer not null,
  women_share numeric(5,2),
  breakdown jsonb not null,
  evidence_hash text not null,
  status text not null default 'draft' check (status in ('draft', 'submitted', 'verified', 'issued', 'retired', 'rejected')),
  kncr_ref text, serial_range text, buyer text,
  submitted_at timestamptz, issued_at timestamptz, retired_at timestamptz,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  unique (project_id, period_start, period_end)
);
alter table carbon_projects enable row level security;
alter table carbon_issuances enable row level security;
create policy carbon_projects_read on carbon_projects for select to authenticated using (is_super_admin() or is_regulator());
create policy carbon_projects_admin on carbon_projects for all to authenticated using (is_super_admin()) with check (is_super_admin());
create policy carbon_iss_read on carbon_issuances for select to authenticated using (is_super_admin() or is_regulator());
create policy carbon_iss_admin on carbon_issuances for update to authenticated using (is_super_admin()) with check (is_super_admin());
grant select, insert, update on carbon_projects to authenticated;
grant select, update on carbon_issuances to authenticated;

-- Avoided emissions from posted (not reversed) weigh-ins in a period, per material.
create or replace function carbon_estimate(p_from date, p_to date)
returns table (material text, kg numeric, factor numeric, tco2e numeric)
language sql stable security definer set search_path = public as $$
  select m.name, sum(l.weight_kg), m.co2e_kg_per_kg, round(sum(l.weight_kg) * m.co2e_kg_per_kg / 1000, 3)
    from collection_lines l
    join collections c on c.id = l.collection_id
    join materials m on m.id = l.material_id
   where c.status = 'posted' and c.posted_at >= p_from and c.posted_at < p_to + 1
     and (is_super_admin() or is_regulator())
   group by m.name, m.co2e_kg_per_kg
   order by 4 desc;
$$;
revoke execute on function carbon_estimate(date, date) from public, anon;
grant execute on function carbon_estimate(date, date) to authenticated;

-- Freeze a monitoring period into an issuance with a tamper-evident evidence fingerprint.
create or replace function create_carbon_issuance(p_project uuid, p_from date, p_to date)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_kg numeric; v_t numeric; v_rec int; v_col int; v_w numeric; v_break jsonb; v_hash text;
begin
  perform assert_super_admin();
  if exists (select 1 from carbon_issuances where project_id = p_project and daterange(period_start, period_end, '[]') && daterange(p_from, p_to, '[]') and status <> 'rejected') then
    raise exception 'This period overlaps an existing issuance. Each tonne can be credited only once.';
  end if;
  select coalesce(sum(kg), 0), coalesce(sum(tco2e), 0), coalesce(jsonb_agg(jsonb_build_object('material', material, 'kg', kg, 'factor', factor, 'tco2e', tco2e)), '[]')
    into v_kg, v_t, v_break from carbon_estimate(p_from, p_to);
  if v_kg = 0 then raise exception 'No weighed material in that period.'; end if;
  select count(distinct c.id), count(distinct c.collector_id),
         round(100.0 * count(distinct c.collector_id) filter (where k.gender = 'female') / nullif(count(distinct c.collector_id), 0), 2)
    into v_rec, v_col, v_w
    from collections c left join collectors k on k.id = c.collector_id
   where c.status = 'posted' and c.posted_at >= p_from and c.posted_at < p_to + 1;
  select encode(extensions.digest(string_agg(c.id::text || ':' || c.total_kg::text, '|' order by c.id), 'sha256'), 'hex') into v_hash
    from collections c where c.status = 'posted' and c.posted_at >= p_from and c.posted_at < p_to + 1;
  insert into carbon_issuances(project_id, period_start, period_end, material_kg, tco2e, receipts, collectors, women_share, breakdown, evidence_hash)
  values (p_project, p_from, p_to, v_kg, v_t, v_rec, v_col, v_w, v_break, v_hash) returning id into v_id;
  return v_id;
end $$;
revoke execute on function create_carbon_issuance(uuid, date, date) from public, anon;
grant execute on function create_carbon_issuance(uuid, date, date) to authenticated;
create trigger carbon_issuances_audit after insert or update on carbon_issuances for each row execute function write_audit();

-- ───────── live activity for admins: stream the audit log
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table audit_log; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table pickups; exception when duplicate_object then null; end;
  end if;
end $$;

-- organizations with their people by role, for the admin directory
create or replace function admin_org_roles()
returns table (org_id uuid, role app_role, people bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_super_admin();
  return query select p.org_id, p.role, count(*) from profiles p where p.org_id is not null and p.active group by 1, 2;
end $$;
revoke execute on function admin_org_roles() from public, anon;
grant execute on function admin_org_roles() to authenticated;
