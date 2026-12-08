# Changelog

All notable changes to MatXchange are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Open-source release under AGPL-3.0-or-later, with ownership, contributing, conduct, security, governance and support documents.
- Open data API (`/api/open-data`): material catalogue, tonnage by month, county and material, impact totals and EPR certificates, as CSV or JSON under CC BY 4.0.
- Organization exports as CSV or JSON (`/api/export`).
- Impact page with live totals, measurement method and CO₂e factors per material.
- Photo of the load and device location on every weigh-in, shown as evidence on the receipt.
- Waste reports routed automatically to the county government or contractor that handles each county.
- Collector earnings by month.
- Yearly EPR compliance report for producers, printable to PDF.
- Public role pages (collectors, yards, recyclers, producers, counties) and pricing.
- Independent status page.

### Changed
- All payments and collector payouts go through Paystack (card and mobile money).
- Website claims now say "tamper-evident records" instead of on-chain verification.

### Removed
- SMS (Africa's Talking), M-Pesa Daraja and Stellar integrations, for now.

## [0.1.0] - 2026-11-29

### Added
- First release of the rebuilt platform on Next.js and Supabase: weigh-in and receipts, signed scale readings, collector payouts with maker-checker approval, stock and batches, marketplace, fleet and trips, EPR credits and certificates, waste reports, network map, activity log, and portals for every role.

[Unreleased]: https://github.com/samogera/matxchangeweb/commits/main
[0.1.0]: https://github.com/samogera/matxchangeweb/commits/main
