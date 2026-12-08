# MatXchange: Digital Public Goods Standard evidence

Answers for each indicator of the [DPG Standard](https://digitalpublicgoods.net/standard/), ready to use in the application at https://app.digitalpublicgoods.net. Links point to public evidence.

- **Name:** MatXchange
- **Type:** Open software (plus open data)
- **Website:** https://matxchange.co.ke · **Repository:** https://github.com/samogera/matxchangeweb
- **Owner:** Matxchange Ltd, Kenya
- **One-line description:** Open-source waste traceability for Kenya's recycling chain: weighed receipts and mobile money payouts for informal collectors, stock and sales for scrap yards, chain of custody for recyclers, and EPR evidence for producers.

## 1. Relevance to the Sustainable Development Goals

MatXchange makes the recycling chain traceable, from informal waste collectors to recyclers and the producers that must prove Extended Producer Responsibility (EPR). Full mapping: [docs/SDG.md](SDG.md).

- **SDG 12 (primary): 12.5, 12.4, 12.6.** Every kilogram collected, sorted, sold and delivered for recycling is recorded with weight, photos, location and time, increasing the share of material reaching recyclers and producing the data for indicator 12.5.1 (tons recycled). Batches keep a chain of custody through their life cycle (12.4). Producers get EPR certificates with evidence hashes for EPR and sustainability reporting (12.6).
- **SDG 8: 8.3, 8.5, 8.10.** Informal collectors get free accounts, weighed receipts at posted prices, and payment to mobile money, which formalizes their work, makes pay transparent and builds a financial history. Reports break down pay by gender.
- **SDG 11: 11.6.** Counties see collection and recovery by area; residents file waste reports (supports 11.6.1).
- **SDG 13: 13.2.** CO2e avoided by recycling is estimated per material and reported.
- **SDG 17: 17.18.** Anonymous open data on recyclables collected, by month, county and material.

## 2. Use of approved open licence

GNU Affero General Public License v3.0 or later (AGPL-3.0-or-later), an OSI-approved licence.
- Licence file: https://github.com/samogera/matxchangeweb/blob/main/LICENSE
- Licence statement: https://matxchange.co.ke/open-source#licence
- Documentation and open data: CC BY 4.0.

## 3. Clear ownership

MatXchange is owned by Matxchange Ltd, a private limited company registered in Kenya. Copyright © 2026 Matxchange Ltd.
- Ownership: https://github.com/samogera/matxchangeweb/blob/main/OWNERSHIP.md
- Public statement: https://matxchange.co.ke/open-source#owner
- Terms of service (ownership of user records): https://matxchange.co.ke/terms
- Copyright notice in README and site footer.

## 4. Platform independence

All mandatory components are open source: Next.js (MIT), PostgreSQL, Supabase (Apache-2.0, self-hostable with Docker), Leaflet (BSD-2) with OpenStreetMap data (ODbL). The closed services used on the hosted version are optional and replaceable through configuration:
- **Vercel hosting** → any Node.js server or Docker; no Vercel-specific APIs.
- **Supabase Cloud** → self-hosted Supabase; same migrations, no code changes.
- **Paystack** (payments in and payouts) → optional. Without it, every core feature works and payments are recorded as settled outside the system. Payment code is isolated in two edge functions and `src/lib/pay.ts`, so another provider (e.g. M-Pesa Daraja, a Mojaloop switch) plugs into the same tables.
- **Resend email** → any SMTP server.
- **Google sign-in** → optional; email/password and phone OTP work, and any OIDC provider (e.g. Keycloak) can be added.

Details and a component table: https://github.com/samogera/matxchangeweb/blob/main/docs/SELF_HOSTING.md

## 5. Documentation

- README (purpose, features, structure, quick start, licence): https://github.com/samogera/matxchangeweb#readme
- Architecture: https://github.com/samogera/matxchangeweb/blob/main/docs/ARCHITECTURE.md
- Self-hosting guide: https://github.com/samogera/matxchangeweb/blob/main/docs/SELF_HOSTING.md
- Data model, open data and exports: https://github.com/samogera/matxchangeweb/blob/main/docs/DATA.md
- Database schema and business rules as ordered SQL migrations, with SQL tests: https://github.com/samogera/matxchangeweb/tree/main/supabase
- User help for each role: https://matxchange.co.ke/help/roles · Platform overview: https://matxchange.co.ke/waste-management-platform-kenya
- Contributing, code of conduct and security policy in the repository root.

## 6. Mechanism for extracting data and content

Non-PII data can be exported in non-proprietary formats:
- **Open data API, no sign-in:** `https://matxchange.co.ke/api/open-data/materials.csv`, `/tonnage.csv` and `/epr-certificates.csv` (also `.json`), CC BY 4.0, open CORS.
- **Organization export:** signed-in users export their own receipts, batches and EPR credits as CSV or JSON from `/api/export`, and a full Excel (Office Open XML) report.
- **API:** the PostgREST JSON API exposes all records a user may see under row-level security. Self-hosted deployments can use standard PostgreSQL tools.
- **Import:** price lists and materials through the admin screens; bulk CSV loads with standard PostgreSQL `COPY` on self-hosted deployments, or by our team for hosted customers.
Details: https://github.com/samogera/matxchangeweb/blob/main/docs/DATA.md

## 7. Privacy and applicable laws

MatXchange collects PII (see section 9) and is built to comply with Kenya's Data Protection Act, 2019 and Data Protection (General) Regulations, 2021; the Sustainable Waste Management Act, 2022 and EPR Regulations, 2024; the Computer Misuse and Cybercrimes Act, 2018; and the Consumer Protection Act, 2012. It follows EU GDPR principles.
- Privacy Policy: https://matxchange.co.ke/privacy
- Terms of Service: https://matxchange.co.ke/terms
- Cookie Policy: https://matxchange.co.ke/cookies
- Refund Policy: https://matxchange.co.ke/refunds
- Privacy and safety by design: https://github.com/samogera/matxchangeweb/blob/main/docs/PRIVACY_AND_SAFETY.md

## 8. Standards and best practices

JSON (RFC 8259), CSV (RFC 4180), REST/OpenAPI, ISO 8601, ISO 3166 and ISO 4217, OAuth 2.0/OpenID Connect, JWT (RFC 7519), SHA-256 and HMAC-SHA256, WGS 84 and OpenStreetMap, SQL on PostgreSQL, Office Open XML, Atom, schema.org, SPDX licence identifiers, WCAG 2.1 AA (target). Principles for Digital Development, OWASP Top 10/ASVS, FAIR data principles, data protection by design.
Full list: https://github.com/samogera/matxchangeweb/blob/main/docs/STANDARDS.md

## 9. Do no harm by design

**a) PII collected, stored or distributed:** account details (name, email, phone, role); collectors' name, mobile money number, ward, optional gender and, only where a yard must verify identity, national ID; weights, prices, receipts and scale photos; pickup photos and location; mobile money references and last four digits of cards or accounts; drivers' GPS only during active trips; waste reports; security logs. **Steps to prevent harm:** data minimisation (optional fields, rounded home-area points); row-level security so each organization and collector sees only their own data; encryption in transit and at rest; secrets out of code; private storage with short-lived signed links for pickup photos and documents; maker-checker payouts, server-side pricing, signed scale readings, reversal-only corrections and an append-only activity log; automatic retention pruning; open data aggregated with small-cell suppression; no users under 18; data subject rights handled within 30 days.

**b) Content:** users upload photos, waste reports and marketplace listings. The Code of Conduct and Terms ban illegal content, photos of people without consent, others' personal details and misleading listings or evidence. Admins review new reports and listings; any user can report content through Help or hello@matxchange.co.ke; admins hide or delete content and suspend accounts, and illegal content is reported to the authorities.

**c) Interaction between users:** interactions are limited to business actions (bids, orders, invites, trips), with no open chat or public personal profiles. The Code of Conduct (https://github.com/samogera/matxchangeweb/blob/main/CODE_OF_CONDUCT.md) bans harassment, exploitation and cheating collectors; reports are confidential and answered within 2 working days; admins can remove users, suspend accounts and pause payouts during investigations.

Details: https://github.com/samogera/matxchangeweb/blob/main/docs/PRIVACY_AND_SAFETY.md
