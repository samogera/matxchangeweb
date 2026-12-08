-- Counties, agencies, waste companies and NGOs apply to receive waste reports for the areas they cover.
-- Anyone can apply from the public page; MatXchange admins approve, which creates the organization and its routes.
create table if not exists public.report_partner_applications (
  id uuid primary key default gen_random_uuid(),
  org_name text not null check (length(org_name) between 2 and 160),
  partner_type text not null check (partner_type in ('county', 'national_agency', 'waste_company', 'ngo', 'other')),
  country text not null default 'Kenya',
  areas text[] not null default '{}',
  waste_types text[],
  contact_name text not null check (length(contact_name) between 2 and 120),
  contact_email text not null check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone text,
  message text check (length(message) <= 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  org_id uuid references public.organizations(id),
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.report_partner_applications enable row level security;
create policy rpa_admin on public.report_partner_applications for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

create or replace function public.apply_report_partner(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_recent int;
begin
  select count(*) into v_recent from report_partner_applications
   where lower(contact_email) = lower(p->>'contact_email') and created_at > now() - interval '1 day';
  if v_recent >= 3 then raise exception 'You have already applied today. We will be in touch.'; end if;
  insert into report_partner_applications(org_name, partner_type, country, areas, waste_types, contact_name, contact_email, contact_phone, message)
  values (trim(p->>'org_name'), p->>'partner_type', coalesce(nullif(trim(p->>'country'), ''), 'Kenya'),
          coalesce((select array_agg(trim(x)) from jsonb_array_elements_text(p->'areas') x where trim(x) <> ''), '{}'),
          (select nullif(array_agg(x), '{}') from jsonb_array_elements_text(coalesce(p->'waste_types', '[]'::jsonb)) x),
          trim(p->>'contact_name'), lower(trim(p->>'contact_email')), nullif(trim(p->>'contact_phone'), ''), nullif(trim(p->>'message'), ''))
  returning id into v_id;
  perform notify_admins('New waste report partner application',
    (p->>'org_name') || ' wants to receive waste reports for ' || coalesce(array_to_string((select array_agg(x) from jsonb_array_elements_text(p->'areas') x), ', '), 'their area') || '.',
    '/admin/report-routing');
  return v_id;
end $$;
revoke all on function public.apply_report_partner(jsonb) from public;
grant execute on function public.apply_report_partner(jsonb) to anon, authenticated;

-- Approve: create (or reuse) the organization and a route for each area.
create or replace function public.approve_report_partner(p_id uuid, p_org uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare a report_partner_applications%rowtype; v_org uuid := p_org; area text;
begin
  if not is_super_admin() then raise exception 'only MatXchange admins can approve partners' using errcode = '42501'; end if;
  select * into a from report_partner_applications where id = p_id for update;
  if not found or a.status <> 'pending' then raise exception 'application not found or already decided'; end if;
  if v_org is null then
    insert into organizations(name, kind, email, phone, county, contact_name)
    values (a.org_name, (case when a.partner_type = 'county' then 'county' else 'waste_partner' end)::org_kind,
            a.contact_email, a.contact_phone, case when a.country = 'Kenya' and cardinality(a.areas) = 1 then a.areas[1] end, a.contact_name)
    returning id into v_org;
  end if;
  foreach area in array a.areas loop
    insert into report_routes(county, org_id, waste_types, note, created_by)
    values (area, v_org, a.waste_types, 'From partner application' || case when a.country <> 'Kenya' then ' (' || a.country || ')' else '' end, auth.uid());
  end loop;
  update report_partner_applications set status = 'approved', org_id = v_org, decided_by = auth.uid(), decided_at = now() where id = a.id;
  -- Send waiting reports in those areas to the new partner.
  update waste_reports set assigned_org_id = v_org, updated_at = now()
   where assigned_org_id is null and status <> 'closed' and lower(county) = any (select lower(x) from unnest(a.areas) x);
  return v_org;
end $$;
revoke all on function public.approve_report_partner(uuid, uuid) from public, anon;
grant execute on function public.approve_report_partner(uuid, uuid) to authenticated;
