-- Collector pickups carry photos and an automatic location, and a yard attaches them to the receipt at weigh-in,
-- so the audit trail runs from the pickup place to the recycler.
alter table public.pickups add column if not exists photo_paths text[] not null default '{}';
alter table public.pickups add column if not exists accuracy_m numeric;
alter table public.pickups add column if not exists collection_id uuid references public.collections(id) on delete set null;
create index if not exists pickups_collection_idx on public.pickups (collection_id);
create index if not exists pickups_user_status_idx on public.pickups (user_id, status);
alter table public.pickups drop constraint if exists pickups_photos_max;
alter table public.pickups add constraint pickups_photos_max check (coalesce(array_length(photo_paths, 1), 0) <= 4);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pickup-photos', 'pickup-photos', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

drop policy if exists pickup_photos_insert on storage.objects;
create policy pickup_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'pickup-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists pickup_photos_read on storage.objects;
create policy pickup_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'pickup-photos' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select is_super_admin())
    or exists (select 1 from public.pickups p where name = any (p.photo_paths) and p.org_id is not null and is_staff_of(p.org_id))
  ));

-- Open pickups of the collector being weighed: theirs, not yet sold, and either for no yard or for this yard.
create or replace function public.open_pickups_for(p_collector uuid)
returns table (id uuid, material_text text, est_kg numeric, location_name text, lat numeric, lng numeric, photo_paths text[], collected_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.material_text, p.est_kg, p.location_name, p.lat, p.lng, p.photo_paths, coalesce(p.collected_at, p.created_at)
    from collectors c
    join pickups p on p.user_id = c.user_id
   where c.id = p_collector and c.user_id is not null and is_staff_of(c.org_id)
     and p.status = 'logged' and (p.org_id is null or p.org_id = c.org_id)
     and coalesce(p.collected_at, p.created_at) > now() - interval '30 days'
   order by coalesce(p.collected_at, p.created_at) desc
   limit 20
$$;
revoke all on function public.open_pickups_for(uuid) from public, anon;
grant execute on function public.open_pickups_for(uuid) to authenticated;

-- Attach those pickups to the receipt just posted.
create or replace function public.attach_pickups(p_collection uuid, p_ids uuid[])
returns int language plpgsql security definer set search_path = public as $$
declare col collections%rowtype; n int;
begin
  select * into col from collections where id = p_collection;
  if not found or not is_staff_of(col.org_id) then raise exception 'receipt not found'; end if;
  update pickups p set status = 'sold', collection_id = col.id, org_id = col.org_id
    from collectors c
   where c.id = col.collector_id and p.user_id = c.user_id and p.id = any (p_ids)
     and p.status = 'logged' and (p.org_id is null or p.org_id = col.org_id);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.attach_pickups(uuid, uuid[]) from public, anon;
grant execute on function public.attach_pickups(uuid, uuid[]) to authenticated;
