-- In-app notices for plan requests: MatXchange admins hear about new requests and payments,
-- the organization hears when its invoice is ready and when the plan is active.
create or replace function public.invoice_plan_request(p_id uuid, p_amount_cents bigint, p_due_on date default null)
returns text language plpgsql security definer set search_path = public as $$
declare n text; r plan_requests%rowtype;
begin
  if not is_super_admin() then raise exception 'only MatXchange admins can send plan invoices'; end if;
  if p_amount_cents < 100 then raise exception 'amount must be at least KES 1'; end if;
  n := 'MXP-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('plan_invoice_seq')::text, 4, '0');
  update plan_requests
     set status = 'invoiced', amount_cents = p_amount_cents, due_on = coalesce(p_due_on, current_date + 7),
         invoice_no = coalesce(invoice_no, n), invoiced_by = auth.uid(), invoiced_at = now()
   where id = p_id and status in ('requested', 'invoiced')
  returning * into r;
  if not found then raise exception 'request not found or already paid'; end if;
  insert into user_notifications(user_id, category, title, body, link)
  select id, 'account', 'Invoice ' || r.invoice_no || ' is ready',
         'Your MatXchange ' || r.plan || ' plan invoice for KES ' || to_char(p_amount_cents / 100.0, 'FM999,999,990.00') || ' is ready to pay by card or mobile money.', '/org/plan'
    from profiles where org_id = r.org_id and role in ('org_admin', 'finance') and active;
  return r.invoice_no;
end $$;

create or replace function public.trg_plan_request_notify() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into user_notifications(user_id, category, title, body, link)
    select p.id, 'admin', 'New plan request', o.name || ' asked for the ' || new.plan || ' plan (' || new.billing || ').', '/admin/plans'
      from profiles p, organizations o where p.role = 'super_admin' and o.id = new.org_id;
  elsif new.status = 'paid' and old.status <> 'paid' then
    insert into user_notifications(user_id, category, title, body, link)
    select id, 'account', 'Plan active', 'Payment received. Your ' || new.plan || ' plan is now active.', '/org/plan'
      from profiles where org_id = new.org_id and role in ('org_admin', 'finance') and active
    union all
    select p.id, 'admin', 'Plan paid', o.name || ' paid invoice ' || new.invoice_no || '.', '/admin/plans'
      from profiles p, organizations o where p.role = 'super_admin' and o.id = new.org_id;
  end if;
  return new;
end $$;
drop trigger if exists plan_requests_notify on public.plan_requests;
create trigger plan_requests_notify after insert or update of status on public.plan_requests for each row execute function trg_plan_request_notify();
