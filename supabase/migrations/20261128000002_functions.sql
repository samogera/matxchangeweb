-- MatXchange Lite: helpers, business functions, triggers.
-- Clients never write money, stock or credits directly: they call these functions (supabase.rpc).

-- ───────────────────────── identity helpers ─────────────────────────
create or replace function auth_org() returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from profiles where id = auth.uid() and active
$$;

create or replace function auth_role() returns app_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and active
$$;

create or replace function has_role(variadic roles app_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = any(roles) from profiles where id = auth.uid() and active), false)
$$;

create or replace function is_super_admin() returns boolean
language sql stable set search_path = public as $$ select has_role('super_admin') $$;

-- Staff of an org (everyone except collectors, buyers and producers)
create or replace function is_staff_of(p_org uuid) returns boolean
language sql stable set search_path = public as $$
  select auth_org() = p_org and has_role('org_admin', 'yard_operator', 'finance', 'auditor')
$$;

create or replace function require_role(p_org uuid, variadic roles app_role[]) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if not (is_super_admin() or (auth_org() = p_org and has_role(variadic roles))) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end $$;

-- ───────────────────────── small utilities ─────────────────────────
create or replace function fmt_kes(cents bigint) returns text
language sql immutable set search_path = public as $$ select 'KES ' || to_char(cents / 100.0, 'FM999,999,990') $$;

create or replace function touch_updated_at() returns trigger
language plpgsql set search_path = public as $$ begin new.updated_at := now(); return new; end $$;
create trigger payouts_touch before update on payouts for each row execute function touch_updated_at();

-- Batch weight = sum of its movements (in only; sales move stock out but the batch keeps its weight)
create or replace function sync_batch_weight() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update batches b
     set weight_kg = coalesce((select sum(qty_kg) from stock_movements m
                               where m.batch_id = b.id and m.source in ('collection', 'reversal', 'adjustment')), 0)
   where b.id = coalesce(new.batch_id, old.batch_id);
  return null;
end $$;
create trigger stock_movements_batch_weight
  after insert or update or delete on stock_movements
  for each row execute function sync_batch_weight();

