-- Where to sell, v2: how each buyer pays, opening hours, and more demo buyers with everyday Nairobi prices.
alter table organizations add column if not exists open_hours text;

drop function if exists places_to_sell();
create or replace function places_to_sell() returns table (
  org_id uuid, name text, kind text, county text, phone text, site text, ward text, lat numeric, lng numeric, prices jsonb, pays_with text[], open_hours text
) language sql stable security definer set search_path = public as $$
  select o.id, o.name, o.kind::text, o.county, o.phone, s.name, s.ward, s.lat, s.lng,
    coalesce((select jsonb_agg(jsonb_build_object('material', x.name, 'cents', x.cents) order by x.cents desc)
      from (select m.name, max(pli.buy_cents_per_kg) cents from price_list_items pli
            join price_lists pl on pl.id = pli.price_list_id and pl.active
            join materials m on m.id = pli.material_id
            where pli.org_id = o.id group by m.name) x), '[]'::jsonb),
    coalesce((select array_agg(distinct pm.kind::text) from payment_methods pm where pm.org_id = o.id and pm.active is not false), '{}'),
    o.open_hours
  from organizations o
  left join lateral (select * from sites s where s.org_id = o.id and s.active order by s.created_at limit 1) s on true
  where o.kind in ('yard', 'aggregator')
  order by o.name
$$;
revoke execute on function places_to_sell() from public, anon;
grant execute on function places_to_sell() to authenticated;

-- Everyday buying prices (KES per kg) for the demo yards, close to what Nairobi dealers pay collectors.
do $$
declare base jsonb := '{"COPPER":700,"ALU":110,"EWASTE":80,"HDPE":28,"PP":20,"PET":20,"SCRAP":25,"PETC":12,"LDPE":12,"WHITE":14,"CARD":10,"TETRA":5,"GLASS":3}';
  o record; k text; f numeric; pl uuid; sid uuid; i int := 0;
  extra jsonb := '[
    {"name":"Gikomba Plastics Buyers","kind":"aggregator","ward":"Gikomba","lat":-1.2843,"lng":36.8366,"phone":"254722410101","hours":"Mon to Sat, 6 am to 6 pm","f":0.95},
    {"name":"Kawangware Scrap & Recycling","kind":"aggregator","ward":"Kawangware","lat":-1.2836,"lng":36.7466,"phone":"254733410202","hours":"Mon to Sat, 7 am to 5 pm","f":0.9},
    {"name":"Mathare Green Collectors Hub","kind":"aggregator","ward":"Mathare North","lat":-1.2585,"lng":36.8586,"phone":"254711410303","hours":"Every day, 7 am to 4 pm","f":1.0},
    {"name":"Ruaraka Metal & Paper Yard","kind":"yard","ward":"Baba Dogo","lat":-1.2393,"lng":36.8807,"phone":"254720410404","hours":"Mon to Fri, 8 am to 5 pm","f":1.05}
  ]';
  e jsonb;
begin
  if not exists (select 1 from organizations where is_demo) then return; end if;
  -- New demo buyers
  for e in select * from jsonb_array_elements(extra) loop
    if not exists (select 1 from organizations where name = e->>'name') then
      insert into organizations(name, kind, county, phone, is_demo, open_hours) values (e->>'name', (e->>'kind')::org_kind, 'Nairobi', e->>'phone', true, e->>'hours') returning id into sid;
      insert into sites(org_id, name, county, ward, lat, lng) values (sid, e->>'ward' || ' yard', 'Nairobi', e->>'ward', (e->>'lat')::numeric, (e->>'lng')::numeric);
      insert into price_lists(org_id, name) values (sid, 'Buying prices') returning id into pl;
      for k in select * from jsonb_object_keys(base) loop
        if (e->>'kind') = 'aggregator' and k in ('COPPER', 'EWASTE') and e->>'name' like 'Gikomba%' then continue; end if;
        insert into price_list_items(price_list_id, org_id, material_id, buy_cents_per_kg)
        select pl, sid, m.id, round((base->>k)::numeric * (e->>'f')::numeric * 100) from materials m where m.code = k;
      end loop;
      insert into payment_methods(org_id, kind, label, provider, is_default) values (sid, 'mpesa', 'M-Pesa', 'Safaricom', true);
      if e->>'name' like 'Ruaraka%' then insert into payment_methods(org_id, kind, label, provider) values (sid, 'bank', 'KCB account', 'KCB'); end if;
      if e->>'name' like 'Kawangware%' then insert into payment_methods(org_id, kind, label, provider) values (sid, 'airtel', 'Airtel Money', 'Airtel'); end if;
    end if;
  end loop;
  -- Existing demo yards: same everyday prices, each a little different
  for o in select id, name from organizations where is_demo and kind in ('yard', 'aggregator') and name in ('Kariobangi Recovery Yard', 'Dandora Green Hub') loop
    f := case when o.name like 'Kariobangi%' then 1.0 else 0.97 end;
    for k in select * from jsonb_object_keys(base) loop
      update price_list_items pli set buy_cents_per_kg = round((base->>k)::numeric * f * 100)
        from materials m where m.id = pli.material_id and m.code = k and pli.org_id = o.id;
    end loop;
    update organizations set open_hours = case when o.name like 'Kariobangi%' then 'Mon to Sat, 7 am to 6 pm' else 'Mon to Sat, 6:30 am to 5 pm' end where id = o.id;
  end loop;
end $$;
