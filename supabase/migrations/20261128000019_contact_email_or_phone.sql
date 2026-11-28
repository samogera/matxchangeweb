-- Contact form: people may leave an email, a phone number, or both.
alter table contact_messages alter column email drop not null;
alter table contact_messages add constraint contact_email_or_phone check (email is not null or phone is not null);

create or replace function send_contact_message(p_topic text, p_role text, p_name text, p_email text, p_phone text default null, p_company text default null, p_message text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_email text := nullif(lower(trim(coalesce(p_email, ''))), ''); v_phone text := nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g'), '');
begin
  if v_email is null and v_phone is null then raise exception 'Add an email or a phone number so we can reply.' using errcode = 'P0001'; end if;
  if v_phone is not null and v_phone !~ '^\+[1-9][0-9]{6,14}$' then raise exception 'That phone number doesn''t look right. Check the country code and number.' using errcode = 'P0001'; end if;
  if (select count(*) from contact_messages where (email = v_email or phone = v_phone) and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'You''ve sent several messages already. Please try again later.' using errcode = 'P0001';
  end if;
  insert into contact_messages (topic, role, name, email, phone, company, message)
  values (nullif(trim(coalesce(p_topic, '')), ''), coalesce(nullif(trim(coalesce(p_role, '')), ''), 'Not said'), trim(p_name), v_email, v_phone,
          nullif(trim(coalesce(p_company, '')), ''), coalesce(nullif(trim(coalesce(p_message, '')), ''), coalesce(p_topic, 'General enquiry')))
  returning id into v_id;
  return v_id;
end $$;
