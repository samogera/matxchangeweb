-- End-to-end check of the core flows against a local Postgres with the auth stub.
-- Run: psql -v ON_ERROR_STOP=1 -f flow_test.sql   (prints PASS lines; any failure aborts)
\set QUIET on
begin;

-- ── setup as superuser (what the super admin / invite function would do)
insert into auth.users(id, phone) values
  ('00000000-0000-0000-0000-00000000000a', null),          -- yard org admin
  ('00000000-0000-0000-0000-00000000000b', null),          -- yard operator
  ('00000000-0000-0000-0000-00000000000c', null),          -- finance
  ('00000000-0000-0000-0000-00000000000d', null),          -- buyer (recycler)
  ('00000000-0000-0000-0000-00000000000e', null);          -- producer

insert into organizations(id, name, kind, payout_auto_limit_cents, payouts_enabled) values
  ('10000000-0000-0000-0000-000000000001', 'Kariobangi Yard', 'yard', 50000, true),
  ('10000000-0000-0000-0000-000000000002', 'Nairobi Recyclers Ltd', 'recycler', 0, false),
  ('10000000-0000-0000-0000-000000000003', 'Bev Co Kenya', 'producer', 0, false);
insert into sites(id, org_id, name, county) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Main yard', 'Nairobi');

update profiles set org_id = '10000000-0000-0000-0000-000000000001', role = 'org_admin' where id = '00000000-0000-0000-0000-00000000000a';
update profiles set org_id = '10000000-0000-0000-0000-000000000001', role = 'yard_operator', site_id = '20000000-0000-0000-0000-000000000001' where id = '00000000-0000-0000-0000-00000000000b';
update profiles set org_id = '10000000-0000-0000-0000-000000000001', role = 'finance' where id = '00000000-0000-0000-0000-00000000000c';
update profiles set org_id = '10000000-0000-0000-0000-000000000002', role = 'buyer' where id = '00000000-0000-0000-0000-00000000000d';
update profiles set org_id = '10000000-0000-0000-0000-000000000003', role = 'producer' where id = '00000000-0000-0000-0000-00000000000e';

-- ── org admin sets prices (via RLS-checked inserts)
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into price_lists(id, org_id, name) values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Nov 2026');
insert into price_list_items(price_list_id, org_id, material_id, buy_cents_per_kg)
select '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', id,
       case code when 'PET' then 2500 when 'ALU' then 9000 end
  from materials where code in ('PET', 'ALU');
insert into scales(id, org_id, site_id, name) values ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Platform scale 1');

-- ── operator registers a collector and weighs in
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into collectors(id, org_id, full_name, phone, gender)
values ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Wanjiru Kamau', '254711000001', 'female');

