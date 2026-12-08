-- Open data: public, non-personal datasets anyone can download as CSV or JSON (see /open-data and docs/DATA.md).
-- Nothing here returns a person, a phone number, a payout or a single collection. Demo organizations are excluded.
-- Tonnage is aggregated by month, county and material, and any cell built from fewer than 3 collections is withheld
-- so a single collector's sale can't be picked out.

create or replace function public.open_data_materials()
returns table (code text, name text, category text, epr_eligible boolean, co2e_kg_per_kg numeric)
language sql stable security definer set search_path = public as $$
  select m.code, m.name, c.name, m.epr_eligible, m.co2e_kg_per_kg
  from materials m left join material_categories c on c.id = m.category_id
  where m.active
  order by c.name, m.name;
$$;

create or replace function public.open_data_tonnage(p_from date default null, p_to date default null)
returns table (month date, county text, material_code text, material text, kg numeric, collections bigint, co2e_avoided_kg numeric)
language sql stable security definer set search_path = public as $$
  select date_trunc('month', c.posted_at at time zone 'Africa/Nairobi')::date as month,
         coalesce(nullif(s.county, ''), nullif(o.county, ''), 'Not stated') as county,
         m.code, m.name,
         round(sum(l.weight_kg), 1),
         count(distinct c.id),
         round(sum(l.weight_kg * coalesce(m.co2e_kg_per_kg, 0)), 1)
  from collection_lines l
  join collections c on c.id = l.collection_id and c.status = 'posted' and c.posted_at is not null
  join organizations o on o.id = c.org_id and not coalesce(o.is_demo, false)
  left join sites s on s.id = c.site_id
  join materials m on m.id = l.material_id
  where (p_from is null or c.posted_at >= p_from) and (p_to is null or c.posted_at < p_to + 1)
  group by 1, 2, 3, 4
  having count(distinct c.id) >= 3
  order by 1 desc, 2, 4;
$$;

create or replace function public.open_data_epr_certificates()
returns table (certificate_no text, issued_at timestamptz, total_kg numeric, evidence_hash text)
language sql stable security definer set search_path = public as $$
  select e.cert_no, e.issued_at, e.total_kg, e.evidence_hash
  from epr_certificates e
  join organizations o on o.id = e.issuer_org_id and not coalesce(o.is_demo, false)
  order by e.issued_at desc;
$$;

revoke all on function public.open_data_materials() from public;
revoke all on function public.open_data_tonnage(date, date) from public;
revoke all on function public.open_data_epr_certificates() from public;
grant execute on function public.open_data_materials() to anon, authenticated;
grant execute on function public.open_data_tonnage(date, date) to anon, authenticated;
grant execute on function public.open_data_epr_certificates() to anon, authenticated;
