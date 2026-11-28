-- MatXchange Lite: row-level security.
-- Reads are policy-based. Writes to money, stock, bids and credits happen only through the
-- security-definer functions in migration 2, so those tables get no insert/update policies.

do $$
declare t text;
begin
  foreach t in array array[
    'organizations', 'sites', 'profiles', 'collectors', 'material_categories', 'materials', 'price_lists',
    'price_list_items', 'scales', 'scale_secrets', 'scale_readings', 'collections', 'collection_lines',
    'payouts', 'payout_attempts', 'batches', 'stock_movements', 'customers', 'bids', 'sales_orders',
    'sales_order_lines', 'invoices', 'epr_certificates', 'epr_credits', 'audit_log', 'notifications']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Functions: signed-in users only; worker functions: service role only.
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
revoke execute on function claim_payouts(integer) from authenticated;
revoke execute on function record_payout_result(text, text, integer, text, text, jsonb) from authenticated;

-- ───────── organizations & sites (names are public to signed-in users: the marketplace shows them)
create policy org_read on organizations for select to authenticated using (true);
create policy org_admin_update on organizations for update to authenticated
  using (id = auth_org() and has_role('org_admin')) with check (id = auth_org());
create policy org_super_all on organizations for all to authenticated using (is_super_admin()) with check (is_super_admin());

create policy site_read on sites for select to authenticated using (true);
create policy site_admin_write on sites for all to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role('org_admin')))
  with check (is_super_admin() or (org_id = auth_org() and has_role('org_admin')));

-- ───────── profiles
create policy profile_self on profiles for select to authenticated using (id = auth.uid());
create policy profile_org on profiles for select to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role('org_admin', 'finance', 'auditor')));
create policy profile_self_update on profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = auth_role() and org_id is not distinct from auth_org());

-- ───────── collectors
create policy collector_staff_read on collectors for select to authenticated
  using (is_super_admin() or is_staff_of(org_id));
create policy collector_self_read on collectors for select to authenticated using (user_id = auth.uid());
create policy collector_staff_insert on collectors for insert to authenticated
  with check (org_id = auth_org() and has_role('org_admin', 'yard_operator'));
create policy collector_staff_update on collectors for update to authenticated
  using (org_id = auth_org() and has_role('org_admin', 'yard_operator'))
  with check (org_id = auth_org());

-- ───────── catalogue & prices
create policy cat_read on material_categories for select to authenticated using (true);
create policy cat_super on material_categories for all to authenticated using (is_super_admin()) with check (is_super_admin());
create policy mat_read on materials for select to authenticated using (true);
create policy mat_super on materials for all to authenticated using (is_super_admin()) with check (is_super_admin());

create policy pl_read on price_lists for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy pl_write on price_lists for all to authenticated
  using (org_id = auth_org() and has_role('org_admin')) with check (org_id = auth_org() and has_role('org_admin'));
create policy pli_read on price_list_items for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy pli_write on price_list_items for all to authenticated
  using (org_id = auth_org() and has_role('org_admin'))
  with check (org_id = auth_org() and has_role('org_admin')
              and exists (select 1 from price_lists l where l.id = price_list_id and l.org_id = auth_org()));

-- ───────── scales (scale_secrets: RLS on, no policies → service role only)
create policy scale_read on scales for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy scale_write on scales for all to authenticated
  using (org_id = auth_org() and has_role('org_admin')) with check (org_id = auth_org() and has_role('org_admin'));
create policy reading_read on scale_readings for select to authenticated using (is_staff_of(org_id));

-- ───────── collections & lines
create policy coll_staff on collections for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy coll_self on collections for select to authenticated
  using (collector_id in (select id from collectors where user_id = auth.uid()));
create policy line_staff on collection_lines for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy line_self on collection_lines for select to authenticated
  using (collection_id in (select c.id from collections c join collectors k on k.id = c.collector_id
                            where k.user_id = auth.uid()));

-- ───────── payouts
create policy payout_staff on payouts for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy payout_self on payouts for select to authenticated
  using (collector_id in (select id from collectors where user_id = auth.uid()));
create policy attempt_finance on payout_attempts for select to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role('org_admin', 'finance', 'auditor')));

-- ───────── inventory
create policy batch_staff on batches for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy batch_market on batches for select to authenticated using (status = 'listed' and has_role('buyer'));
create policy batch_buyer on batches for select to authenticated
  using (has_role('buyer') and id in (select l.batch_id from sales_order_lines l join sales_orders o on o.id = l.order_id
                                       where o.buyer_org_id = auth_org()));
create policy batch_producer on batches for select to authenticated
  using (has_role('producer') and id in (select batch_id from epr_credits
                                          where status = 'available' or producer_org_id = auth_org()));
create policy move_staff on stock_movements for select to authenticated using (is_super_admin() or is_staff_of(org_id));

-- ───────── sales & marketplace
create policy cust_read on customers for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy cust_write on customers for all to authenticated
  using (org_id = auth_org() and has_role('org_admin', 'finance'))
  with check (org_id = auth_org() and has_role('org_admin', 'finance'));

create policy bid_seller on bids for select to authenticated using (is_super_admin() or is_staff_of(seller_org_id));
create policy bid_buyer on bids for select to authenticated using (buyer_org_id = auth_org() and has_role('buyer'));
create policy bid_withdraw on bids for update to authenticated
  using (buyer_org_id = auth_org() and has_role('buyer') and status = 'open')
  with check (status = 'withdrawn');

create policy so_seller on sales_orders for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy so_buyer on sales_orders for select to authenticated using (buyer_org_id = auth_org() and has_role('buyer'));
create policy sol_seller on sales_order_lines for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy sol_buyer on sales_order_lines for select to authenticated
  using (has_role('buyer') and order_id in (select id from sales_orders where buyer_org_id = auth_org()));
create policy inv_seller on invoices for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy inv_buyer on invoices for select to authenticated
  using (has_role('buyer') and order_id in (select id from sales_orders where buyer_org_id = auth_org()));

-- ───────── EPR
create policy credit_issuer on epr_credits for select to authenticated using (is_super_admin() or is_staff_of(org_id));
create policy credit_producer on epr_credits for select to authenticated
  using (has_role('producer') and (status = 'available' or producer_org_id = auth_org()));
create policy cert_read on epr_certificates for select to authenticated
  using (is_super_admin() or is_staff_of(issuer_org_id) or (producer_org_id = auth_org() and has_role('producer')));

-- ───────── platform
create policy audit_read on audit_log for select to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role('org_admin', 'auditor')));
create policy notif_read on notifications for select to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role('org_admin')));
