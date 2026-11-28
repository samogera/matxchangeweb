-- People choose a role when they sign up (or right after Google / SSO sign-in).
-- Collectors start straight away; every other role is a request a platform admin approves.
alter table profiles
  add column requested_role app_role,
  add column requested_org text,
  add column requested_at timestamptz,
  add column onboarded boolean not null default false;

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_role app_role;
begin
  v_role := case new.raw_user_meta_data->>'signup_as'
              when 'yard' then 'org_admin' when 'recycler' then 'buyer' when 'producer' then 'producer'
              when 'regulator' then 'regulator' when 'driver' then 'driver' else null end;
  insert into profiles(id, full_name, phone, role, requested_role, requested_org, requested_at, onboarded)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), new.phone, 'collector',
          v_role, nullif(new.raw_user_meta_data->>'organization', ''), case when v_role is not null then now() end,
          new.raw_user_meta_data ? 'signup_as')
  on conflict (id) do nothing;
  update collectors set user_id = new.id
   where user_id is null and new.phone is not null and phone = regexp_replace(new.phone, '^\+', '');
  return new;
end $$;
revoke execute on function handle_new_user() from public, anon, authenticated;

-- Used by the onboarding screen (e.g. after Google sign-in, which carries no role)
create or replace function request_access(p_role text, p_org text default null, p_name text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_role app_role;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  v_role := case p_role when 'yard' then 'org_admin' when 'recycler' then 'buyer' when 'producer' then 'producer'
                        when 'regulator' then 'regulator' when 'driver' then 'driver' else null end;
  update profiles set requested_role = v_role, requested_org = nullif(trim(p_org), ''),
                      requested_at = case when v_role is not null then now() end, onboarded = true,
                      full_name = coalesce(nullif(trim(p_name), ''), full_name)
   where id = auth.uid() and org_id is null;   -- people already in an organization keep their access
end $$;
revoke execute on function request_access(text, text, text) from public, anon;
grant execute on function request_access(text, text, text) to authenticated;

-- Platform admin approves: create (or pick) the organization and grant the role in one step
create or replace function approve_access(p_user uuid, p_org uuid default null, p_new_org_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare p profiles%rowtype; v_org uuid := p_org; v_kind org_kind;
begin
  perform assert_super_admin();
  select * into p from profiles where id = p_user for update;
  if not found or p.requested_role is null then raise exception 'no pending request for this user'; end if;
  if v_org is null and p.requested_role <> 'regulator' then
    v_kind := case p.requested_role when 'buyer' then 'recycler' when 'producer' then 'producer' else 'yard' end;
    insert into organizations(name, kind) values (coalesce(nullif(trim(p_new_org_name), ''), p.requested_org, p.full_name || '''s organization'), v_kind)
    returning id into v_org;
  end if;
  update profiles set role = p.requested_role, org_id = v_org, requested_role = null, requested_at = null where id = p.id;
  return v_org;
end $$;

create or replace function decline_access(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform assert_super_admin();
  update profiles set requested_role = null, requested_org = null, requested_at = null where id = p_user;
end $$;
revoke execute on function approve_access(uuid, uuid, text), decline_access(uuid) from public, anon;
grant execute on function approve_access(uuid, uuid, text), decline_access(uuid) to authenticated;

-- admin_people: admin_users plus pending requests and how people signed in
create or replace function admin_people(p_search text default null, p_org uuid default null)
returns table (id uuid, email text, phone text, full_name text, role app_role, org_id uuid, org_name text,
               active boolean, created_at timestamptz, last_sign_in_at timestamptz,
               requested_role app_role, requested_org text, requested_at timestamptz, provider text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_super_admin();
  return query
  select p.id, u.email::text, coalesce(p.phone, u.phone)::text, p.full_name, p.role, p.org_id, o.name,
         p.active, p.created_at, u.last_sign_in_at, p.requested_role, p.requested_org, p.requested_at,
         coalesce(u.raw_app_meta_data->>'provider', 'email')
    from profiles p
    join auth.users u on u.id = p.id
    left join organizations o on o.id = p.org_id
   where (p_org is null or p.org_id = p_org)
     and (p_search is null or p_search = ''
          or u.email ilike '%' || p_search || '%' or p.full_name ilike '%' || p_search || '%'
          or coalesce(p.phone, u.phone) ilike '%' || p_search || '%')
   order by p.requested_at desc nulls last, p.created_at desc
   limit 500;
end $$;
revoke execute on function admin_people(text, uuid) from public, anon;
grant execute on function admin_people(text, uuid) to authenticated;

-- accounts created before onboarding existed count as onboarded
update profiles set onboarded = true where created_at < now();
