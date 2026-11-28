-- Richer profiles, avatars, in-app notifications (with email via Resend) and notification preferences.

-- ───────── profiles
alter table profiles
  add column if not exists avatar_url text check (avatar_url is null or length(avatar_url) <= 500),
  add column if not exists title text check (title is null or length(title) <= 80),
  add column if not exists bio text check (bio is null or length(bio) <= 400),
  add column if not exists notify jsonb not null default
    '{"email": {"payouts": true, "trips": true, "reports": true, "account": true, "marketplace": true}, "digest": false}'::jsonb;

-- People may edit only their own personal fields; role, organization, access and requests go through functions.
revoke update on profiles from authenticated;
grant update (full_name, phone, avatar_url, title, bio, notify) on profiles to authenticated;

-- ───────── avatars bucket: public read, each person writes only inside their own folder
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

create policy avatars_own_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_own_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_own_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ───────── in-app notifications
create table if not exists user_notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('payouts', 'trips', 'reports', 'account', 'marketplace', 'admin')),
  title text not null,
  body text,
  link text,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  email_status text not null default 'pending' check (email_status in ('pending', 'sent', 'skipped', 'failed')),
  emailed_at timestamptz,
  email_error text
);
create index if not exists user_notifications_user_idx on user_notifications (user_id, created_at desc);
create index if not exists user_notifications_email_idx on user_notifications (created_at) where email_status = 'pending';
alter table user_notifications enable row level security;
create policy un_own_read on user_notifications for select to authenticated using (user_id = auth.uid());
grant select on user_notifications to authenticated;

create or replace function mark_notifications_read(p_ids bigint[] default null) returns void
language sql security definer set search_path = public as $$
  update user_notifications set read_at = now()
   where user_id = auth.uid() and read_at is null and (p_ids is null or id = any(p_ids));
$$;
revoke execute on function mark_notifications_read(bigint[]) from public, anon;
grant execute on function mark_notifications_read(bigint[]) to authenticated;

