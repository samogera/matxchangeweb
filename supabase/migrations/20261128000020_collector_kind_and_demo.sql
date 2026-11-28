-- Collectors can work for a yard (team) or sell independently; demo data you can load and remove in one call.
alter table collectors add column if not exists kind text not null default 'independent' check (kind in ('independent', 'team'));
alter table organizations add column if not exists is_demo boolean not null default false;

create or replace function remove_demo_data() returns text
language plpgsql security definer set search_path = public as $$
declare v_orgs uuid[]; v_users uuid[];
begin
  select array_agg(id) into v_orgs from organizations where is_demo;
  select array_agg(id) into v_users from auth.users where email like '%@demo.matxchange.co.ke';
  if v_orgs is null then return 'no demo data'; end if;
  alter table collection_lines disable trigger collection_lines_immutable;
  alter table wallet_entries disable trigger wallet_entries_immutable;
  alter table audit_log disable trigger audit_log_immutable;
  delete from user_notifications where user_id = any(coalesce(v_users, '{}'));
  delete from carbon_issuances where project_id in (select id from carbon_projects where notes = 'demo');
  delete from carbon_projects where notes = 'demo';
  delete from contact_messages where email like '%@demo.matxchange.co.ke';
  delete from report_events where report_id in (select id from waste_reports where reporter_id = any(coalesce(v_users, '{}')));
  delete from waste_reports where reporter_id = any(coalesce(v_users, '{}'));
  delete from pickups where user_id = any(coalesce(v_users, '{}')) or org_id = any(v_orgs);
  delete from vehicle_pings where org_id = any(v_orgs);
  delete from trip_events where org_id = any(v_orgs);
  delete from trips where org_id = any(v_orgs);
  delete from vehicles where org_id = any(v_orgs);
  delete from epr_credits where org_id = any(v_orgs);
  delete from wallet_entries where org_id = any(v_orgs);
  delete from payment_methods where org_id = any(v_orgs);
  delete from payouts where org_id = any(v_orgs);
  delete from sales_orders where org_id = any(v_orgs);
  delete from bids where seller_org_id = any(v_orgs);
  delete from customers where org_id = any(v_orgs);
  update collection_lines set batch_id = null where org_id = any(v_orgs);
  delete from stock_movements where org_id = any(v_orgs);
  delete from batches where org_id = any(v_orgs);
  delete from collection_lines where org_id = any(v_orgs);
  delete from collections where org_id = any(v_orgs);
  delete from collectors where org_id = any(v_orgs);
  delete from price_list_items where org_id = any(v_orgs);
  delete from price_lists where org_id = any(v_orgs);
  delete from audit_log where org_id = any(v_orgs) or actor = any(coalesce(v_users, '{}'));
  update profiles set org_id = null where org_id = any(v_orgs);
  delete from sites where org_id = any(v_orgs);
  delete from organizations where id = any(v_orgs);
  delete from auth.users where id = any(coalesce(v_users, '{}'));
  alter table collection_lines enable trigger collection_lines_immutable;
  alter table wallet_entries enable trigger wallet_entries_immutable;
  alter table audit_log enable trigger audit_log_immutable;
  return 'demo data removed';
end $$;
revoke execute on function remove_demo_data() from public, anon, authenticated;