reset role;  -- the scale-ingest edge function writes readings with the service role
insert into scale_readings(id, org_id, scale_id, weight_kg, read_at)
values ('60000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 12.400, now());
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';

-- small receipt: under KES 500 auto-limit → queued
select submit_collection(jsonb_build_object(
  'id', '70000000-0000-0000-0000-000000000001',
  'site_id', '20000000-0000-0000-0000-000000000001',
  'collector_id', '50000000-0000-0000-0000-000000000001',
  'lines', jsonb_build_array(
     jsonb_build_object('material_id', (select id from materials where code = 'PET'), 'reading_id', '60000000-0000-0000-0000-000000000001'),
     jsonb_build_object('material_id', (select id from materials where code = 'ALU'), 'weight_kg', 1.5)))) as r1 \gset
do $$ begin
  assert (select total_cents from collections where id = '70000000-0000-0000-0000-000000000001') = 12.4 * 2500 + 1.5 * 9000, 'total';
  assert (select status from payouts where collection_id = '70000000-0000-0000-0000-000000000001') = 'queued', 'auto payout queued';
  assert (select amount_cents from payouts where collection_id = '70000000-0000-0000-0000-000000000001') = 44500, 'rounded to shilling';
  raise notice 'PASS weigh-in with scale reading + manual line, auto payout queued';
end $$;

-- resending the same id (offline sync) is a no-op
do $$ declare r jsonb; begin
  r := submit_collection(jsonb_build_object('id', '70000000-0000-0000-0000-000000000001',
        'site_id', '20000000-0000-0000-0000-000000000001', 'collector_id', '50000000-0000-0000-0000-000000000001',
        'lines', jsonb_build_array(jsonb_build_object('material_id', (select id from materials where code = 'PET'), 'weight_kg', 99))));
  assert (r->>'duplicate')::boolean, 'duplicate flagged';
  assert (select count(*) from collections) = 1, 'no second receipt';
  raise notice 'PASS idempotent resubmit';
end $$;

-- reading cannot be reused
do $$ begin
  begin
    perform submit_collection(jsonb_build_object('id', gen_random_uuid(), 'site_id', '20000000-0000-0000-0000-000000000001',
      'collector_id', '50000000-0000-0000-0000-000000000001',
      'lines', jsonb_build_array(jsonb_build_object('material_id', (select id from materials where code = 'PET'),
                                                    'reading_id', '60000000-0000-0000-0000-000000000001'))));
    raise exception 'should have failed';
  exception when others then
    assert sqlerrm like '%already used%', sqlerrm;
  end;
  raise notice 'PASS scale reading single-use';
end $$;

-- big receipt → needs approval
select submit_collection(jsonb_build_object(
  'id', '70000000-0000-0000-0000-000000000002', 'site_id', '20000000-0000-0000-0000-000000000001',
  'collector_id', '50000000-0000-0000-0000-000000000001',
  'lines', jsonb_build_array(jsonb_build_object('material_id', (select id from materials where code = 'PET'), 'weight_kg', 300)))) \gset
do $$ begin
  assert (select status from payouts where collection_id = '70000000-0000-0000-0000-000000000002') = 'pending_approval', 'needs approval';
  begin perform approve_payout((select id from payouts where collection_id = '70000000-0000-0000-0000-000000000002'));
        raise exception 'operator should not approve';
  exception when others then assert sqlerrm in ('not allowed', 'a second person must approve this payout'), sqlerrm; end;
  raise notice 'PASS maker-checker blocks the operator';
end $$;

-- price edits blocked for operator by RLS
do $$ begin
  update price_list_items set buy_cents_per_kg = 1;
  assert not found, 'operator updated prices';
  raise notice 'PASS operator cannot change prices';
end $$;

-- finance approves
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select approve_payout((select id from payouts where collection_id = '70000000-0000-0000-0000-000000000002'));

-- ── worker (service role) claims and records results
reset role;
do $$ declare n int; begin
  select count(*) into n from claim_payouts(10);
  assert n = 2, 'claimed ' || n;
  perform record_payout_result(p.originator_conversation_id, 'AG_1', 0, 'ok', 'SKR1ABC' || row_number() over (), '{}'::jsonb)
     from payouts p where p.status = 'processing';
  assert (select count(*) from payouts where status = 'paid') = 2, 'paid';
  assert (select count(*) from notifications) = 4, 'receipt + paid SMS x2';
  raise notice 'PASS payouts claimed, paid, SMS queued';
end $$;

-- ── collector logs in and sees only their own records
insert into auth.users(id, phone) values ('00000000-0000-0000-0000-00000000000f', '+254711000001');  -- Wanjiru signs in by phone OTP
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
do $$ begin
  assert (select count(*) from collections) = 2, 'collector sees own receipts';
  assert (select count(*) from payouts) = 2, 'collector sees own payouts';
  assert (select count(*) from price_list_items) = 0, 'collector cannot see prices table';
  raise notice 'PASS collector portal scope';
end $$;

-- ── stock → batch → listing → bid → sale → dispatch → delivery → EPR
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ declare b uuid; begin
  select id into b from batches where material_id = (select id from materials where code = 'PET');
  assert (select weight_kg from batches where id = b) = 312.4, 'batch weight';
  perform close_batch(b);
  perform list_batch(b, 3500);
  raise notice 'PASS batch closed and listed at 312.4 kg';
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
do $$ begin
  assert (select count(*) from batches) = 1, 'buyer sees only listed batch';
  assert (select count(*) from collections) = 0, 'buyer cannot see receipts';
  perform place_bid((select id from batches limit 1), 3400, 'collect Friday');
  raise notice 'PASS buyer sees marketplace and bids';
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select accept_bid((select id from bids limit 1)) as order_id \gset
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select dispatch_order(:'order_id', 310.0, 'KDA 123X') \gset

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select confirm_delivery(:'order_id', 308.5);
do $$ begin
  assert (select count(*) from invoices) = 1, 'buyer sees invoice';
  raise notice 'PASS sale dispatched, invoiced, delivery confirmed';
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ declare c uuid; s numeric; begin
  assert (select status from batches where code like 'B-PET-%') = 'verified', 'verified';
  assert (select evidence_hash from batches where code like 'B-PET-%') is not null, 'hash';
  assert (select amount_cents from invoices limit 1) = 310 * 3400, 'invoice on out-weight';
  select on_hand_kg into s from v_stock where material = 'PET bottles (clear)';
  assert s = 2.4, 'on hand after sale ' || s;
  c := sell_epr_credits(array(select id from epr_credits), '10000000-0000-0000-0000-000000000003', 1500);
  assert (select total_kg from epr_certificates where id = c) = 308.5, 'certificate kg';
  raise notice 'PASS EPR credit 308.5 kg sold, certificate issued';
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
do $$ begin
  assert (select count(*) from epr_certificates) = 1, 'producer sees certificate';
  assert (select count(*) from payouts) = 0, 'producer cannot see payouts';
  assert (select receipts from certificate_evidence((select id from epr_certificates))) = 2, 'evidence receipts';
  assert (select women_collectors from certificate_evidence((select id from epr_certificates))) = 1, 'evidence women';
  assert (select recycler from certificate_evidence((select id from epr_certificates))) = 'Nairobi Recyclers Ltd', 'recycler';
  raise notice 'PASS producer portal scope';
end $$;

-- ── audit log is append-only and populated
reset role;
do $$ begin
  assert (select count(*) from audit_log) > 10, 'audit rows';
  begin delete from audit_log; raise exception 'deleted'; exception when others then assert sqlerrm like '%append-only%', sqlerrm; end;
  raise notice 'PASS audit log append-only';
end $$;

rollback;
