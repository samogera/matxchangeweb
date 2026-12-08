-- Waste reports go automatically to whoever handles waste in that county: a county government's environment
-- department, or a company or NGO contracted to do it. MatXchange admins set the routes; the handler gets a
-- notification and updates the report. Reports with no handler are flagged to MatXchange admins.

create table if not exists public.report_routes (
  id uuid primary key default gen_random_uuid(),
  county text not null,
  org_id uuid not null references public.organizations(id) on delete cascade,
  waste_types text[],                -- null = every kind of waste
  note text,
  active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists report_routes_county on public.report_routes (lower(county)) where active;

alter table public.report_routes enable row level security;
create policy rr_admin_all on public.report_routes for all to authenticated
  using (is_super_admin()) with check (is_super_admin());
create policy rr_own_read on public.report_routes for select to authenticated
  using (is_staff_of(org_id));

create or replace function public.route_report(p_report uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare r waste_reports%rowtype; v_org uuid; v_name text;
begin
  select * into r from waste_reports where id = p_report;
  if not found or r.assigned_org_id is not null then return r.assigned_org_id; end if;
  select rt.org_id, o.name into v_org, v_name
    from report_routes rt join organizations o on o.id = rt.org_id
   where rt.active and lower(rt.county) = lower(coalesce(r.county, ''))
     and (rt.waste_types is null or rt.waste_types && r.waste_types)
   order by (rt.waste_types is not null) desc, rt.created_at
   limit 1;
  if v_org is null then
    perform notify_admins('Waste report needs a handler',
      'Report ' || r.ref || ' in ' || coalesce(r.county, 'an unknown county') || ' has no county or contractor set up to receive it.',
      '/reports/' || r.id);
    return null;
  end if;
  update waste_reports set assigned_org_id = v_org, updated_at = now() where id = r.id;
  insert into report_events(report_id, status, label, by_user)
  values (r.id, r.status, 'Sent to ' || v_name, null);
  perform notify_org(v_org, array['org_admin', 'yard_operator', 'fleet_manager']::app_role[], 'reports',
    'New waste report in ' || coalesce(r.county, 'your area'),
    coalesce(array_to_string(r.waste_types, ', '), 'Waste') || coalesce(' at ' || nullif(r.location_name, ''), '') || '. Open it to review and update the reporter.',
    '/reports/' || r.id);
  return v_org;
end $$;
revoke all on function public.route_report(uuid) from public, anon, authenticated;

create or replace function public.trg_route_report() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.assigned_org_id is null then perform route_report(new.id); end if;
  return null;
end $$;
drop trigger if exists route_report_after_insert on public.waste_reports;
create trigger route_report_after_insert after insert on public.waste_reports
  for each row execute function public.trg_route_report();

-- Tell the reporter when their report moves, so they aren't left wondering.
create or replace function public.trg_report_event_notify() returns trigger language plpgsql security definer set search_path = public as $$
declare r waste_reports%rowtype;
begin
  select * into r from waste_reports where id = new.report_id;
  if new.by_user is distinct from r.reporter_id and new.status <> 'submitted' then
    perform notify_user(r.reporter_id, 'reports', 'Update on report ' || r.ref, new.label, '/reports/' || r.id);
  end if;
  return null;
end $$;
drop trigger if exists report_event_notify on public.report_events;
create trigger report_event_notify after insert on public.report_events
  for each row execute function public.trg_report_event_notify();

-- Any staff member of the assigned organization (not only its admin) can update the report.
create or replace function public.move_report(p_report uuid, p_status report_status, p_note text default null, p_assign uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare r waste_reports%rowtype;
begin
  select * into r from waste_reports where id = p_report for update;
  if not found then raise exception 'unknown report'; end if;
  if not (is_super_admin() or is_regulator()
          or (r.assigned_org_id is not null and is_staff_of(r.assigned_org_id))) then
    raise exception 'only regulators, platform admins or the assigned organization can update reports' using errcode = '42501';
  end if;
  if p_assign is not null and p_assign is distinct from r.assigned_org_id and not (is_super_admin() or is_regulator()) then
    raise exception 'only MatXchange admins or regulators can reassign a report' using errcode = '42501';
  end if;
  update waste_reports set status = p_status, assigned_org_id = coalesce(p_assign, assigned_org_id), updated_at = now() where id = r.id;
  insert into report_events(report_id, status, label, by_user)
  values (r.id, p_status, coalesce(nullif(p_note, ''), case p_status when 'under_review' then 'Under review'
                                                                   when 'actioned' then 'Action taken'
                                                                   when 'closed' then 'Report closed' else 'Updated' end), auth.uid());
  if p_assign is not null and p_assign is distinct from r.assigned_org_id then
    perform notify_org(p_assign, array['org_admin', 'yard_operator', 'fleet_manager']::app_role[], 'reports',
      'Waste report ' || r.ref || ' assigned to you', 'Open it to review and update the reporter.', '/reports/' || r.id);
  end if;
end $$;