create or replace function seed_demo() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  y1 uuid; y2 uuid; r1 uuid; r2 uuid; pr uuid; co uuid; s1 uuid; s2 uuid; sr1 uuid; sr2 uuid;
  u_admin uuid; u_op uuid; u_fin uuid; u_drv uuid; u_drv2 uuid; u_agg uuid; u_buy uuid; u_prod uuid; u_reg uuid; u_col uuid;
  pl1 uuid; pl2 uuid; mm record; col record; c_id uuid; p_id uuid; n int := 0; d int; k int; l int; w numeric; price int; tot_kg numeric; tot_c bigint;
  b_id uuid; v1 uuid; v2 uuid; v3 uuid; v4 uuid; t1 uuid; t2 uuid; t3 uuid; mp1 uuid; mp2 uuid; i int; lat numeric; lng numeric;
  first_names text[] := array['Wanjiku','Achieng','Mwangi','Otieno','Njeri','Kiptoo','Atieno','Kamau','Wairimu','Omondi','Chebet','Mutua','Akinyi','Kariuki','Nyambura','Odhiambo','Jepkosgei','Muthoni','Barasa','Wekesa','Halima','Abdi','Zawadi','Baraka','Imani','Juma','Amina','Kibet'];
  last_names text[] := array['Kamau','Otieno','Wanjiru','Mutua','Ochieng','Njoroge','Kiprono','Wambui','Odera','Muriuki','Hassan','Owino','Gitau','Chege','Nduta','Korir'];
  wards text[] := array['Kariobangi North','Dandora II','Korogocho','Huruma','Mathare North','Baba Dogo','Lucky Summer','Kariobangi South'];
  mats uuid[]; prices int[];
