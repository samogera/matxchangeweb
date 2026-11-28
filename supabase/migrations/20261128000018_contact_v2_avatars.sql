-- Avatars: allow reading the public bucket through the API (needed for uploads with upsert and listing).
create policy avatars_read on storage.objects for select to public using (bucket_id = 'avatars');

-- Two-step contact form: topic and phone, plus delivery tracking for the acknowledgement and the team copy.
alter table contact_messages
  add column if not exists topic text check (topic is null or length(topic) <= 80),
  add column if not exists phone text check (phone is null or length(phone) <= 30),
  add column if not exists acked_at timestamptz,
  add column if not exists forwarded_at timestamptz,
  add column if not exists email_error text;

create or replace function send_contact_message(p_topic text, p_role text, p_name text, p_email text, p_phone text default null, p_company text default null, p_message text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if (select count(*) from contact_messages where lower(email) = lower(trim(p_email)) and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'You''ve sent several messages already. Please try again later.' using errcode = 'P0001';
  end if;
  insert into contact_messages (topic, role, name, email, phone, company, message)
  values (nullif(trim(coalesce(p_topic, '')), ''), coalesce(nullif(trim(coalesce(p_role, '')), ''), 'Not said'), trim(p_name), lower(trim(p_email)),
          nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9+ ]', '', 'g'), ''), nullif(trim(coalesce(p_company, '')), ''),
          coalesce(nullif(trim(coalesce(p_message, '')), ''), coalesce(p_topic, 'General enquiry')))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function send_contact_message(text, text, text, text, text, text, text) from public;
grant execute on function send_contact_message(text, text, text, text, text, text, text) to anon, authenticated;