-- core helpers (internal only)
create or replace function notify_user(p_user uuid, p_category text, p_title text, p_body text default null, p_link text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  insert into user_notifications(user_id, category, title, body, link) values (p_user, p_category, p_title, p_body, p_link);
end $$;

create or replace function notify_org(p_org uuid, p_roles app_role[], p_category text, p_title text, p_body text default null, p_link text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_org is null then return; end if;
  insert into user_notifications(user_id, category, title, body, link)
  select id, p_category, p_title, p_body, p_link from profiles where org_id = p_org and active and role = any(p_roles);
end $$;

create or replace function notify_admins(p_title text, p_body text default null, p_link text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into user_notifications(user_id, category, title, body, link)
  select id, 'admin', p_title, p_body, p_link from profiles where role = 'super_admin' and active;
end $$;
revoke execute on function notify_user(uuid, text, text, text, text), notify_org(uuid, app_role[], text, text, text, text), notify_admins(text, text, text) from public, anon, authenticated;

-- ───────── what triggers a notification
create or replace function trg_payout_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_user uuid; v_amt text := 'KES ' || to_char(new.amount_cents / 100, 'FM999,999,999');
begin
  if tg_op = 'INSERT' and new.status = 'pending_approval' then
    perform notify_org(new.org_id, array['finance', 'org_admin']::app_role[], 'payouts', 'A payout needs your approval', v_amt || ' is waiting for a second approver.', '/finance/payouts');
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'paid' then
      select user_id into v_user from collectors where id = new.collector_id;
      perform notify_user(v_user, 'payouts', 'You''ve been paid ' || v_amt, coalesce('M-Pesa receipt ' || new.mpesa_receipt, 'Sent to your M-Pesa.'), '/me');
    elsif new.status = 'failed' then
      perform notify_org(new.org_id, array['finance', 'org_admin']::app_role[], 'payouts', 'A payout failed', v_amt || ': ' || coalesce(new.result_desc, 'M-Pesa did not accept it') || '. Retry it from Payouts.', '/finance/payouts');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists payouts_notify on payouts;
create trigger payouts_notify after insert or update of status on payouts for each row execute function trg_payout_notify();

create or replace function trg_trip_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.destination_org_id is not null then
    if new.status = 'in_transit' then
      perform notify_org(new.destination_org_id, array['buyer', 'org_admin']::app_role[], 'trips', 'Truck on the way: ' || new.code,
        coalesce(to_char(new.load_kg, 'FM999,999') || ' kg', '') || coalesce(' of ' || new.material_summary, '') || ' from ' || new.origin_name || '.', '/buyer');
    elsif new.status = 'arrived' then
      perform notify_org(new.destination_org_id, array['buyer', 'org_admin']::app_role[], 'trips', 'Truck arrived: ' || new.code, 'It''s at your gate. Weigh and confirm the delivery.', '/buyer/orders');
    end if;
  end if;
  if new.status is distinct from old.status and new.status = 'delivered' then
    perform notify_org(new.org_id, array['org_admin', 'yard_operator']::app_role[], 'trips', 'Delivered: ' || new.code, 'Delivered to ' || new.destination_name || '.', '/fleet/trips/' || new.id);
  end if;
  return new;
end $$;
drop trigger if exists trips_notify on trips;
create trigger trips_notify after update of status on trips for each row execute function trg_trip_notify();

create or replace function trg_report_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare r waste_reports%rowtype;
begin
  select * into r from waste_reports where id = new.report_id;
  if new.status is not null and new.status <> 'submitted' and new.by_user is distinct from r.reporter_id then
    perform notify_user(r.reporter_id, 'reports', 'Report ' || r.ref || ': ' || replace(new.status::text, '_', ' '), new.label, '/reports/' || r.id);
  end if;
  return new;
end $$;
drop trigger if exists report_events_notify on report_events;
create trigger report_events_notify after insert on report_events for each row execute function trg_report_notify();

create or replace function trg_bid_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform notify_org(new.seller_org_id, array['org_admin', 'finance']::app_role[], 'marketplace', 'New bid on your batch',
      'KES ' || to_char(new.cents_per_kg / 100.0, 'FM999,990.00') || ' per kg.', '/org/sales');
  elsif new.status is distinct from old.status and new.status in ('accepted', 'rejected') then
    perform notify_org(new.buyer_org_id, array['buyer', 'org_admin']::app_role[], 'marketplace',
      case when new.status = 'accepted' then 'Your bid was accepted' else 'Your bid was not accepted' end, null, '/buyer/orders');
  end if;
  return new;
end $$;
drop trigger if exists bids_notify on bids;
create trigger bids_notify after insert or update of status on bids for each row execute function trg_bid_notify();

create or replace function trg_profile_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare label text := case new.requested_role::text when 'org_admin' then 'yard' when 'buyer' then 'recycler' else replace(coalesce(new.requested_role::text, ''), '_', ' ') end;
begin
  -- new or changed access request → platform admins
  if new.requested_role is not null and new.requested_at is distinct from old.requested_at then
    perform notify_admins('Access request: ' || coalesce(new.full_name, 'someone'),
      'Wants ' || label || ' access' || coalesce(' for ' || new.requested_org, '') || '.', '/admin/users?v=pending');
  end if;
  -- approved
  if old.requested_role is not null and new.requested_role is null and new.role = old.requested_role then
    perform notify_user(new.id, 'account', 'You''re in: your access is approved',
      'Your account is now set up' || coalesce(' for ' || (select name from organizations where id = new.org_id), '') || '. Sign in to open your dashboard.', '/');
  -- declined
  elsif old.requested_role is not null and new.requested_role is null and new.role is not distinct from old.role then
    perform notify_user(new.id, 'account', 'About your access request',
      'We couldn''t approve it yet. Reply to this email and we''ll help you get set up.', '/welcome');
  end if;
  -- finished onboarding → welcome
  if new.onboarded and not old.onboarded then
    perform notify_user(new.id, 'account', 'Welcome to MatXchange',
      case when new.requested_role is null then 'Your account is ready. Sell at any MatXchange yard and get paid on M-Pesa.'
           else 'Thanks for joining. We''re checking your ' || label || ' account and will email you as soon as it''s approved.' end, '/');
  end if;
  return new;
end $$;
drop trigger if exists profiles_notify on profiles;
create trigger profiles_notify after update on profiles for each row execute function trg_profile_notify();

-- welcome for people who chose their role at sign-up
create or replace function trg_profile_insert_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.onboarded then
    perform notify_user(new.id, 'account', 'Welcome to MatXchange',
      case when new.requested_role is null then 'Your account is ready. Sell at any MatXchange yard and get paid on M-Pesa.'
           else 'Thanks for joining. We''re checking your account and will email you as soon as it''s approved.' end, '/');
  end if;
  if new.requested_role is not null then
    perform notify_admins('Access request: ' || coalesce(new.full_name, 'someone'), 'New ' || replace(new.requested_role::text, '_', ' ') || ' request' || coalesce(' for ' || new.requested_org, '') || '.', '/admin/users?v=pending');
  end if;
  return new;
end $$;
drop trigger if exists profiles_insert_notify on profiles;
create trigger profiles_insert_notify after insert on profiles for each row execute function trg_profile_insert_notify();

create or replace function trg_contact_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform notify_admins('Website message from ' || new.name, left(new.message, 180), '/admin/messages');
  return new;
end $$;
drop trigger if exists contact_notify on contact_messages;
create trigger contact_notify after insert on contact_messages for each row execute function trg_contact_notify();

revoke execute on function trg_payout_notify(), trg_trip_notify(), trg_report_notify(), trg_bid_notify(), trg_profile_notify(), trg_profile_insert_notify(), trg_contact_notify() from public, anon, authenticated;

-- live bell
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table user_notifications;
  end if;
end $$;

-- the email worker reads recipients' addresses and preferences through this (service role only)
create or replace function pending_notification_emails(p_limit int default 50)
returns table (id bigint, email text, full_name text, category text, title text, body text, link text, wants boolean)
language sql security definer set search_path = public as $$
  select n.id, u.email::text, p.full_name, n.category, n.title, n.body, n.link,
         u.email is not null and coalesce((p.notify -> 'email' ->> n.category)::boolean, true)
    from user_notifications n
    join auth.users u on u.id = n.user_id
    join profiles p on p.id = n.user_id
   where n.email_status = 'pending' and n.created_at > now() - interval '2 days'
   order by n.created_at limit p_limit;
$$;
revoke execute on function pending_notification_emails(int) from public, anon, authenticated;
grant execute on function pending_notification_emails(int) to service_role;

select cron.schedule('notify-email', '* * * * *', $$ select public.call_worker('notify-email') $$);
select cron.schedule('prune-notifications', '23 3 * * *', $$ delete from public.user_notifications where created_at < now() - interval '180 days' $$);
