-- Marketplace: lot photos, one listing feed for buyers and sellers, and the public journey of a lot.
alter table batches add column if not exists photos text[] not null default '{}';
alter table batches add column if not exists description text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lot-photos', 'lot-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists lotph_write on storage.objects;
create policy lotph_write on storage.objects for insert to authenticated
  with check (bucket_id = 'lot-photos' and (storage.foldername(name))[1]::uuid = auth_org()
    and has_role(variadic array['org_admin', 'yard_operator']::app_role[]));
drop policy if exists lotph_delete on storage.objects;
create policy lotph_delete on storage.objects for delete to authenticated
  using (bucket_id = 'lot-photos' and (storage.foldername(name))[1]::uuid = auth_org()
    and has_role(variadic array['org_admin', 'yard_operator']::app_role[]));

-- Add or remove a lot's photo (at most 4) and set its description.
create or replace function set_lot_photos(p_batch uuid, p_photos text[], p_description text default null)
returns void language plpgsql security definer set search_path = public as $$
declare b batches;
begin
  select * into b from batches where id = p_batch;
  if b.id is null or not (is_super_admin() or (is_staff_of(b.org_id) and has_role(variadic array['org_admin', 'yard_operator']::app_role[]))) then
    raise exception 'You can only change your own lots.';
  end if;
  if coalesce(array_length(p_photos, 1), 0) > 4 then raise exception 'A lot can have up to 4 photos.'; end if;
  if exists (select 1 from unnest(p_photos) x where x not like b.org_id::text || '/%') then raise exception 'Unknown photo.'; end if;
  update batches set photos = coalesce(p_photos, '{}'), description = coalesce(nullif(trim(p_description), ''), description) where id = p_batch;
end $$;
grant execute on function set_lot_photos(uuid, text[], text) to authenticated;

-- Everything on the marketplace, the same for buyers and for sellers looking at it as a buyer would.
create or replace function market_lots()
returns table (id uuid, code text, weight_kg numeric, ask_cents_per_kg bigint, listed_at timestamptz, photos text[], description text,
  material_id uuid, material text, material_code text, category text, co2e_kg_per_kg numeric,
  seller_org_id uuid, seller text, seller_kind text, ward text, county text, verified boolean, receipts bigint, collectors bigint)
language sql stable security definer set search_path = public as $$
  select b.id, b.code, b.weight_kg, b.ask_cents_per_kg::bigint, b.listed_at, b.photos, b.description,
         m.id, m.name, m.code, coalesce(c.name, 'Other'), m.co2e_kg_per_kg,
         o.id, o.name, o.kind::text, s.ward, s.county, true,
         (select count(distinct l.collection_id) from collection_lines l where l.batch_id = b.id),
         (select count(distinct col.collector_id) from collection_lines l join collections col on col.id = l.collection_id where l.batch_id = b.id)
    from batches b
    join materials m on m.id = b.material_id
    left join material_categories c on c.id = m.category_id
    join organizations o on o.id = b.org_id
    left join sites s on s.id = b.site_id
   where b.status = 'listed' and auth.uid() is not null
   order by b.listed_at desc nulls last
   limit 500;
$$;
grant execute on function market_lots() to authenticated;

-- The journey of one lot, safe to show any signed-in user while it's listed (no collector names or phones).
create or replace function lot_journey(p_batch uuid)
returns json language plpgsql stable security definer set search_path = public as $$
declare b batches; ok boolean; res json;
begin
  select * into b from batches where id = p_batch;
  if b.id is null then return null; end if;
  ok := b.status = 'listed' or is_super_admin() or is_staff_of(b.org_id) or is_regulator()
        or exists (select 1 from sales_order_lines l join sales_orders so on so.id = l.order_id where l.batch_id = b.id and so.buyer_org_id = auth_org());
  if not ok or auth.uid() is null then return null; end if;
  select json_build_object(
    'receipts', count(distinct l.collection_id),
    'collectors', count(distinct col.collector_id),
    'kg', coalesce(sum(l.weight_kg), 0),
    'paid_cents', coalesce(sum(l.amount_cents), 0),
    'first', min(col.captured_at), 'last', max(col.captured_at),
    'days', (select json_agg(d order by d.day) from (
        select date_trunc('day', c2.captured_at)::date as day, round(sum(l2.weight_kg), 1) as kg, count(distinct l2.collection_id) as receipts
          from collection_lines l2 join collections c2 on c2.id = l2.collection_id where l2.batch_id = b.id group by 1) d),
    'opened_at', b.opened_at, 'closed_at', b.closed_at, 'listed_at', b.listed_at, 'verified_at', b.verified_at,
    'evidence_hash', b.evidence_hash)
  into res
  from collection_lines l join collections col on col.id = l.collection_id
  where l.batch_id = b.id and col.status <> 'reversed';
  return res;
end $$;
grant execute on function lot_journey(uuid) to authenticated;
