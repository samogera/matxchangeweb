<div align="center">

<a href="https://matxchange.co.ke"><img src="public/brand/mx-logo.png" alt="MatXchange" height="72"></a>

# MatXchange

**Open-source waste traceability for Kenya's recycling chain.**
Every kilogram weighed, priced, paid for and traced, from the informal collector to the recycler.

[![CI](https://github.com/samogera/matxchangeweb/actions/workflows/ci.yml/badge.svg)](https://github.com/samogera/matxchangeweb/actions/workflows/ci.yml)
[![CodeQL](https://github.com/samogera/matxchangeweb/actions/workflows/codeql.yml/badge.svg)](https://github.com/samogera/matxchangeweb/actions/workflows/codeql.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0--or--later-1C1A17)](LICENSE)
[![Open data: CC BY 4.0](https://img.shields.io/badge/open%20data-CC%20BY%204.0-2E9F5E)](docs/DATA.md)
[![Stage](https://img.shields.io/badge/stage-pilot%2C%20not%20live%20yet-F0A940)](https://matxchange.co.ke/impact)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-8A5A2E)](CONTRIBUTING.md)

[Website](https://matxchange.co.ke) · [Impact](https://matxchange.co.ke/impact) · [Open data](https://matxchange.co.ke/open-source#data) · [Docs](docs/README.md) · [Roadmap](ROADMAP.md) · [Report a bug](https://github.com/samogera/matxchangeweb/issues/new/choose)

</div>

---

## Contents

- [Why MatXchange](#why-matxchange)
- [What it does](#what-it-does)
- [How it works](#how-it-works)
- [How it was built](#how-it-was-built)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [Data and APIs](#data-and-apis)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [Security](#security)
- [Licence and ownership](#licence-and-ownership)

## Why MatXchange

Most of Kenya's recyclables are collected by informal waste pickers who sell by the kilo to scrap yards, with no receipt, no posted price and no proof of where material goes. Collectors can't prove their income, yards struggle to sell to formal recyclers, and producers can't show real evidence for their Extended Producer Responsibility (EPR) duties under the Sustainable Waste Management Act, 2022.

MatXchange gives every kilogram a weighed, timestamped, photographed record that travels with it, and pays the collector straight to their phone. It serves [SDG 8, 12 and 13](docs/SDG.md).

## What it does

| Who | What they get |
| --- | --- |
| **Collectors** | Free account. Log pickups with photo and location, weighed receipts at posted prices, payment to mobile money, a monthly earnings record |
| **Yards and aggregators** | Weigh-in from a signed scale or by hand, receipts with photo and location, collector payouts with maker-checker approval, stock, batches, trips, selling to recyclers |
| **Recyclers** | Marketplace bids, inbound trucks on a live map, delivery confirmation, chain of custody back to every weigh-in |
| **Producers and PROs** | EPR credits and certificates backed by delivered, verified tonnage, and a yearly EPR compliance report |
| **Counties** | Waste reports routed to the right county, agency or waste company ([apply to receive reports](https://matxchange.co.ke/report-partners)), a network map and aggregate statistics |
| **Auditors** | Trace any batch to every receipt; append-only activity log |
| **Anyone** | Free open data in CSV and JSON |

## How it works

```mermaid
flowchart TD
  C["Collector"] -->|"sells material by the kilo"| Y["Yard or aggregator"]
  Y -->|"weighs it: signed scale, photo, location"| R[("Receipt")]
  Y -->|"pays to mobile money"| C
  R --> B["Batch of sorted stock"]
  B -->|"sold on the marketplace and delivered"| RC["Recycler"]
  RC -->|"confirms delivery"| E["EPR credit with tamper-evident evidence"]
  E --> P["Producer or PRO"]
  R -.-> O[("Open data and impact")]
  B -.-> O
  E -.-> O
```

MatXchange doesn't use blockchain. Records are tamper-evident through the database itself. Business rules live in the database, not just the UI:

- Prices come from the server price list; the browser never sends an amount.
- Scale readings are HMAC-signed, under 30 minutes old and single-use; manual weights are flagged.
- Weigh-ins are idempotent on a device UUID, so an offline resend never creates a second receipt.
- One payout per receipt; payouts above an organization's limit need a second person.
- Posted lines are never edited, only reversed, and only before money has moved.
- A batch becomes an EPR credit once, only after delivery is confirmed, with a SHA-256 fingerprint of its evidence so any change shows.
- Row-level security on every table; the activity log is append-only.

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## How it was built

Samuel Ogera designed MatXchange: who it serves, how a sale is recorded and paid, and the business rules above. He built it by directing Claude, an AI coding assistant, which wrote most of the code. That is why most commits are signed by Claude.

The first version ran on the Stellar blockchain. Collectors found it too complex and weren't using it, so this version was rebuilt collectors-first as a plain web app that records every sale, paid by mobile money or cash.

### Where to start reading

| File | What it shows |
|---|---|
| [`src/lib/format.ts`](src/lib/format.ts) | Kenyan phone numbers, shillings to cents, receipt formatting |
| [`src/lib/tabular.ts`](src/lib/tabular.ts) | The CSV writer behind open data downloads |
| [`src/lib/cards.ts`](src/lib/cards.ts) | Card network detection and the Luhn check on the payment form |
| [`src/lib/fleet.ts`](src/lib/fleet.ts) | Truck fuel use and document expiry |
| [`supabase/migrations/`](supabase/migrations) | The database rules: prices, single payouts, append-only records |
| [`tests/`](tests) | Unit tests for the helpers above, plus SQL tests in [`supabase/tests/`](supabase/tests) |

## Tech stack

| Layer | Technology |
|---|---|
| Web app | [Next.js 15](https://nextjs.org) (App Router, React 19, server actions), TypeScript, plain CSS |
| Data | [PostgreSQL](https://www.postgresql.org) via [Supabase](https://supabase.com): row-level security, Auth, Storage, Realtime, Edge Functions (Deno), Cron |
| Maps | [Leaflet](https://leafletjs.com) with [OpenStreetMap](https://www.openstreetmap.org) |
| Optional services | Paystack (payments and payouts), Resend (email), Vercel (hosting) — all replaceable, see [self-hosting](docs/SELF_HOSTING.md) |

## Getting started

**Requirements:** Node.js 20 or newer, and a Supabase project (cloud or [self-hosted](https://supabase.com/docs/guides/self-hosting)).

```bash
git clone https://github.com/samogera/matxchangeweb.git
cd matxchangeweb
cp .env.example .env.local      # add your Supabase URL and anon/publishable key
npm install
npx supabase db push            # applies supabase/migrations in order (or run them by hand)
psql "$DATABASE_URL" -f supabase/seed.sql   # material catalogue
npm run dev                     # http://localhost:3000
```

Sign up once, then make yourself super admin:

```sql
update profiles set role = 'super_admin'
 where id = (select id from auth.users where email = 'you@example.com');
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the app with hot reload |
| `npm run typecheck` | Type-check the whole project |
| `npm test` | Run the unit tests in `tests/` (Node.js 22 or newer, no extra packages) |
| `npm run build` | Production build |
| `npm start` | Serve the production build |

Running it for a county, cooperative or NGO on your own servers: [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md).

## Project structure

```
matxchangeweb/
├── src/
│   ├── app/                  # Routes: one folder per portal (yard, org, me, buyer, producer, admin, reports…)
│   │   ├── (marketing)/      # Public home page
│   │   ├── (roles)/          # Public role pages and pricing
│   │   ├── (legal)/          # Privacy, terms, impact, open source, help
│   │   └── api/              # open-data, export, health
│   ├── components/           # Shared UI
│   └── lib/                  # Supabase clients, formatting, navigation, data helpers
├── supabase/
│   ├── migrations/           # Schema, functions and row-level security, applied in order
│   ├── functions/            # Edge functions: scale-ingest, paystack, payouts-dispatch, email
│   ├── tests/                # SQL tests for money and logistics flows
│   └── seed.sql              # Material catalogue
├── bridge/                   # Example scale bridge that signs readings
├── tests/                    # Unit tests for money, phone, CSV, card and fleet helpers
├── docs/                     # Architecture, self-hosting, data, standards, privacy, SDGs
└── public/                   # Static assets and the mirrored status page
```

## Data and APIs

| What | Where | Format |
|---|---|---|
| Open data, no account | `/api/open-data/{materials,tonnage,totals,epr-certificates}` | CSV or JSON, CC BY 4.0 |
| Your organization's records | `/api/export?dataset={receipts,batches,epr-credits}&format=csv` | CSV or JSON |
| Full report | Reports → Download Excel | Office Open XML |
| Everything you can see | Supabase PostgREST API, under row-level security | JSON |

Open data never contains people, phone numbers, ID numbers or single transactions. See [docs/DATA.md](docs/DATA.md).

## Documentation

| Guide | For |
|---|---|
| [Docs index](docs/README.md) | Start here |
| [Architecture](docs/ARCHITECTURE.md) | How the pieces fit |
| [Self-hosting](docs/SELF_HOSTING.md) | Running your own copy on open components |
| [Data](docs/DATA.md) | Data model, open data, exports |
| [Privacy and safety](docs/PRIVACY_AND_SAFETY.md) | Personal data, moderation, harm prevention |
| [Standards](docs/STANDARDS.md) | Open standards and best practices |
| [SDGs](docs/SDG.md) | Impact and the Sustainable Development Goals |
| [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md) | What's next and what changed |

## Contributing

Contributions are welcome: bug reports, docs, translations and code. Read [CONTRIBUTING.md](CONTRIBUTING.md), follow the [Code of Conduct](CODE_OF_CONDUCT.md), and see [SUPPORT.md](SUPPORT.md) for where to ask questions. Project decisions are explained in [GOVERNANCE.md](GOVERNANCE.md).

## Security

Please report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## Licence and ownership

Copyright © 2026 [Matxchange Ltd](OWNERSHIP.md), Kenya.

Code: [GNU Affero General Public License v3.0 or later](LICENSE). If you run a modified version as a network service, you must offer your users its source. Documentation and open data: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The MatXchange name and logo are trademarks of Matxchange Ltd and aren't covered by the licence.

If you use MatXchange in research, please cite it ([CITATION.cff](CITATION.cff)).

<div align="center"><sub>Built in Nairobi for the people who do Kenya's recycling.</sub></div>
