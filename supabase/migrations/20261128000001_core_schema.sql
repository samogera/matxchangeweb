-- MatXchange Lite: core schema
-- Money: integer cents (KES). Weight: numeric(12,3) kg.
-- Every business row carries org_id; RLS (migration 3) filters on it.

create extension if not exists pgcrypto with schema extensions;

-- ───────────────────────── enums ─────────────────────────
create type app_role as enum (
  'super_admin', 'org_admin', 'yard_operator', 'finance',
  'collector', 'buyer', 'producer', 'auditor'
);
create type org_kind as enum ('yard', 'aggregator', 'recycler', 'producer', 'pro', 'county', 'platform');
create type collection_status as enum ('posted', 'reversed');
create type payout_status as enum ('pending_approval', 'queued', 'processing', 'paid', 'failed', 'cancelled');
create type batch_status as enum ('open', 'closed', 'listed', 'sold', 'dispatched', 'verified');
create type bid_status as enum ('open', 'accepted', 'rejected', 'withdrawn');
create type order_status as enum ('confirmed', 'dispatched', 'delivered', 'cancelled');
create type invoice_status as enum ('unpaid', 'paid', 'void');
create type credit_status as enum ('available', 'sold', 'retired');
create type movement_source as enum ('collection', 'reversal', 'sale', 'adjustment');

-- ───────────────────────── tenancy & people ─────────────────────────
create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind org_kind not null default 'yard',
  plan text not null default 'pilot',
  phone text,
  email text,
  kra_pin text,
  county text,
  -- payouts at or below this go straight to M-Pesa; above need finance approval
  payout_auto_limit_cents bigint not null default 500000 check (payout_auto_limit_cents >= 0),
  payouts_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table sites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  county text,
  ward text,
  lat numeric(9,6),
  lng numeric(9,6),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on sites(org_id);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  org_id uuid references organizations(id) on delete set null,
  site_id uuid references sites(id) on delete set null,
  role app_role not null default 'collector',
  full_name text,
  phone text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on profiles(org_id);

create table collectors (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,   -- set when the collector logs in to /me
  full_name text not null,
  phone text not null,               -- 2547XXXXXXXX
  mpesa_phone text,                  -- defaults to phone
  national_id text,
  gender text check (gender in ('female', 'male', 'other', 'undisclosed')),
  ward text,
  photo_path text,
  id_photo_path text,
  active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (org_id, phone),
  check (phone ~ '^2547[0-9]{8}$|^2541[0-9]{8}$')
);
create index on collectors(org_id);
create index on collectors(user_id);

-- ───────────────────────── catalogue & pricing ─────────────────────────
create table material_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null
);

create table materials (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references material_categories(id),
  code text not null unique,
  name text not null,
  epr_eligible boolean not null default true,
  active boolean not null default true
);

create table price_lists (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  valid_from date not null default current_date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on price_lists(org_id);

create table price_list_items (
  id uuid primary key default gen_random_uuid(),
  price_list_id uuid not null references price_lists(id) on delete cascade,
  org_id uuid not null references organizations(id) on delete cascade,
  material_id uuid not null references materials(id),
  buy_cents_per_kg integer not null check (buy_cents_per_kg >= 0),
  sell_cents_per_kg integer check (sell_cents_per_kg >= 0),
  unique (price_list_id, material_id)
);

-- ───────────────────────── weighing ─────────────────────────
create table scales (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  site_id uuid not null references sites(id) on delete cascade,
  name text not null,
  model text,
  capacity_kg numeric(12,3),
  active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

-- Secrets live apart so no client policy can ever expose them (RLS on, no policies).
create table scale_secrets (
  scale_id uuid primary key references scales(id) on delete cascade,
  secret text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  rotated_at timestamptz not null default now()
);

create table scale_readings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  scale_id uuid not null references scales(id) on delete cascade,
  weight_kg numeric(12,3) not null check (weight_kg > 0),
  read_at timestamptz not null,
  received_at timestamptz not null default now(),
  used boolean not null default false
);
create index on scale_readings(scale_id, received_at desc);

create sequence receipt_seq;

create table collections (
  id uuid primary key,                 -- generated on the device, makes offline sync idempotent
  org_id uuid not null references organizations(id),
  site_id uuid not null references sites(id),
  collector_id uuid not null references collectors(id),
  receipt_no text not null unique,
  status collection_status not null default 'posted',
  total_kg numeric(12,3) not null default 0,
  total_cents bigint not null default 0,
  notes text,
  captured_at timestamptz not null,    -- when weighed (device clock)
  posted_at timestamptz not null default now(),
  posted_by uuid not null references auth.users(id),
  reversed_at timestamptz,
  reversed_by uuid references auth.users(id),
  reversal_reason text
);
create index on collections(org_id, posted_at desc);
create index on collections(collector_id);

create table collection_lines (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references collections(id) on delete restrict,
  org_id uuid not null references organizations(id),
  material_id uuid not null references materials(id),
  weight_kg numeric(12,3) not null check (weight_kg > 0),
  unit_cents_per_kg integer not null check (unit_cents_per_kg >= 0),
  amount_cents bigint not null,
  reading_id uuid unique references scale_readings(id),
  manual boolean generated always as (reading_id is null) stored,
  batch_id uuid,                       -- fk added after batches
  photo_path text
);
create index on collection_lines(collection_id);
create index on collection_lines(org_id, material_id);

-- ───────────────────────── payouts ─────────────────────────
create table payouts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  collection_id uuid not null unique references collections(id),   -- one payout per receipt, never two
  collector_id uuid not null references collectors(id),
  phone text not null,
  amount_cents bigint not null check (amount_cents > 0),
  status payout_status not null,
  requested_by uuid not null references auth.users(id),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  originator_conversation_id text unique,
  conversation_id text,
  mpesa_receipt text,
  result_code integer,
  result_desc text,
  attempts integer not null default 0,
  next_attempt_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (amount_cents % 100 = 0)        -- M-Pesa pays whole shillings
);
create index on payouts(org_id, status);