-- Append-only audit trail
create or replace function write_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  insert into audit_log(org_id, table_name, row_id, action, actor, old_row, new_row)
  values ((r->>'org_id')::uuid, tg_table_name, (r->>'id')::uuid, tg_op, auth.uid(),
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['collections', 'collection_lines', 'payouts', 'stock_movements', 'batches',
                           'sales_orders', 'invoices', 'epr_credits', 'epr_certificates', 'price_list_items',
                           'collectors', 'profiles']
  loop
    execute format('create trigger %I_audit after insert or update or delete on %I
                    for each row execute function write_audit()', t, t);
  end loop;
end $$;

create or replace function block_audit_changes() returns trigger
language plpgsql set search_path = public as $$ begin raise exception 'audit_log is append-only'; end $$;
create trigger audit_log_immutable before update or delete on audit_log
  for each row execute function block_audit_changes();

-- Only the platform can change an org's plan, kind or switch payouts on
create or replace function guard_org_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_super_admin()
     and (new.plan, new.kind, new.payouts_enabled) is distinct from (old.plan, old.kind, old.payouts_enabled) then
    raise exception 'plan, type and payout activation are managed by MatXchange';
  end if;
  return new;
end $$;
create trigger organizations_guard before update on organizations for each row execute function guard_org_fields();

-- Posted lines never change; corrections are reversals
create or replace function block_line_changes() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' then raise exception 'collection lines cannot be deleted; reverse the collection'; end if;
  if (new.weight_kg, new.unit_cents_per_kg, new.amount_cents, new.material_id)
     is distinct from (old.weight_kg, old.unit_cents_per_kg, old.amount_cents, old.material_id) then
    raise exception 'collection lines cannot be edited; reverse the collection';
  end if;
  return new;
end $$;
create trigger collection_lines_immutable before update or delete on collection_lines
  for each row execute function block_line_changes();

-- ───────────────────────── pricing ─────────────────────────
create or replace function current_buy_price(p_org uuid, p_material uuid) returns integer
language sql stable security definer set search_path = public as $$
  select i.buy_cents_per_kg
    from price_list_items i join price_lists l on l.id = i.price_list_id
   where l.org_id = p_org and l.active and l.valid_from <= current_date and i.material_id = p_material
   order by l.valid_from desc, l.created_at desc
   limit 1
$$;

-- Open batch for a site + material, created on demand
create or replace function open_batch_for(p_org uuid, p_site uuid, p_material uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_code text;
begin
  select id into v_id from batches
   where site_id = p_site and material_id = p_material and status = 'open';
  if v_id is not null then return v_id; end if;
  select 'B-' || m.code || '-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('batch_seq')::text, 5, '0')
    into v_code from materials m where m.id = p_material;
  insert into batches(org_id, site_id, material_id, code) values (p_org, p_site, p_material, v_code)
  on conflict do nothing
  returning id into v_id;
  if v_id is null then  -- a concurrent call opened it
    select id into v_id from batches where site_id = p_site and material_id = p_material and status = 'open';
  end if;
  return v_id;
end $$;

-- ───────────────────────── weigh-in ─────────────────────────
-- p = { id, site_id, collector_id, captured_at, notes,
--       lines: [{ material_id, weight_kg?, reading_id?, photo_path? }] }
-- Weight comes from the signed scale reading when reading_id is given; prices always come from the server.
-- Idempotent: re-sending the same id returns the existing receipt (offline sync).
create or replace function submit_collection(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := (p->>'id')::uuid;
  v_site sites%rowtype;
  v_org organizations%rowtype;
  v_collector collectors%rowtype;
  v_line jsonb;
  v_weight numeric(12,3);
  v_price integer;
  v_amount bigint;
  v_batch uuid;
  v_reading scale_readings%rowtype;
  v_total_kg numeric(12,3) := 0;
  v_total bigint := 0;
  v_payout_cents bigint;
  v_receipt text;
  v_payout_id uuid;
  v_payout_status payout_status;
  v_material text;
begin
  if v_id is null then raise exception 'id is required'; end if;

  if exists (select 1 from collections where id = v_id) then
    return (select jsonb_build_object('collection_id', c.id, 'receipt_no', c.receipt_no, 'total_cents', c.total_cents,
                                      'payout_id', po.id, 'payout_status', po.status, 'duplicate', true)
              from collections c left join payouts po on po.collection_id = c.id where c.id = v_id);
  end if;

  select * into v_site from sites where id = (p->>'site_id')::uuid and active;
  if not found then raise exception 'unknown site'; end if;
  perform require_role(v_site.org_id, 'yard_operator', 'org_admin');
  select * into v_org from organizations where id = v_site.org_id;

  select * into v_collector from collectors where id = (p->>'collector_id')::uuid and org_id = v_site.org_id and active;
  if not found then raise exception 'unknown collector'; end if;

  if jsonb_array_length(coalesce(p->'lines', '[]')) = 0 then raise exception 'at least one line is required'; end if;

  v_receipt := 'RC-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('receipt_seq')::text, 6, '0');

  insert into collections(id, org_id, site_id, collector_id, receipt_no, captured_at, notes, posted_by)
  values (v_id, v_site.org_id, v_site.id, v_collector.id, v_receipt,
          coalesce((p->>'captured_at')::timestamptz, now()), p->>'notes', auth.uid());

  for v_line in select * from jsonb_array_elements(p->'lines') loop
    if v_line ? 'reading_id' and v_line->>'reading_id' is not null then
      select * into v_reading from scale_readings
       where id = (v_line->>'reading_id')::uuid and org_id = v_site.org_id and not used
       for update;
      if not found then raise exception 'scale reading is unknown or already used'; end if;
      if v_reading.received_at < now() - interval '30 minutes' then raise exception 'scale reading is too old'; end if;
      update scale_readings set used = true where id = v_reading.id;
      v_weight := v_reading.weight_kg;
    else
      v_weight := (v_line->>'weight_kg')::numeric;
      v_reading := null;
    end if;
    if v_weight is null or v_weight <= 0 then raise exception 'weight must be positive'; end if;

    v_price := current_buy_price(v_site.org_id, (v_line->>'material_id')::uuid);
    if v_price is null then
      select name into v_material from materials where id = (v_line->>'material_id')::uuid;
      raise exception 'no buying price set for %', coalesce(v_material, 'this material');
    end if;

    v_amount := round(v_weight * v_price);
    v_batch := open_batch_for(v_site.org_id, v_site.id, (v_line->>'material_id')::uuid);

    insert into collection_lines(collection_id, org_id, material_id, weight_kg, unit_cents_per_kg, amount_cents,
                                 reading_id, batch_id, photo_path)
    values (v_id, v_site.org_id, (v_line->>'material_id')::uuid, v_weight, v_price, v_amount,
            v_reading.id, v_batch, v_line->>'photo_path');

    insert into stock_movements(org_id, site_id, material_id, batch_id, qty_kg, source, source_id, created_by)
    values (v_site.org_id, v_site.id, (v_line->>'material_id')::uuid, v_batch, v_weight, 'collection', v_id, auth.uid());

    v_total_kg := v_total_kg + v_weight;
    v_total := v_total + v_amount;
  end loop;

  update collections set total_kg = v_total_kg, total_cents = v_total where id = v_id;

  -- M-Pesa pays whole shillings: round down to the shilling
  v_payout_cents := (v_total / 100) * 100;
  if v_payout_cents > 0 then
    v_payout_status := case when v_payout_cents <= v_org.payout_auto_limit_cents then 'queued' else 'pending_approval' end;
    insert into payouts(org_id, collection_id, collector_id, phone, amount_cents, status, requested_by, next_attempt_at)
    values (v_site.org_id, v_id, v_collector.id, coalesce(v_collector.mpesa_phone, v_collector.phone),
            v_payout_cents, v_payout_status, auth.uid(), now())
    returning id into v_payout_id;
  end if;

  insert into notifications(org_id, recipient, body)
  values (v_site.org_id, v_collector.phone,
          format('%s: receipt %s, %s kg, %s. %s', v_org.name, v_receipt, trim(to_char(v_total_kg, 'FM999990.0')),
                 fmt_kes(v_total),
                 case v_payout_status when 'queued' then 'M-Pesa payment is on the way.'
                                      when 'pending_approval' then 'Payment will be sent after approval.'
                                      else '' end));

  return jsonb_build_object('collection_id', v_id, 'receipt_no', v_receipt, 'total_kg', v_total_kg,
                            'total_cents', v_total, 'payout_id', v_payout_id, 'payout_status', v_payout_status,
                            'duplicate', false);
end $$;

-- Reverse a posted collection (wrong weight, wrong collector). Only before the money has gone.
create or replace function reverse_collection(p_collection uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare c collections%rowtype; po payouts%rowtype; l collection_lines%rowtype;
begin
  select * into c from collections where id = p_collection for update;
  if not found then raise exception 'unknown collection'; end if;
  perform require_role(c.org_id, 'org_admin');
  if c.status = 'reversed' then raise exception 'already reversed'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'a reason is required'; end if;

  select * into po from payouts where collection_id = c.id for update;
  if found and po.status in ('processing', 'paid') then
    raise exception 'payout is % - it cannot be reversed here; record an adjustment instead', po.status;
  end if;
  if found then update payouts set status = 'cancelled', result_desc = 'collection reversed' where id = po.id; end if;

  for l in select * from collection_lines where collection_id = c.id loop
    if (select status from batches where id = l.batch_id) not in ('open', 'closed') then
      raise exception 'stock from this receipt is already listed or sold';
    end if;
    insert into stock_movements(org_id, site_id, material_id, batch_id, qty_kg, source, source_id, created_by)
    values (c.org_id, c.site_id, l.material_id, l.batch_id, -l.weight_kg, 'reversal', c.id, auth.uid());
  end loop;

  update collections set status = 'reversed', reversed_at = now(), reversed_by = auth.uid(), reversal_reason = p_reason
   where id = c.id;
end $$;

-- ───────────────────────── payouts ─────────────────────────
-- Maker-checker: the person who weighed cannot approve their own payout.
create or replace function approve_payout(p_payout uuid) returns void
language plpgsql security definer set search_path = public as $$
declare po payouts%rowtype;
begin
  select * into po from payouts where id = p_payout for update;
  if not found then raise exception 'unknown payout'; end if;
  perform require_role(po.org_id, 'finance', 'org_admin');
  if po.status <> 'pending_approval' then raise exception 'payout is %', po.status; end if;
  if po.requested_by = auth.uid() then raise exception 'a second person must approve this payout'; end if;
  update payouts set status = 'queued', approved_by = auth.uid(), approved_at = now(), next_attempt_at = now()
   where id = po.id;
end $$;

create or replace function retry_payout(p_payout uuid) returns void
language plpgsql security definer set search_path = public as $$
declare po payouts%rowtype;
begin
  select * into po from payouts where id = p_payout for update;
  if not found then raise exception 'unknown payout'; end if;
  perform require_role(po.org_id, 'finance', 'org_admin');
  if po.status <> 'failed' then raise exception 'only failed payouts can be retried'; end if;
  update payouts set status = 'queued', next_attempt_at = now(), result_code = null, result_desc = null
   where id = po.id;
end $$;

-- Service role only (edge function): claim queued payouts so two workers never send the same one.
create or replace function claim_payouts(p_limit integer default 10) returns setof payouts
language plpgsql security definer set search_path = public as $$
begin
  return query
  update payouts p
     set status = 'processing', attempts = attempts + 1,
         originator_conversation_id = 'MX-' || replace(p.id::text, '-', '') || '-' || (p.attempts + 1)
   where p.id in (select q.id from payouts q
                   join organizations o on o.id = q.org_id and o.payouts_enabled
                  where q.status = 'queued' and coalesce(q.next_attempt_at, now()) <= now()
                  order by q.created_at
                  limit p_limit
                  for update of q skip locked)
  returning p.*;
end $$;

-- Service role only: record the Daraja result callback.
create or replace function record_payout_result(p_originator text, p_conversation text, p_result_code integer,
                                                p_result_desc text, p_receipt text, p_raw jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare po payouts%rowtype;
begin
  select * into po from payouts where originator_conversation_id = p_originator for update;
  if not found then raise exception 'unknown originator conversation id %', p_originator; end if;
  update payout_attempts set result = p_raw where originator_conversation_id = p_originator;
  if po.status = 'paid' then return; end if;   -- duplicate callback
  if p_result_code = 0 then
    update payouts set status = 'paid', mpesa_receipt = p_receipt, conversation_id = p_conversation,
                       result_code = 0, result_desc = p_result_desc, paid_at = now()
     where id = po.id;
    insert into notifications(org_id, recipient, body)
    select po.org_id, c.phone, format('M-Pesa %s received for receipt %s. Ref %s.', fmt_kes(po.amount_cents),
                                      col.receipt_no, p_receipt)
      from collectors c, collections col where c.id = po.collector_id and col.id = po.collection_id;
  else
    update payouts set status = 'failed', conversation_id = p_conversation,
                       result_code = p_result_code, result_desc = p_result_desc
     where id = po.id;
  end if;
end $$;

-- ───────────────────────── inventory & marketplace ─────────────────────────
create or replace function close_batch(p_batch uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b batches%rowtype;
begin
  select * into b from batches where id = p_batch for update;
  if not found then raise exception 'unknown batch'; end if;
  perform require_role(b.org_id, 'org_admin', 'yard_operator');
  if b.status <> 'open' then raise exception 'batch is %', b.status; end if;
  if b.weight_kg <= 0 then raise exception 'batch is empty'; end if;
  update batches set status = 'closed', closed_at = now() where id = b.id;
end $$;

create or replace function list_batch(p_batch uuid, p_ask_cents_per_kg integer) returns void
language plpgsql security definer set search_path = public as $$
declare b batches%rowtype;
begin
  select * into b from batches where id = p_batch for update;
  if not found then raise exception 'unknown batch'; end if;
  perform require_role(b.org_id, 'org_admin');
  if b.status not in ('closed', 'listed') then raise exception 'close the batch before listing it'; end if;
  update batches set status = 'listed', listed_at = coalesce(listed_at, now()), ask_cents_per_kg = p_ask_cents_per_kg
   where id = b.id;
end $$;

create or replace function place_bid(p_batch uuid, p_cents_per_kg integer, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare b batches%rowtype; v_id uuid;
begin
  if not has_role('buyer') then raise exception 'only buyers can bid' using errcode = '42501'; end if;
  select * into b from batches where id = p_batch;
  if not found or b.status <> 'listed' then raise exception 'batch is not open for bids'; end if;
  if b.org_id = auth_org() then raise exception 'cannot bid on your own batch'; end if;
  update bids set status = 'withdrawn' where batch_id = p_batch and buyer_org_id = auth_org() and status = 'open';
  insert into bids(batch_id, seller_org_id, buyer_org_id, cents_per_kg, note, created_by)
  values (p_batch, b.org_id, auth_org(), p_cents_per_kg, p_note, auth.uid())
  returning id into v_id;
  return v_id;
end $$;

-- Seller accepts a bid → sales order (other bids rejected)
create or replace function accept_bid(p_bid uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare bd bids%rowtype; b batches%rowtype; v_customer uuid; v_order uuid; v_buyer organizations%rowtype;
begin
  select * into bd from bids where id = p_bid for update;
  if not found or bd.status <> 'open' then raise exception 'bid is not open'; end if;
  perform require_role(bd.seller_org_id, 'org_admin');
  select * into b from batches where id = bd.batch_id for update;
  if b.status <> 'listed' then raise exception 'batch is %', b.status; end if;
  select * into v_buyer from organizations where id = bd.buyer_org_id;

  insert into customers(org_id, linked_org_id, name, phone, email, kra_pin)
  values (b.org_id, v_buyer.id, v_buyer.name, v_buyer.phone, v_buyer.email, v_buyer.kra_pin)
  on conflict (org_id, linked_org_id) do update set name = excluded.name
  returning id into v_customer;

  insert into sales_orders(org_id, order_no, customer_id, buyer_org_id, bid_id, created_by)
  values (b.org_id, 'SO-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('order_seq')::text, 5, '0'),
          v_customer, v_buyer.id, bd.id, auth.uid())
  returning id into v_order;

  insert into sales_order_lines(order_id, org_id, batch_id, material_id, qty_kg, cents_per_kg, amount_cents)
  values (v_order, b.org_id, b.id, b.material_id, b.weight_kg, bd.cents_per_kg, round(b.weight_kg * bd.cents_per_kg));

  update bids set status = 'accepted' where id = bd.id;
  update bids set status = 'rejected' where batch_id = b.id and status = 'open';
  update batches set status = 'sold' where id = b.id;
  return v_order;
end $$;

-- Direct sale to an off-platform customer (no bid)
create or replace function create_direct_sale(p_batch uuid, p_customer uuid, p_cents_per_kg integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare b batches%rowtype; v_order uuid;
begin
  select * into b from batches where id = p_batch for update;
  if not found then raise exception 'unknown batch'; end if;
  perform require_role(b.org_id, 'org_admin', 'finance');
  if b.status not in ('closed', 'listed') then raise exception 'batch is %', b.status; end if;
  if not exists (select 1 from customers where id = p_customer and org_id = b.org_id) then
    raise exception 'unknown customer';
  end if;
  insert into sales_orders(org_id, order_no, customer_id, created_by)
  values (b.org_id, 'SO-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('order_seq')::text, 5, '0'),
          p_customer, auth.uid())
  returning id into v_order;
  insert into sales_order_lines(order_id, org_id, batch_id, material_id, qty_kg, cents_per_kg, amount_cents)
  values (v_order, b.org_id, b.id, b.material_id, b.weight_kg, p_cents_per_kg, round(b.weight_kg * p_cents_per_kg));
  update bids set status = 'rejected' where batch_id = b.id and status = 'open';
  update batches set status = 'sold' where id = b.id;
  return v_order;
end $$;

-- Dispatch: stock leaves the yard, invoice is raised on the out-weight
create or replace function dispatch_order(p_order uuid, p_out_kg numeric, p_vehicle text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare so sales_orders%rowtype; l sales_order_lines%rowtype; v_inv uuid; v_amount bigint := 0;
begin
  select * into so from sales_orders where id = p_order for update;
  if not found then raise exception 'unknown order'; end if;
  perform require_role(so.org_id, 'org_admin', 'yard_operator');
  if so.status <> 'confirmed' then raise exception 'order is %', so.status; end if;
  if p_out_kg is null or p_out_kg <= 0 then raise exception 'out-weight is required'; end if;

  for l in select * from sales_order_lines where order_id = so.id loop
    if p_out_kg > (select weight_kg from batches where id = l.batch_id) * 1.02 then
      raise exception 'out-weight is more than 2%% above the batch weight';
    end if;
    insert into stock_movements(org_id, site_id, material_id, batch_id, qty_kg, source, source_id, created_by)
    select so.org_id, b.site_id, l.material_id, l.batch_id, -p_out_kg, 'sale', so.id, auth.uid()
      from batches b where b.id = l.batch_id;
    update sales_order_lines set qty_kg = p_out_kg, amount_cents = round(p_out_kg * cents_per_kg) where id = l.id;
    update batches set status = 'dispatched' where id = l.batch_id;
    v_amount := v_amount + round(p_out_kg * l.cents_per_kg);
  end loop;

  update sales_orders set status = 'dispatched', dispatched_kg = p_out_kg, dispatched_at = now(), vehicle_reg = p_vehicle
   where id = so.id;
  insert into invoices(org_id, order_id, invoice_no, amount_cents)
  values (so.org_id, so.id, 'INV-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('invoice_seq')::text, 5, '0'), v_amount)
  returning id into v_inv;
  return v_inv;
end $$;

create or replace function batch_evidence_hash(p_batch uuid) returns text
language sql stable security definer set search_path = public as $$
  select encode(extensions.digest(coalesce(string_agg(l.id::text || ':' || c.receipt_no || ':' || c.collector_id::text || ':'
                                           || l.weight_kg::text, '|' order by l.id), ''), 'sha256'), 'hex')
    from collection_lines l join collections c on c.id = l.collection_id
   where l.batch_id = p_batch and c.status = 'posted'
$$;

-- Buyer (recycler) confirms delivery → batch verified → EPR credit created.
-- Off-platform customers: the seller's org_admin confirms with the recycler's weighbridge ticket.
create or replace function confirm_delivery(p_order uuid, p_delivered_kg numeric) returns void
language plpgsql security definer set search_path = public as $$
declare so sales_orders%rowtype; l sales_order_lines%rowtype; v_kg numeric(12,3); v_epr boolean;
begin
  select * into so from sales_orders where id = p_order for update;
  if not found then raise exception 'unknown order'; end if;
  if not (is_super_admin()
          or (so.buyer_org_id is not null and auth_org() = so.buyer_org_id and has_role('buyer'))
          or (so.buyer_org_id is null and auth_org() = so.org_id and has_role('org_admin'))) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if so.status <> 'dispatched' then raise exception 'order is %', so.status; end if;
  if p_delivered_kg is null or p_delivered_kg <= 0 then raise exception 'delivered weight is required'; end if;

  update sales_orders set status = 'delivered', delivered_kg = p_delivered_kg, delivered_at = now(),
                          delivered_by = auth.uid()
   where id = so.id;

  for l in select * from sales_order_lines where order_id = so.id loop
    v_kg := least(p_delivered_kg, l.qty_kg);
    update batches set status = 'verified', verified_at = now(), verified_kg = v_kg,
                       evidence_hash = batch_evidence_hash(l.batch_id)
     where id = l.batch_id;
    select epr_eligible into v_epr from materials where id = l.material_id;
    if v_epr then
      insert into epr_credits(org_id, batch_id, material_id, kg) values (so.org_id, l.batch_id, l.material_id, v_kg)
      on conflict (batch_id) do nothing;
    end if;
  end loop;
end $$;

create or replace function mark_invoice_paid(p_invoice uuid, p_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare i invoices%rowtype;
begin
  select * into i from invoices where id = p_invoice for update;
  if not found then raise exception 'unknown invoice'; end if;
  perform require_role(i.org_id, 'finance', 'org_admin');
  if i.status <> 'unpaid' then raise exception 'invoice is %', i.status; end if;
  update invoices set status = 'paid', paid_at = now(), payment_ref = p_ref where id = i.id;
end $$;

-- ───────────────────────── EPR ─────────────────────────
-- Issuer sells credits to a producer and issues one certificate covering them.
create or replace function sell_epr_credits(p_credits uuid[], p_producer uuid, p_cents_per_kg integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_cert uuid; v_kg numeric(14,3); v_hash text; v_count integer;
begin
  select org_id into v_org from epr_credits where id = p_credits[1];
  if v_org is null then raise exception 'unknown credits'; end if;
  perform require_role(v_org, 'org_admin');
  if not exists (select 1 from organizations where id = p_producer and kind in ('producer', 'pro')) then
    raise exception 'buyer of credits must be a producer or PRO';
  end if;

  select count(*), sum(kg) into v_count, v_kg from epr_credits
   where id = any(p_credits) and org_id = v_org and status = 'available';
  if v_count <> cardinality(p_credits) then raise exception 'some credits are not available'; end if;

  select encode(extensions.digest(string_agg(c.id::text || ':' || b.evidence_hash || ':' || c.kg::text, '|' order by c.id), 'sha256'), 'hex')
    into v_hash
    from epr_credits c join batches b on b.id = c.batch_id where c.id = any(p_credits);

  insert into epr_certificates(cert_no, issuer_org_id, producer_org_id, total_kg, evidence_hash, issued_by)
  values ('EPR-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('cert_seq')::text, 5, '0'),
          v_org, p_producer, v_kg, v_hash, auth.uid())
  returning id into v_cert;

  update epr_credits set status = 'sold', producer_org_id = p_producer, cents_per_kg = p_cents_per_kg,
                         sold_at = now(), certificate_id = v_cert
   where id = any(p_credits);
  return v_cert;
end $$;

-- Evidence behind a certificate, readable by the producer, the issuer and auditors without exposing
-- collector names or phone numbers.
create or replace function certificate_evidence(p_cert uuid)
returns table (batch_code text, material text, verified_kg numeric, receipts bigint, collectors bigint,
               women_collectors bigint, first_intake timestamptz, last_intake timestamptz, recycler text,
               delivered_at timestamptz, evidence_hash text)
language plpgsql stable security definer set search_path = public as $$
declare c epr_certificates%rowtype;
begin
  select * into c from epr_certificates where id = p_cert;
  if not found then raise exception 'unknown certificate'; end if;
  if not (is_super_admin() or auth_org() in (c.issuer_org_id, c.producer_org_id)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
  select b.code, m.name, b.verified_kg,
         count(distinct col.id), count(distinct col.collector_id),
         count(distinct col.collector_id) filter (where k.gender = 'female'),
         min(col.posted_at), max(col.posted_at),
         (select cu.name from sales_order_lines sl join sales_orders so on so.id = sl.order_id
            join customers cu on cu.id = so.customer_id where sl.batch_id = b.id limit 1),
         b.verified_at, b.evidence_hash
    from epr_credits cr
    join batches b on b.id = cr.batch_id
    join materials m on m.id = b.material_id
    join collection_lines l on l.batch_id = b.id
    join collections col on col.id = l.collection_id and col.status = 'posted'
    join collectors k on k.id = col.collector_id
   where cr.certificate_id = p_cert
   group by b.id, b.code, m.name, b.verified_kg, b.verified_at, b.evidence_hash
   order by b.code;
end $$;

-- ───────────────────────── reporting views ─────────────────────────
create or replace view v_stock with (security_invoker = true) as
select m.org_id, m.site_id, m.material_id, mat.name as material, sum(m.qty_kg) as on_hand_kg
  from stock_movements m join materials mat on mat.id = m.material_id
 group by m.org_id, m.site_id, m.material_id, mat.name;

create or replace view v_daily_intake with (security_invoker = true) as
select c.org_id, c.site_id, date_trunc('day', c.posted_at at time zone 'Africa/Nairobi')::date as day,
       count(distinct c.id) as receipts, count(distinct c.collector_id) as collectors,
       sum(c.total_kg) as kg, sum(c.total_cents) as cents
  from collections c where c.status = 'posted'
 group by 1, 2, 3;

create or replace view v_collector_earnings with (security_invoker = true) as
select c.org_id, c.collector_id, count(*) as receipts, sum(c.total_kg) as kg, sum(c.total_cents) as earned_cents,
       coalesce(sum(p.amount_cents) filter (where p.status = 'paid'), 0) as paid_cents,
       max(c.posted_at) as last_visit
  from collections c left join payouts p on p.collection_id = c.id
 where c.status = 'posted'
 group by c.org_id, c.collector_id;

create or replace view v_impact with (security_invoker = true) as
select c.org_id, date_trunc('month', c.posted_at)::date as month, mat.name as material, col.gender,
       sum(l.weight_kg) as kg, sum(l.amount_cents) as paid_to_collectors_cents,
       count(distinct c.collector_id) as collectors
  from collection_lines l
  join collections c on c.id = l.collection_id and c.status = 'posted'
  join materials mat on mat.id = l.material_id
  join collectors col on col.id = c.collector_id
 group by 1, 2, 3, 4;

-- ───────────────────────── scales ─────────────────────────
-- Org admin reads the secret once to flash it onto the scale bridge; a secret row is made on demand.
create or replace function scale_secret(p_scale uuid, p_rotate boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_secret text;
begin
  select org_id into v_org from scales where id = p_scale;
  if v_org is null then raise exception 'unknown scale'; end if;
  perform require_role(v_org, 'org_admin');
  if p_rotate then delete from scale_secrets where scale_id = p_scale; end if;
  insert into scale_secrets(scale_id) values (p_scale) on conflict (scale_id) do nothing;
  select secret into v_secret from scale_secrets where scale_id = p_scale;
  return v_secret;
end $$;

-- ───────────────────────── new users ─────────────────────────
-- Every auth user gets a profile. Org and role are set by an org admin (invite edge function) or super admin.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, full_name, phone, role)
  values (new.id, new.raw_user_meta_data->>'full_name', new.phone, 'collector')
  on conflict (id) do nothing;
  -- a collector signing in with phone OTP is linked to their collector records
  update collectors set user_id = new.id
   where user_id is null and new.phone is not null and phone = regexp_replace(new.phone, '^\+', '');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Org admins manage staff roles inside their own org (never super_admin)
create or replace function set_member_role(p_user uuid, p_role app_role, p_site uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  -- adding people to an org goes through the invite-member edge function; this only changes roles inside it
  select org_id into v_org from profiles where id = p_user;
  if v_org is null then raise exception 'user is not in an organization; invite them first'; end if;
  perform require_role(v_org, 'org_admin');
  if p_role = 'super_admin' and not is_super_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_user = auth.uid() and p_role <> 'org_admin' and not is_super_admin() then
    raise exception 'you cannot remove your own admin role';
  end if;
  update profiles set role = p_role, site_id = coalesce(p_site, site_id) where id = p_user;
end $$;
