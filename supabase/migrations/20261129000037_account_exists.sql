-- Lets the sign-in page say "no account with that email" instead of a vague error.
create or replace function account_exists(p_email text) returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from auth.users where lower(email) = lower(trim(p_email)) and deleted_at is null);
$$;
revoke all on function account_exists(text) from public;
grant execute on function account_exists(text) to anon, authenticated;
