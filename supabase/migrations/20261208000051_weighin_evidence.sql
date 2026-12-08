-- Every weigh-in carries its own evidence: at least one photo of the load on the scale and the device's location.
-- Evidence is written once, right after the receipt is posted, and can't be changed afterwards.

alter table public.collections
  add column if not exists photo_paths text[] not null default '{}',
  add column if not exists lat numeric(9,6),
  add column if not exists lng numeric(9,6),
  add column if not exists accuracy_m numeric;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('weighin-photos', 'weighin-photos', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

-- Files live under <org_id>/<collection_id>/..., written by the organization's staff and readable by them.
drop policy if exists weighin_photos_insert on storage.objects;
create policy weighin_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'weighin-photos' and (storage.foldername(name))[1] = (select auth_org())::text);
drop policy if exists weighin_photos_read on storage.objects;
create policy weighin_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'weighin-photos' and (
    (select is_super_admin())
    or (storage.foldername(name))[1] = (select auth_org())::text
    or exists (select 1 from public.collections c join public.collectors k on k.id = c.collector_id
               where name = any (c.photo_paths) and k.user_id = auth.uid())
  ));

create or replace function public.attach_weighin_evidence(p_collection uuid, p_photo_paths text[], p_lat numeric default null,
                                                           p_lng numeric default null, p_accuracy_m numeric default null)
returns void language plpgsql security definer set search_path = public as $$
declare c collections%rowtype;
begin
  select * into c from collections where id = p_collection for update;
  if not found then raise exception 'unknown receipt'; end if;
  if not is_staff_of(c.org_id) then raise exception 'not your organization''s receipt' using errcode = '42501'; end if;
  if cardinality(c.photo_paths) > 0 or c.lat is not null then raise exception 'evidence is already on this receipt'; end if;
  if c.posted_at < now() - interval '2 days' then raise exception 'evidence must be added within 2 days of the weigh-in'; end if;
  if exists (select 1 from unnest(coalesce(p_photo_paths, '{}')) p where p not like c.org_id::text || '/' || c.id::text || '/%') then
    raise exception 'photo path does not belong to this receipt';
  end if;
  update collections set photo_paths = coalesce(p_photo_paths, '{}'), lat = p_lat, lng = p_lng, accuracy_m = p_accuracy_m
   where id = c.id;
end $$;
revoke all on function public.attach_weighin_evidence(uuid, text[], numeric, numeric, numeric) from public, anon;
grant execute on function public.attach_weighin_evidence(uuid, text[], numeric, numeric, numeric) to authenticated;
