-- Platform admin console: read-models and controls for super admins only.

-- Super admins manage any profile (role, org, active). Self-demotion is blocked in admin_update_user.
create policy profile_super_update on profiles for update to authenticated
  using (is_super_admin()) with check (is_super_admin());

create or replace function assert_super_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_super_admin() then raise exception 'platform admins only' using errcode = '42501'; end if;
end $$;

-- People: profiles joined with auth emails and last sign-in (auth.users is not exposed to the API)
create or replace function admin_users(p_search text default null, p_org uuid default null)
returns table (id uuid, email text, phone text, full_name text, role app_role, org_id uuid, org_name text,
               active boolean, created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_super_admin();
  return query
  select p.id, u.email::text, coalesce(p.phone, u.phone)::text, p.full_name, p.role, p.org_id, o.name,
         p.active, p.created_at, u.last_sign_in_at
    from profiles p
    join auth.users u on u.id = p.id
    left join organizations o on o.id = p.org_id
   where (p_org is null or p.org_id = p_org)
     and (p_search is null or p_search = ''
          or u.email ilike '%' || p_search || '%' or p.full_name ilike '%' || p_search || '%'
          or coalesce(p.phone, u.phone) ilike '%' || p_search || '%')
   order by p.created_at desc
   limit 500;
end $$;

create or replace function admin_update_user(p_user uuid, p_role app_role, p_org uuid, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform assert_super_admin();
  if p_user = auth.uid() and (p_role <> 'super_admin' or not p_active) then
    raise exception 'you cannot remove your own platform admin access';
  end if;
  update profiles set role = p_role, org_id = p_org, active = p_active where id = p_user;
end $$;

-- Headline numbers for the overview
create or replace function admin_platform_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - interval '30 days'; prev timestamptz := now() - interval '60 days'; r jsonb;
begin
  perform assert_super_admin();
  select jsonb_build_object(
    'orgs', (select count(*) from organizations where kind <> 'platform'),
    'orgs_by_kind', (select coalesce(jsonb_object_agg(kind, n), '{}') from (select kind, count(*) n from organizations group by kind) k),
    'yards_live', (select count(distinct org_id) from collections where posted_at >= since),
    'users', (select count(*) from profiles),
    'collectors', (select count(*) from collectors where active),
    'collectors_new_30d', (select count(*) from collectors where created_at >= since),
    'active_collectors_30d', (select count(distinct collector_id) from collections where status = 'posted' and posted_at >= since),
    'kg_30d', (select coalesce(sum(total_kg), 0) from collections where status = 'posted' and posted_at >= since),
    'kg_prev_30d', (select coalesce(sum(total_kg), 0) from collections where status = 'posted' and posted_at >= prev and posted_at < since),
    'receipts_30d', (select count(*) from collections where status = 'posted' and posted_at >= since),
    'paid_cents_30d', (select coalesce(sum(amount_cents), 0) from payouts where status = 'paid' and paid_at >= since),
    'payouts', (select coalesce(jsonb_object_agg(status, jsonb_build_object('n', n, 'cents', c)), '{}')
                  from (select status, count(*) n, sum(amount_cents) c from payouts group by status) s),
    'sales_cents_30d', (select coalesce(sum(amount_cents), 0) from invoices where created_at >= since and status <> 'void'),
    'unpaid_invoices_cents', (select coalesce(sum(amount_cents), 0) from invoices where status = 'unpaid'),
    'listed_batches', (select count(*) from batches where status = 'listed'),
    'listed_kg', (select coalesce(sum(weight_kg), 0) from batches where status = 'listed'),
    'open_bids', (select count(*) from bids where status = 'open'),
    'credits_available_kg', (select coalesce(sum(kg), 0) from epr_credits where status = 'available'),
    'credits_sold_kg', (select coalesce(sum(kg), 0) from epr_credits where status = 'sold'),
    'certificates', (select count(*) from epr_certificates),
    'women_share_30d', (select case when sum(c.total_cents) > 0
                          then round(100.0 * sum(c.total_cents) filter (where k.gender = 'female') / sum(c.total_cents))
                        end
                          from collections c join collectors k on k.id = c.collector_id
                         where c.status = 'posted' and c.posted_at >= since),
    'sms_queued', (select count(*) from notifications where status = 'queued'),
    'sms_failed', (select count(*) from notifications where status = 'failed')
  ) into r;
  return r;
end $$;

-- Daily platform intake, zero-filled, for the overview chart
create or replace function admin_daily_series(p_days integer default 30)
returns table (day date, kg numeric, cents bigint, receipts bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_super_admin();
  return query
  select d::date, coalesce(sum(c.total_kg), 0)::numeric, coalesce(sum(c.total_cents), 0)::bigint, count(c.id)
    from generate_series((now() at time zone 'Africa/Nairobi')::date - (p_days - 1),
                         (now() at time zone 'Africa/Nairobi')::date, interval '1 day') d
    left join collections c on c.status = 'posted'
                           and (c.posted_at at time zone 'Africa/Nairobi')::date = d::date
   group by d order by d;
end $$;

-- Per-organization league table
create or replace function admin_org_table()
returns table (id uuid, name text, kind org_kind, plan text, county text, payouts_enabled boolean, created_at timestamptz,
               members bigint, collectors bigint, kg_30d numeric, paid_cents_30d bigint, last_intake timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_super_admin();
  return query
  select o.id, o.name, o.kind, o.plan, o.county, o.payouts_enabled, o.created_at,
         (select count(*) from profiles p where p.org_id = o.id),
         (select count(*) from collectors k where k.org_id = o.id),
         (select coalesce(sum(c.total_kg), 0) from collections c where c.org_id = o.id and c.status = 'posted' and c.posted_at >= now() - interval '30 days'),
         (select coalesce(sum(p.amount_cents), 0)::bigint from payouts p where p.org_id = o.id and p.status = 'paid' and p.paid_at >= now() - interval '30 days'),
         (select max(c.posted_at) from collections c where c.org_id = o.id)
    from organizations o
   where o.kind <> 'platform'
   order by 10 desc, o.created_at desc;
end $$;

-- Integrations and background jobs, for the System page
create or replace function admin_system_health() returns jsonb
language plpgsql stable security definer set search_path = public, cron, net as $$
declare r jsonb;
begin
  perform assert_super_admin();
  select jsonb_build_object(
    'jobs', (select coalesce(jsonb_agg(jsonb_build_object(
                'name', j.jobname, 'schedule', j.schedule, 'active', j.active,
                'last_status', d.status, 'last_run', d.end_time, 'last_message', left(d.return_message, 200))
              order by j.jobname), '[]')
               from cron.job j
               left join lateral (select status, end_time, return_message from cron.job_run_details x
                                   where x.jobid = j.jobid order by x.start_time desc limit 1) d on true),
    'calls_last_hour', (select coalesce(jsonb_agg(jsonb_build_object('status', s.status_code, 'n', s.n, 'sample', s.sample)), '[]')
                          from (select status_code, count(*) n, left(max(content::text), 160) sample from net._http_response
                                 where created > now() - interval '1 hour' group by status_code) s),
    'last_call', (select jsonb_build_object('status', status_code, 'at', created, 'body', left(content::text, 200))
                    from net._http_response order by created desc limit 1),
    'payouts_stuck', (select count(*) from payouts where status = 'processing' and updated_at < now() - interval '30 minutes'),
    'payouts_queued', (select count(*) from payouts where status = 'queued'),
    'payouts_failed', (select count(*) from payouts where status = 'failed'),
    'sms_queued', (select count(*) from notifications where status = 'queued'),
    'sms_failed', (select count(*) from notifications where status = 'failed'),
    'scales', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'org', o.name, 'last_seen', s.last_seen_at, 'active', s.active)
                                         order by s.last_seen_at desc nulls last), '[]')
                 from scales s join organizations o on o.id = s.org_id)
  ) into r;
  return r;
end $$;

revoke execute on function assert_super_admin() from public, anon, authenticated;
revoke execute on function admin_users(text, uuid), admin_update_user(uuid, app_role, uuid, boolean),
  admin_platform_stats(), admin_daily_series(integer), admin_org_table(), admin_system_health() from public, anon;
grant execute on function admin_users(text, uuid), admin_update_user(uuid, app_role, uuid, boolean),
  admin_platform_stats(), admin_daily_series(integer), admin_org_table(), admin_system_health() to authenticated;