begin
  if exists (select 1 from organizations where is_demo) then return 'demo data already loaded'; end if;

  -- people (demo logins cannot sign in: no password)
  create temp table _u(id uuid, email text, name text) on commit drop;
  insert into _u values
    (gen_random_uuid(),'grace.wanjiru@demo.matxchange.co.ke','Grace Wanjiru'),(gen_random_uuid(),'peter.otieno@demo.matxchange.co.ke','Peter Otieno'),
    (gen_random_uuid(),'mercy.achieng@demo.matxchange.co.ke','Mercy Achieng'),(gen_random_uuid(),'john.kamau@demo.matxchange.co.ke','John Kamau'),
    (gen_random_uuid(),'ali.hassan@demo.matxchange.co.ke','Ali Hassan'),(gen_random_uuid(),'faith.njeri@demo.matxchange.co.ke','Faith Njeri'),
    (gen_random_uuid(),'daniel.mutua@demo.matxchange.co.ke','Daniel Mutua'),(gen_random_uuid(),'esther.wambui@demo.matxchange.co.ke','Esther Wambui'),
    (gen_random_uuid(),'kevin.omondi@demo.matxchange.co.ke','Kevin Omondi'),(gen_random_uuid(),'brian.kiptoo@demo.matxchange.co.ke','Brian Kiptoo');
  insert into auth.users(instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, now(), '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', name), now() - interval '40 days', now() from _u;
  select id into u_admin from _u where name='Grace Wanjiru'; select id into u_op from _u where name='Peter Otieno';
  select id into u_fin from _u where name='Mercy Achieng'; select id into u_drv from _u where name='John Kamau';
  select id into u_agg from _u where name='Ali Hassan'; select id into u_buy from _u where name='Faith Njeri';
  select id into u_prod from _u where name='Daniel Mutua'; select id into u_reg from _u where name='Esther Wambui';
  select id into u_col from _u where name='Kevin Omondi'; select id into u_drv2 from _u where name='Brian Kiptoo';
  update profiles set notify = '{"email":{"payouts":false,"trips":false,"reports":false,"account":false,"marketplace":false}}'::jsonb where id in (select id from _u);

  -- organizations and sites
  insert into organizations(name, kind, plan, county, phone, payouts_enabled, is_demo) values ('Kariobangi Recovery Yard','yard','growth','Nairobi','254711000101',true,true) returning id into y1;
  insert into organizations(name, kind, plan, county, phone, payouts_enabled, is_demo) values ('Dandora Green Hub','aggregator','starter','Nairobi','254711000202',true,true) returning id into y2;
  insert into organizations(name, kind, plan, county, is_demo) values ('Mwangaza Plastics Recyclers','recycler','growth','Kiambu',true) returning id into r1;
  insert into organizations(name, kind, plan, county, is_demo) values ('Athi River Paper Mills','recycler','pilot','Machakos',true) returning id into r2;
  insert into organizations(name, kind, plan, county, is_demo) values ('Pwani Beverages Ltd','producer','enterprise','Nairobi',true) returning id into pr;
  insert into organizations(name, kind, plan, county, is_demo) values ('Nairobi City County · Environment','county','pilot','Nairobi',true) returning id into co;
  insert into sites(org_id, name, county, ward, lat, lng) values (y1,'Kariobangi main yard','Nairobi','Kariobangi North',-1.254700,36.879600) returning id into s1;
  insert into sites(org_id, name, county, ward, lat, lng) values (y2,'Dandora hub','Nairobi','Dandora II',-1.248900,36.903000) returning id into s2;
  insert into sites(org_id, name, county, ward, lat, lng) values (r1,'Ruiru plant','Kiambu','Ruiru',-1.146000,36.960000) returning id into sr1;
  insert into sites(org_id, name, county, ward, lat, lng) values (r2,'Athi River mill','Machakos','Athi River',-1.456000,36.978000) returning id into sr2;
  update profiles set role='org_admin', org_id=y1, site_id=s1, onboarded=true, title='Yard manager' where id=u_admin;
  update profiles set role='yard_operator', org_id=y1, site_id=s1, onboarded=true, title='Scale operator' where id=u_op;
  update profiles set role='finance', org_id=y1, onboarded=true, title='Finance officer' where id=u_fin;
  update profiles set role='driver', org_id=y1, onboarded=true, phone='254722000303' where id=u_drv;
  update profiles set role='driver', org_id=y2, onboarded=true, phone='254722000404' where id=u_drv2;
  update profiles set role='org_admin', org_id=y2, site_id=s2, onboarded=true, title='Hub manager' where id=u_agg;
  update profiles set role='buyer', org_id=r1, onboarded=true, title='Procurement lead' where id=u_buy;
  update profiles set role='producer', org_id=pr, onboarded=true, title='Sustainability manager' where id=u_prod;
  update profiles set role='regulator', org_id=co, onboarded=true, title='Environment officer' where id=u_reg;
  update profiles set onboarded=true where id=u_col;

  -- prices
  select array_agg(id order by code), array_agg(case code when 'ALU' then 12000 when 'COPPER' then 65000 when 'SCRAP' then 2200 when 'PET' then 2500 when 'PETC' then 1800
    when 'HDPE' then 3000 when 'PP' then 2600 when 'LDPE' then 1500 when 'CARD' then 1200 when 'WHITE' then 1400 when 'TETRA' then 800 when 'GLASS' then 400 when 'EWASTE' then 9000 else 300 end order by code)
    into mats, prices from materials where active and code <> 'ORG';
  insert into price_lists(org_id, name) values (y1,'Standard buy prices') returning id into pl1;
  insert into price_lists(org_id, name) values (y2,'Hub prices') returning id into pl2;
  for i in 1..array_length(mats,1) loop
    insert into price_list_items(price_list_id, org_id, material_id, buy_cents_per_kg, sell_cents_per_kg) values (pl1, y1, mats[i], prices[i], round(prices[i]*1.35));
    insert into price_list_items(price_list_id, org_id, material_id, buy_cents_per_kg, sell_cents_per_kg) values (pl2, y2, mats[i], round(prices[i]*0.95), round(prices[i]*1.3));
  end loop;

  -- collectors: a mix of the yard's own team and independent pickers
  for i in 1..28 loop
    insert into collectors(org_id, full_name, phone, gender, ward, kind, created_by, payout_method, bank_name, bank_account_last4, lat, lng, created_at, user_id)
    values (case when i <= 18 then y1 else y2 end,
            first_names[1 + (i*7) % array_length(first_names,1)] || ' ' || last_names[1 + (i*5) % array_length(last_names,1)],
            '2547' || lpad((10000000 + i*137911 % 89999999)::text, 8, '0'),
            case when i % 5 = 0 then 'undisclosed' when i % 2 = 0 then 'female' else 'male' end,
            wards[1 + i % array_length(wards,1)],
            case when i % 3 = 0 then 'team' else 'independent' end, u_op,
            case when i % 7 = 0 then 'bank'::pay_method_kind else 'mpesa'::pay_method_kind end,
            case when i % 7 = 0 then (array['Equity Bank','KCB','Co-op Bank'])[1 + i % 3] end,
            case when i % 7 = 0 then lpad((1000 + i*37 % 8999)::text, 4, '0') end,
            (case when i <= 18 then -1.2547 else -1.2489 end) + (random() - 0.5) * 0.03,
            (case when i <= 18 then 36.8796 else 36.9030 end) + (random() - 0.5) * 0.03,
            now() - ((40 - i) || ' days')::interval,
            case when i = 1 then u_col end);
  end loop;
  update collectors set full_name = 'Kevin Omondi' where user_id = u_col;

  -- payment methods and float
  insert into payment_methods(org_id, kind, label, provider, holder_name, shortcode, is_default) values (y1,'mpesa','M-Pesa B2C float','Safaricom','Kariobangi Recovery Yard','600914',true) returning id into mp1;
  insert into payment_methods(org_id, kind, label, provider, holder_name, last4, branch) values (y1,'bank','Equity operating account','Equity','Kariobangi Recovery Yard','4421','Eastleigh');
  insert into payment_methods(org_id, kind, label, provider, holder_name, last4, expiry) values (y1,'card','Company debit card','Visa','Grace Wanjiru','8830','09/28');
  insert into payment_methods(org_id, kind, label, provider, holder_name, shortcode, is_default) values (y2,'mpesa','M-Pesa B2C float','Safaricom','Dandora Green Hub','600377',true) returning id into mp2;
  insert into wallet_entries(org_id, method_id, kind, amount_cents, description, reference, created_by, at) values
    (y1, mp1, 'topup', 25000000, 'Float top-up from Equity operating account', 'RKL8H2Q9TX', u_fin, now() - interval '32 days'),
    (y1, mp1, 'topup', 15000000, 'Float top-up from Equity operating account', 'SAB3K7M1PZ', u_fin, now() - interval '15 days'),
    (y1, mp1, 'topup', 10000000, 'Float top-up', 'SDF4N8C2WE', u_fin, now() - interval '3 days'),
    (y2, mp2, 'topup', 12000000, 'Float top-up', 'RKP2W5D8LM', u_agg, now() - interval '28 days');

  -- open batches per material per yard
  create temp table _b(org uuid, site uuid, mat uuid, id uuid) on commit drop;
  for i in 1..array_length(mats,1) loop
    insert into batches(org_id, site_id, material_id, code, status) values (y1, s1, mats[i], 'KRY-B' || lpad(i::text,3,'0'), 'open') returning id into b_id;
    insert into _b values (y1, s1, mats[i], b_id);
    insert into batches(org_id, site_id, material_id, code, status) values (y2, s2, mats[i], 'DGH-B' || lpad(i::text,3,'0'), 'open') returning id into b_id;
    insert into _b values (y2, s2, mats[i], b_id);
  end loop;

  -- 30 days of weigh-ins, each paid on M-Pesa or by bank
  for d in 0..29 loop
    for col in select c.id, c.org_id, c.full_name, c.phone, c.payout_method from collectors c where c.org_id in (y1, y2) and random() < 0.32 loop
      n := n + 1; c_id := gen_random_uuid(); tot_kg := 0; tot_c := 0;
      insert into collections(id, org_id, site_id, collector_id, receipt_no, total_kg, total_cents, captured_at, posted_at, posted_by)
      values (c_id, col.org_id, case when col.org_id = y1 then s1 else s2 end, col.id, (case when col.org_id = y1 then 'KRY-' else 'DGH-' end) || lpad(n::text, 5, '0'), 0, 0,
              now() - (d || ' days')::interval - ((7 + random()*9) || ' hours')::interval, now() - (d || ' days')::interval - ((6 + random()*8) || ' hours')::interval,
              case when col.org_id = y1 then u_op else u_agg end);
      for l in 1..(1 + floor(random()*3))::int loop
        k := 1 + floor(random() * array_length(mats,1))::int;
        w := round((3 + random() * case when prices[k] > 10000 then 12 else 85 end)::numeric, 1);
        price := case when col.org_id = y1 then prices[k] else round(prices[k]*0.95) end;
        select id into b_id from _b where org = col.org_id and mat = mats[k];
        insert into collection_lines(collection_id, org_id, material_id, weight_kg, unit_cents_per_kg, amount_cents, batch_id)
        values (c_id, col.org_id, mats[k], w, price, round(w * price), b_id);
        insert into stock_movements(org_id, site_id, material_id, batch_id, qty_kg, source, source_id, created_by)
        values (col.org_id, case when col.org_id = y1 then s1 else s2 end, mats[k], b_id, w, 'collection', c_id, u_op);
        tot_kg := tot_kg + w; tot_c := tot_c + round(w * price);
      end loop;
      tot_c := greatest(100, round(tot_c / 100.0) * 100);
      update collections set total_kg = tot_kg, total_cents = tot_c where id = c_id;
      insert into payouts(org_id, collection_id, collector_id, phone, amount_cents, status, requested_by, created_at)
      values (col.org_id, c_id, col.id, col.phone, tot_c, case when d = 0 and tot_c > 500000 then 'pending_approval' else 'queued' end::payout_status, u_op,
              now() - (d || ' days')::interval - interval '5 hours')
      returning id into p_id;
      if not (d = 0 and random() < 0.4) then
        update payouts set status = case when random() < 0.03 then 'failed' else 'paid' end::payout_status,
          mpesa_receipt = 'S' || upper(substr(md5(random()::text), 1, 9)), paid_at = created_at + interval '2 minutes',
          approved_by = u_fin, approved_at = created_at + interval '1 minute', result_desc = 'The service request is processed successfully.'
        where id = p_id and status = 'queued';
      end if;
    end loop;
  end loop;
  update payouts set result_desc = 'Recipient phone number is not registered on M-Pesa' where org_id in (y1, y2) and status = 'failed';

  -- some batches closed, listed and sold
  update batches set status = 'listed', closed_at = now() - interval '3 days', listed_at = now() - interval '3 days', ask_cents_per_kg = 3400
    where code in ('KRY-B008','KRY-B006');   -- PET, HDPE (alphabetical order of codes)
  insert into bids(batch_id, seller_org_id, buyer_org_id, cents_per_kg, note, created_by)
    select id, y1, r1, 3250, 'Can collect Thursday with our truck', u_buy from batches where code = 'KRY-B008';
  insert into customers(org_id, linked_org_id, name, email) values (y1, r1, 'Mwangaza Plastics Recyclers', 'procurement@demo.matxchange.co.ke');
  insert into customers(org_id, linked_org_id, name) values (y1, r2, 'Athi River Paper Mills');

  -- fleet
  insert into vehicles(org_id, reg_no, kind, make_model, capacity_kg, driver_user_id, driver_name, driver_phone, status, last_lat, last_lng, last_speed_kmh, last_ping_at)
    values (y1,'KDK 214M','truck','Isuzu FRR',5000,u_drv,'John Kamau','254722000303','on_trip',-1.2047,36.9010,42,now() - interval '40 seconds') returning id into v1;
  insert into vehicles(org_id, reg_no, kind, make_model, capacity_kg, driver_name, driver_phone, status, last_lat, last_lng, last_ping_at)
    values (y1,'KCX 902P','pickup','Toyota Hilux',1200,'Samuel Ouma','254722000505','available',-1.2547,36.8796,now() - interval '3 hours') returning id into v2;
  insert into vehicles(org_id, reg_no, kind, make_model, capacity_kg, driver_name, status, last_lat, last_lng, last_ping_at)
    values (y1,'KDA 557T','lorry','Mitsubishi Fuso',10000,'Not assigned','maintenance',-1.2550,36.8801,now() - interval '2 days') returning id into v3;
  insert into vehicles(org_id, reg_no, kind, make_model, capacity_kg, driver_user_id, driver_name, driver_phone, status, last_lat, last_lng, last_speed_kmh, last_ping_at)
    values (y2,'KDG 118Q','truck','Hino 300',4000,u_drv2,'Brian Kiptoo','254722000404','on_trip',-1.3600,36.9420,55,now() - interval '25 seconds') returning id into v4;

  insert into trips(org_id, code, vehicle_id, status, origin_site_id, origin_name, origin_lat, origin_lng, destination_name, destination_lat, destination_lng, destination_org_id,
                    material_summary, load_kg, planned_at, departed_at, eta, created_by)
    values (y1,'TRP-1042',v1,'in_transit',s1,'Kariobangi main yard',-1.2547,36.8796,'Mwangaza Plastics, Ruiru',-1.1460,36.9600,r1,'PET bales, HDPE',3850,
            now() - interval '2 hours', now() - interval '50 minutes', now() + interval '25 minutes', u_admin) returning id into t1;
  insert into trips(org_id, code, vehicle_id, status, origin_site_id, origin_name, origin_lat, origin_lng, destination_name, destination_lat, destination_lng, destination_org_id,
                    material_summary, load_kg, planned_at, departed_at, eta, created_by)
    values (y2,'TRP-2017',v4,'in_transit',s2,'Dandora hub',-1.2489,36.9030,'Athi River Paper Mills',-1.4560,36.9780,r2,'Cardboard (OCC), white paper',3200,
            now() - interval '90 minutes', now() - interval '35 minutes', now() + interval '40 minutes', u_agg) returning id into t2;
  insert into trips(org_id, code, vehicle_id, status, origin_site_id, origin_name, origin_lat, origin_lng, destination_name, destination_lat, destination_lng, destination_org_id,
                    material_summary, load_kg, planned_at, departed_at, arrived_at, delivered_at, created_by)
    values (y1,'TRP-1039',v2,'delivered',s1,'Kariobangi main yard',-1.2547,36.8796,'Mwangaza Plastics, Ruiru',-1.1460,36.9600,r1,'PET bottles (clear)',1150,
            now() - interval '2 days', now() - interval '2 days' + interval '1 hour', now() - interval '2 days' + interval '2 hours', now() - interval '2 days' + interval '150 minutes', u_admin) returning id into t3;
  insert into trips(org_id, code, vehicle_id, status, origin_site_id, origin_name, origin_lat, origin_lng, destination_name, destination_lat, destination_lng, destination_org_id,
                    material_summary, load_kg, planned_at, created_by)
    values (y1,'TRP-1043',v2,'planned',s1,'Kariobangi main yard',-1.2547,36.8796,'Athi River Paper Mills',-1.4560,36.9780,r2,'Cardboard (OCC)',900, now() + interval '1 day', u_admin);
  -- GPS trail for the two live trucks (Thika Road north; Mombasa Road south)
  for i in 0..24 loop
    lat := -1.2547 + (-1.2047 + 1.2547) * i / 24.0 + sin(i / 3.0) * 0.0015;
    lng := 36.8796 + (36.9010 - 36.8796) * i / 24.0;
    insert into vehicle_pings(vehicle_id, org_id, trip_id, lat, lng, speed_kmh, at) values (v1, y1, t1, lat, lng, 30 + random()*35, now() - ((24 - i) * 2 || ' minutes')::interval);
    lat := -1.2489 + (-1.3600 + 1.2489) * i / 24.0 + cos(i / 4.0) * 0.0012;
    lng := 36.9030 + (36.9420 - 36.9030) * i / 24.0;
    insert into vehicle_pings(vehicle_id, org_id, trip_id, lat, lng, speed_kmh, at) values (v4, y2, t2, lat, lng, 35 + random()*30, now() - ((24 - i) * 1.4 || ' minutes')::interval);
  end loop;
  insert into trip_events(trip_id, org_id, kind, label, lat, lng, at, created_by) values
    (t1, y1, 'created', 'Trip planned by Grace Wanjiru', null, null, now() - interval '2 hours', u_admin),
    (t1, y1, 'loading', 'Loading 3,850 kg at Kariobangi', -1.2547, 36.8796, now() - interval '75 minutes', u_drv),
    (t1, y1, 'in_transit', 'Departed the yard', -1.2547, 36.8796, now() - interval '50 minutes', u_drv),
    (t1, y1, 'checkpoint', 'Passed Roysambu on Thika Road', -1.2190, 36.8890, now() - interval '20 minutes', u_drv),
    (t2, y2, 'created', 'Trip planned by Ali Hassan', null, null, now() - interval '90 minutes', u_agg),
    (t2, y2, 'in_transit', 'Departed Dandora hub', -1.2489, 36.9030, now() - interval '35 minutes', u_drv2),
    (t3, y1, 'delivered', 'Delivered 1,150 kg, weighed at the gate', -1.1460, 36.9600, now() - interval '2 days' + interval '150 minutes', u_buy);

  -- pickups logged by an independent collector on his phone
  for i in 1..14 loop
    insert into pickups(user_id, org_id, material_id, material_text, est_kg, location_name, lat, lng, status, collected_at)
    select u_col, case when i % 3 = 0 then y1 end, m.id, m.name, round((5 + random()*40)::numeric, 1),
           (array['Gikomba market','Kariobangi North estate','Outering Road','Huruma flats','Mathare river bank'])[1 + i % 5],
           -1.26 + random()*0.02, 36.87 + random()*0.02, case when i < 10 then 'sold' else 'logged' end, now() - ((i * 41) || ' hours')::interval
    from materials m where m.code = (array['PET','HDPE','CARD','ALU','PETC'])[1 + i % 5];
  end loop;

  -- waste reports
  insert into waste_reports(ref, reporter_id, kind, waste_types, quantity_band, urgency, location_name, county, lat, lng, description, status, created_at)
  values ('WR-DEMO-01', u_col, 'illegal_dumping', array['Plastics','Mixed'], 'Truck load', 'high', 'Kariobangi South, next to the river', 'Nairobi', -1.2610, 36.8850, 'Fresh dumping overnight, blocking the drainage.', 'under_review', now() - interval '2 days'),
         ('WR-DEMO-02', u_col, 'overflowing_point', array['Mixed'], 'A few bags', 'normal', 'Huruma market collection point', 'Nairobi', -1.2580, 36.8700, 'Collection point full since Monday.', 'actioned', now() - interval '6 days'),
         ('WR-DEMO-03', u_reg, 'collection_request', array['Cardboard'], 'Pickup load', 'low', 'Baba Dogo industrial area', 'Nairobi', -1.2420, 36.8880, 'Factory has 300 kg of cardboard ready for collection.', 'submitted', now() - interval '5 hours');
  insert into report_events(report_id, status, label, by_user, at)
  select id, 'under_review', 'County officer assigned to inspect', u_reg, now() - interval '1 day' from waste_reports where ref = 'WR-DEMO-01';

  -- carbon project (draft)
  insert into carbon_projects(name, county, market, notes) values ('Nairobi plastics recovery (demo)', 'Nairobi', 'voluntary', 'demo');

  update user_notifications set email_status = 'skipped' where email_status = 'pending' and created_at > now() - interval '10 minutes';
  return format('demo data loaded: %s weigh-ins', n);
end $$;
revoke execute on function seed_demo() from public, anon, authenticated;
