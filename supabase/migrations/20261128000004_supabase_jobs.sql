-- Supabase-only setup: Vault secrets, Realtime for live scale readings, and cron jobs that drive the edge functions.
-- Secrets are generated inside Vault, so no token is ever pasted anywhere. Edge functions check tokens
-- through the service-role-only functions below.

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'project_url') then
    perform vault.create_secret('https://mbmpayfkgkfutdpuwmyo.supabase.co', 'project_url');
  end if;
  if not exists (select 1 from vault.secrets where name = 'worker_token') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'worker_token');
  end if;
  if not exists (select 1 from vault.secrets where name = 'daraja_callback_token') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'daraja_callback_token');
  end if;
end $$;

-- Service role only: compare a token with a Vault secret, and read the Daraja callback token for building URLs.
create or replace function check_secret(p_name text, p_value text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p_value <> '' and p_value = (select decrypted_secret from vault.decrypted_secrets where name = p_name), false)
$$;
create or replace function read_secret(p_name text) returns text
language sql stable security definer set search_path = public as $$
  select decrypted_secret from vault.decrypted_secrets where name = p_name and p_name in ('daraja_callback_token')
$$;
revoke execute on function check_secret(text, text) from public, anon, authenticated;
revoke execute on function read_secret(text) from public, anon, authenticated;
grant execute on function check_secret(text, text), read_secret(text) to service_role;

alter publication supabase_realtime add table scale_readings, payouts;

create or replace function call_worker(fn text) returns bigint
language sql security definer set search_path = public as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/' || fn,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-worker-token', (select decrypted_secret from vault.decrypted_secrets where name = 'worker_token')),
    body := '{}'::jsonb)
$$;
revoke execute on function call_worker(text) from public, anon, authenticated;

select cron.schedule('payouts-dispatch', '* * * * *', $$ select public.call_worker('payouts-dispatch') $$);
select cron.schedule('sms-dispatch', '* * * * *', $$ select public.call_worker('sms-dispatch') $$);
select cron.schedule('prune-readings', '17 3 * * *',
  $$ delete from public.scale_readings where not used and received_at < now() - interval '1 day' $$);

-- Payouts stuck in "processing" for over 30 minutes (lost callback or timeout) show up for finance.
create or replace view v_stuck_payouts with (security_invoker = true) as
select * from payouts where status = 'processing' and updated_at < now() - interval '30 minutes';