create table payout_attempts (
  id uuid primary key default gen_random_uuid(),
  payout_id uuid not null references payouts(id) on delete cascade,
  org_id uuid not null references organizations(id),
  originator_conversation_id text not null,
  request jsonb,
  ack jsonb,
  result jsonb,
  created_at timestamptz not null default now()
);
create index on payout_attempts(payout_id);

-- ───────────────────────── inventory ─────────────────────────
create sequence batch_seq;

create table batches (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  site_id uuid not null references sites(id),
  material_id uuid not null references materials(id),
  code text not null unique,
  status batch_status not null default 'open',
  weight_kg numeric(12,3) not null default 0,       -- kept by trigger from stock_movements in
  ask_cents_per_kg integer,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  listed_at timestamptz,
  verified_at timestamptz,
  verified_kg numeric(12,3),
  evidence_hash text,                               -- sha256 of every line; anchor on Stellar later
  created_at timestamptz not null default now()
);
create unique index one_open_batch_per_material on batches(site_id, material_id) where status = 'open';
create index on batches(org_id, status);
create index on batches(status) where status = 'listed';

alter table collection_lines
  add constraint collection_lines_batch_fk foreign key (batch_id) references batches(id);

create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  site_id uuid not null references sites(id),
  material_id uuid not null references materials(id),
  batch_id uuid not null references batches(id),
  qty_kg numeric(12,3) not null check (qty_kg <> 0),   -- + in, - out
  source movement_source not null,
  source_id uuid not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index on stock_movements(batch_id);
create index on stock_movements(org_id, site_id, material_id);

-- ───────────────────────── sales & marketplace ─────────────────────────
create table customers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,  -- the seller who owns this record
  linked_org_id uuid references organizations(id),                      -- set when the customer is on the platform
  name text not null,
  phone text,
  email text,
  kra_pin text,
  created_at timestamptz not null default now(),
  unique (org_id, linked_org_id)
);

create table bids (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references batches(id),
  seller_org_id uuid not null references organizations(id),
  buyer_org_id uuid not null references organizations(id),
  cents_per_kg integer not null check (cents_per_kg > 0),
  note text,
  status bid_status not null default 'open',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create unique index one_open_bid_per_buyer on bids(batch_id, buyer_org_id) where status = 'open';

create sequence order_seq;
create sequence invoice_seq;

create table sales_orders (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),        -- seller
  order_no text not null unique,
  customer_id uuid not null references customers(id),
  buyer_org_id uuid references organizations(id),
  bid_id uuid references bids(id),
  status order_status not null default 'confirmed',
  dispatched_kg numeric(12,3),
  delivered_kg numeric(12,3),
  vehicle_reg text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  dispatched_at timestamptz,
  delivered_at timestamptz,
  delivered_by uuid references auth.users(id)
);

create table sales_order_lines (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references sales_orders(id) on delete cascade,
  org_id uuid not null references organizations(id),
  batch_id uuid not null references batches(id),
  material_id uuid not null references materials(id),
  qty_kg numeric(12,3) not null check (qty_kg > 0),
  cents_per_kg integer not null,
  amount_cents bigint not null
);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  order_id uuid not null unique references sales_orders(id),
  invoice_no text not null unique,
  amount_cents bigint not null,
  status invoice_status not null default 'unpaid',
  due_date date not null default (current_date + 14),
  paid_at timestamptz,
  payment_ref text,
  created_at timestamptz not null default now()
);

-- ───────────────────────── EPR ─────────────────────────
create sequence cert_seq;

create table epr_certificates (
  id uuid primary key default gen_random_uuid(),
  cert_no text not null unique,
  issuer_org_id uuid not null references organizations(id),
  producer_org_id uuid not null references organizations(id),
  total_kg numeric(14,3) not null,
  evidence_hash text not null,
  pdf_path text,
  issued_by uuid references auth.users(id),
  issued_at timestamptz not null default now()
);

create table epr_credits (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),        -- issuer (the yard)
  batch_id uuid not null unique references batches(id),     -- each verified batch credited once
  material_id uuid not null references materials(id),
  kg numeric(12,3) not null check (kg > 0),
  status credit_status not null default 'available',
  producer_org_id uuid references organizations(id),
  cents_per_kg integer,
  sold_at timestamptz,
  certificate_id uuid references epr_certificates(id),
  created_at timestamptz not null default now()
);
create index on epr_credits(status);
create index on epr_credits(producer_org_id);

-- ───────────────────────── platform ─────────────────────────
create table audit_log (
  id bigint generated always as identity primary key,
  org_id uuid,
  table_name text not null,
  row_id uuid,
  action text not null,
  actor uuid,
  old_row jsonb,
  new_row jsonb,
  at timestamptz not null default now()
);
create index on audit_log(org_id, at desc);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references organizations(id),
  channel text not null default 'sms',
  recipient text not null,
  body text not null,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  provider_ref text,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index on notifications(status) where status = 'queued';
