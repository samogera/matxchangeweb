-- Collectors keep their own payout methods (M-Pesa, Airtel Money, bank, card). Only the last 4 digits of
-- any account or card are stored. Yards that buy from a collector can see them, to pay the right way.
create table if not exists user_payout_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind pay_method_kind not null,
  provider text,
  issuer text,
  holder_name text,
  last4 text check (last4 is null or last4 ~ '^[0-9]{4}$'),
  phone text,
  expiry text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists user_payout_methods_user on user_payout_methods(user_id);
alter table user_payout_methods enable row level security;
create policy upm_own on user_payout_methods for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy upm_buyers on user_payout_methods for select to authenticated
  using (exists (select 1 from collectors c where c.user_id = user_payout_methods.user_id and is_staff_of(c.org_id)));

-- Where a collector can sell: every active yard and aggregator, its sites and its best buying prices.
create or replace function places_to_sell() returns table (
  org_id uuid, name text, kind text, county text, phone text, site text, ward text, lat numeric, lng numeric, prices jsonb
) language sql stable security definer set search_path = public as $$
  select o.id, o.name, o.kind::text, o.county, o.phone, s.name, s.ward, s.lat, s.lng,
    coalesce((select jsonb_agg(jsonb_build_object('material', x.name, 'cents', x.cents) order by x.cents desc)
      from (select m.name, max(pli.buy_cents_per_kg) cents from price_list_items pli
            join price_lists pl on pl.id = pli.price_list_id and pl.active
            join materials m on m.id = pli.material_id
            where pli.org_id = o.id group by m.name) x), '[]'::jsonb)
  from organizations o
  left join lateral (select * from sites s where s.org_id = o.id and s.active order by s.created_at limit 1) s on true
  where o.kind in ('yard', 'aggregator')
  order by o.name
$$;
revoke execute on function places_to_sell() from public, anon;
grant execute on function places_to_sell() to authenticated;
