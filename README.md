# MatXchange

**Open-source waste traceability for Kenya's recycling chain.** MatXchange records recyclables from the scale to the recycler: collectors are weighed and paid by mobile money, yards batch and sell verified stock, recyclers see where material came from, producers prove Extended Producer Responsibility (EPR) with evidence, and counties see what is collected and recovered.

- Live service: https://matxchange.co.ke
- Open source and open data: https://matxchange.co.ke/open-source
- Status: https://matxchange.co.ke/status
- Licence: [GNU AGPL-3.0-or-later](LICENSE) (code) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (documentation and open data)
- Owner: **Matxchange Ltd**, Kenya. See [OWNERSHIP.md](OWNERSHIP.md).

## Why it exists

Most of Kenya's recyclables are collected by informal waste pickers who sell by the kilo to scrap yards, with no receipt, no price record and no proof of where material went. That makes it hard for collectors to prove income, for yards to sell to formal recyclers, and for producers to meet EPR duties under the Sustainable Waste Management Act, 2022. MatXchange gives every kilogram a weighed, timestamped, photographed record that travels with it. See [docs/SDG.md](docs/SDG.md) for how this maps to the Sustainable Development Goals.

## What it does

| Who | Where | What they do |
|---|---|---|
| Collector | /me | Logs pickups with photo and location, sees receipts and earnings, gets paid to mobile money. Free. |
| Yard or aggregator | /yard, /org | Weigh-in (signed scale or manual), receipts, collector payouts, stock, batches, trips, selling to recyclers |
| Recycler | /buyer | Marketplace bids, inbound trucks, delivery confirmation, chain of custody to each weigh-in |
| Producer or PRO | /producer | EPR credits and certificates traced to delivered, weighed material |
| County or NEMA | /reports | Waste reports, network map, aggregate statistics |
| Auditor | /audit | Trace any batch to every receipt; append-only activity log |
| Anyone | /open-source, /api/open-data | Open data downloads (CSV, JSON) |

## How it is built

```
src/                  Next.js 15 app (App Router, React 19, server actions)
supabase/migrations/  PostgreSQL schema, functions and row-level security, in order
supabase/functions/   Edge functions (Deno): payments, payouts, scale readings, email, invites
supabase/tests/       SQL tests for the money and logistics flows
bridge/               Example scale bridge that signs readings (port to an ESP32 or tablet)
docs/                 Architecture, self-hosting, data, standards, privacy and safety, SDGs
```

Core stack, all open source: **Next.js** (MIT), **PostgreSQL** (PostgreSQL licence), **Supabase** (Apache-2.0, self-hostable), **Leaflet** (BSD-2) with **OpenStreetMap** data (ODbL). Optional services: Paystack (payments), Resend (email), Vercel (hosting). Each one can be replaced or switched off; see [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md).

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Rules the database enforces

- Prices come from the server price list. The browser never sends an amount.
- A scale reading must be HMAC-signed and under 30 minutes old, and can be used once. Manual weights are flagged.
- A weigh-in is idempotent on a device-generated UUID, so an offline resend never creates a second receipt.
- Each receipt gets one payout. Payouts above the organization's limit need a second person (maker-checker).
- Posted lines can't be edited. Corrections are reversals, allowed only before the money has gone.
- A batch becomes an EPR credit only after delivery is confirmed, and only once. Each credit carries a SHA-256 evidence hash.
- Row-level security: every organization sees only its own records.
- The activity (audit) log is append-only.

## Run it yourself

Quick start against your own Supabase project (cloud or self-hosted):

```bash
git clone https://github.com/samogera/matxchangeweb.git
cd matxchangeweb
cp .env.example .env.local        # set your Supabase URL and anon/publishable key
npm install
npx supabase db push              # or run supabase/migrations/*.sql in order, then supabase/seed.sql
npm run dev                       # http://localhost:3000
```

Then make yourself super admin after signing up once:

```sql
update profiles set role = 'super_admin' where id = (select id from auth.users where email = 'you@example.com');
```

Full guide, including running everything on your own servers with no third-party services: [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md).

## Data out

- **Open data** (no sign-in, CSV or JSON): `/api/open-data/materials`, `/api/open-data/tonnage`, `/api/open-data/epr-certificates`. Add `.csv` or `.json`.
- **Your organization's records** (signed in): `/api/export?dataset=receipts|batches|epr-credits&format=csv|json`, plus the Excel report in Reports.

See [docs/DATA.md](docs/DATA.md).

## Contributing, conduct and security

- [CONTRIBUTING.md](CONTRIBUTING.md): how to propose changes
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md): how we treat each other, and how to report harassment
- [SECURITY.md](SECURITY.md): report vulnerabilities privately
- [docs/PRIVACY_AND_SAFETY.md](docs/PRIVACY_AND_SAFETY.md): what personal data is held and how it is protected
- [docs/STANDARDS.md](docs/STANDARDS.md): standards and best practices followed

## Licence

Copyright © 2026 Matxchange Ltd.

This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See [LICENSE](LICENSE).

If you run a modified version as a network service, the AGPL requires you to offer your users the source of your version. The MatXchange name and logo are trademarks of Matxchange Ltd and aren't covered by the licence.
