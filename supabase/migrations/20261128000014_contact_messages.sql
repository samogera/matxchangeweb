-- Messages from the public contact form on the landing page.
create table if not exists public.contact_messages (
  id bigint generated always as identity primary key,
  name text not null check (length(name) between 1 and 120),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 200),
  company text check (length(company) <= 160),
  role text not null check (length(role) between 1 and 80),
  message text not null check (length(message) between 1 and 4000),
  status text not null default 'new' check (status in ('new','replied','closed')),
  created_at timestamptz not null default now()
);
alter table public.contact_messages enable row level security;
create index if not exists contact_messages_created_idx on public.contact_messages (created_at desc);

-- Only super admins read and update them.
create policy contact_admin_read on public.contact_messages for select to authenticated using (public.is_super_admin());
create policy contact_admin_update on public.contact_messages for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- Anyone can submit through this function; at most 3 messages per email per hour.
create or replace function public.submit_contact(p_name text, p_email text, p_company text, p_role text, p_message text)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if (select count(*) from contact_messages where lower(email) = lower(trim(p_email)) and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'You''ve sent several messages already. Please try again later.' using errcode = 'P0001';
  end if;
  insert into contact_messages (name, email, company, role, message)
  values (trim(p_name), lower(trim(p_email)), nullif(trim(coalesce(p_company,'')), ''), trim(p_role), trim(p_message))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.submit_contact(text,text,text,text,text) from public;
grant execute on function public.submit_contact(text,text,text,text,text) to anon, authenticated;
