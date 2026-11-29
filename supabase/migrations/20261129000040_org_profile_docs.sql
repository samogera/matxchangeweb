-- Organization logo and business details, company documents, and invoice styles.
alter table organizations add column if not exists logo_path text;
alter table organizations add column if not exists contact_name text;
alter table organizations add column if not exists address text;
alter table organizations add column if not exists website text;
alter table organizations add column if not exists brs_no text;
alter table organizations add column if not exists county_permit_no text;
alter table organizations add column if not exists nema_licence_no text;
alter table organizations add column if not exists nema_licence_expiry date;

alter table client_invoices add column if not exists style text not null default 'minimal' check (style in ('minimal', 'classic'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('org-logos', 'org-logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
insert into storage.buckets (id, name, public, file_size_limit)
values ('org-docs', 'org-docs', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

drop policy if exists orglogo_write on storage.objects;
create policy orglogo_write on storage.objects for insert to authenticated
  with check (bucket_id = 'org-logos' and (storage.foldername(name))[1]::uuid = auth_org() and has_role(variadic array['org_admin']::app_role[]));
drop policy if exists orglogo_delete on storage.objects;
create policy orglogo_delete on storage.objects for delete to authenticated
  using (bucket_id = 'org-logos' and (storage.foldername(name))[1]::uuid = auth_org() and has_role(variadic array['org_admin']::app_role[]));
drop policy if exists orgdocs_read on storage.objects;
create policy orgdocs_read on storage.objects for select to authenticated
  using (bucket_id = 'org-docs' and (is_super_admin() or (storage.foldername(name))[1]::uuid = auth_org()));
drop policy if exists orgdocs_write on storage.objects;
create policy orgdocs_write on storage.objects for insert to authenticated
  with check (bucket_id = 'org-docs' and (storage.foldername(name))[1]::uuid = auth_org() and has_role(variadic array['org_admin', 'finance']::app_role[]));
drop policy if exists orgdocs_delete on storage.objects;
create policy orgdocs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'org-docs' and (storage.foldername(name))[1]::uuid = auth_org() and has_role(variadic array['org_admin']::app_role[]));

create table if not exists org_documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  kind text not null default 'other' check (kind in ('incorporation', 'kra', 'business_permit', 'nema_licence', 'tax_compliance', 'insurance', 'contract', 'other')),
  title text,
  number text,
  issued_on date,
  expires_on date,
  file_path text,
  added_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists org_documents_org on org_documents(org_id, created_at desc);
alter table org_documents enable row level security;
create policy orgdoc_read on org_documents for select to authenticated using (is_super_admin() or org_id = auth_org());
create policy orgdoc_write on org_documents for all to authenticated
  using (is_super_admin() or (org_id = auth_org() and has_role(variadic array['org_admin', 'finance']::app_role[])))
  with check (is_super_admin() or (org_id = auth_org() and has_role(variadic array['org_admin', 'finance']::app_role[])));

-- Trigger functions are never called directly; signed-in-only functions are not open to anon.
revoke execute on function client_invoice_paid(), client_invoice_prepare(), driver_report_notify() from public, anon, authenticated;
revoke execute on function driver_log_fuel(numeric, bigint, numeric, text, numeric), handle_driver_report(uuid, text, text), is_fleet_of(uuid),
  lot_journey(uuid), market_lots(), set_lot_photos(uuid, text[], text), delete_my_account(text) from public, anon;
grant execute on function driver_log_fuel(numeric, bigint, numeric, text, numeric), handle_driver_report(uuid, text, text), is_fleet_of(uuid),
  lot_journey(uuid), market_lots(), set_lot_photos(uuid, text[], text), delete_my_account(text) to authenticated;
