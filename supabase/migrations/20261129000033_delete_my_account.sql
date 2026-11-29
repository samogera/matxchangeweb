-- Self-service account deletion. Business records the user created (receipts, payouts, trips...) are kept,
-- as the law requires, but no longer point to them.
do $$ declare r record; begin
  for r in select c.conrelid::regclass as tbl, a.attname as col
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
    where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and c.confdeltype in ('a','r')
      and c.connamespace = 'public'::regnamespace and a.attnotnull
  loop execute format('alter table %s alter column %I drop not null', r.tbl, r.col); end loop;
end $$;

create or replace function public.delete_my_account(confirm text)
returns void language plpgsql security definer set search_path = public, auth as $$
declare
  uid uuid := auth.uid();
  r record;
begin
  if uid is null then raise exception 'Please sign in again.'; end if;
  if upper(coalesce(confirm, '')) <> 'DELETE' then raise exception 'Type DELETE to confirm.'; end if;
  if exists (select 1 from profiles where id = uid and role = 'super_admin')
     and (select count(*) from profiles where role = 'super_admin') <= 1 then
    raise exception 'You are the only platform admin. Make someone else an admin first.';
  end if;
  for r in
    select c.conrelid::regclass as tbl, a.attname as col
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
    where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and c.confdeltype in ('a', 'r')
      and c.connamespace = 'public'::regnamespace
  loop
    execute format('update %s set %I = null where %I = $1', r.tbl, r.col, r.col) using uid;
  end loop;
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
