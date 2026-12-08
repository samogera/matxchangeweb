-- Live impact totals for the website and the Impact page. Real organizations only (demo excluded), no personal data.
create or replace function public.open_data_totals()
returns table (kg numeric, collections bigint, collectors bigint, materials bigint, counties bigint, kes_paid numeric,
               co2e_avoided_kg numeric, avg_monthly_kes_per_collector numeric, since date, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  with l as (
    select c.id, c.collector_id, c.total_cents, c.posted_at, l.weight_kg, l.material_id, m.co2e_kg_per_kg,
           coalesce(nullif(s.county, ''), nullif(o.county, '')) county
      from collection_lines l
      join collections c on c.id = l.collection_id and c.status = 'posted' and c.posted_at is not null
      join organizations o on o.id = c.org_id and not coalesce(o.is_demo, false)
      left join sites s on s.id = c.site_id
      join materials m on m.id = l.material_id
  ), cm as (
    select collector_id, date_trunc('month', posted_at) mon, sum(total_cents) cents
      from (select distinct id, collector_id, posted_at, total_cents from l) x
     where collector_id is not null group by 1, 2
  )
  select round(coalesce(sum(l.weight_kg), 0), 1),
         count(distinct l.id),
         count(distinct l.collector_id),
         count(distinct l.material_id),
         count(distinct l.county),
         round(coalesce((select sum(total_cents) from (select distinct id, total_cents from l) y), 0) / 100.0, 0),
         round(coalesce(sum(l.weight_kg * coalesce(l.co2e_kg_per_kg, 0)), 0), 1),
         (select round(avg(cents) / 100.0, 0) from cm),
         (min(l.posted_at) at time zone 'Africa/Nairobi')::date,
         now()
    from l;
$$;
revoke all on function public.open_data_totals() from public;
grant execute on function public.open_data_totals() to anon, authenticated;
