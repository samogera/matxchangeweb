# Data: what MatXchange stores, and how to get it out

## Getting data out (non-proprietary formats)

### 1. Open data (public, no account, CC BY 4.0)

| Dataset | URL | Columns |
|---|---|---|
| Material catalogue | `https://matxchange.co.ke/api/open-data/materials.csv` (or `.json`) | code, name, category, epr_eligible, co2e_kg_per_kg |
| Recyclables collected | `https://matxchange.co.ke/api/open-data/tonnage.csv` (or `.json`), optional `?from=YYYY-MM-DD&to=YYYY-MM-DD` | month, county, material_code, material, kg, collections, co2e_avoided_kg |
| EPR certificates | `https://matxchange.co.ke/api/open-data/epr-certificates.csv` (or `.json`) | certificate_no, issued_at, total_kg, evidence_hash |

- CSV is RFC 4180, UTF-8; JSON is `{ "count": n, "data": [ ... ] }`. CORS is open, so the API can be used from any website.
- Open data contains **no personally identifiable information**: no names, phone numbers, ID numbers, locations of people, payments or individual transactions. Tonnage is aggregated by month, county and material, and any cell built from fewer than 3 collections is withheld so a single collector's sale can't be identified. Demonstration accounts are excluded.
- The datasets are produced by read-only PostgreSQL functions in `supabase/migrations/20261208000048_open_data.sql`.

### 2. An organization's own records (signed in)

- `GET /api/export?dataset=receipts&format=csv` (every receipt line: receipt number, dates, site, county, material, kg, price, amount, manual flag)
- `GET /api/export?dataset=batches&format=csv` (code, status, material, site, kg, verified kg, asking price, dates, evidence hash)
- `GET /api/export?dataset=epr-credits&format=csv`
- Use `format=json` for JSON. Row-level security means each user only gets their own organization's rows.
- Reports → **Download Excel** gives a full workbook (Office Open XML, ISO/IEC 29500): summary, every receipt line, materials, collectors, payouts and trips.

### 3. APIs

The PostgREST API (Supabase) exposes every table a signed-in user is allowed to see, as JSON, under row-level security. Self-hosted deployments have full database access and can export with standard PostgreSQL tools (`pg_dump`, `COPY ... TO STDOUT WITH CSV`).

### 4. Personal data

A person can ask for a copy of their own personal data in a portable format under section 38 of Kenya's Data Protection Act, 2019, by emailing hello@matxchange.co.ke. We provide it as CSV or JSON within 30 days.

## Importing data

- Materials and price lists can be loaded with SQL or through the admin screens.
- Organizations moving from spreadsheets can send CSV files for collectors, prices and opening stock; self-hosted deployments can load CSV with `COPY ... FROM STDIN WITH CSV`.

## Main entities

| Entity | Table | Holds personal data? |
|---|---|---|
| Organization (yard, recycler, producer, county) | organizations, sites | Business contact details only |
| User account | profiles (+ Supabase auth.users) | Yes: name, email, phone, role |
| Collector | collectors | Yes: name, phone, optional national ID, gender, ward |
| Driver | drivers | Yes: name, phone, optional national ID |
| Weigh-in / receipt | collections, collection_lines | Linked to a collector |
| Pickup log | pickups | Photos and location of the pickup, linked to a collector |
| Payout | payouts | Phone number and mobile money reference |
| Batch, bid, EPR credit, certificate | batches, bids, epr_credits, epr_certificates | No |
| Waste report | waste_reports | Reporter account, optional photos and location |
| Activity log | audit_log | Who did what, when |

Personal data handling is described in [PRIVACY_AND_SAFETY.md](PRIVACY_AND_SAFETY.md).
