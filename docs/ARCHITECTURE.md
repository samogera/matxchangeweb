# Architecture

```
 Phones and browsers  ──HTTPS──▶  Next.js app (src/)  ──▶  Supabase
 (collectors, yards,               server components,       ├─ PostgreSQL: schema, functions, row-level security
  recyclers, producers,            server actions,          ├─ Auth: email+password, phone OTP, optional Google
  counties)                        /api routes              ├─ Storage: photos, logos, certificates
                                                             ├─ Realtime: live trips and notifications
 Scale bridge (bridge/) ──signed reading──▶ edge function    ├─ Edge functions (Deno): scale-ingest, paystack,
                                            scale-ingest     │   payouts-dispatch, notify-email, auth-email, invite-member
                                                             └─ Cron: payouts, pruning old readings and notifications
 Optional services: Paystack (card and mobile money in, payouts out) · Resend (email) · OpenStreetMap tiles
```

## Principles

- **The database is the source of truth and the guard.** Every table has row-level security; business rules (prices, idempotent weigh-ins, one payout per receipt, maker-checker approval, reversals instead of edits, one EPR credit per batch) are enforced in PostgreSQL functions, not just the UI. See `supabase/migrations/`.
- **No secrets in the browser or the repository.** The browser only holds the public (publishable) Supabase key. Payment and email keys live in Supabase secrets; cron and callback tokens live in Supabase Vault.
- **Evidence by design.** Scale readings are HMAC-signed; receipts carry photos and location; batches and EPR credits carry SHA-256 evidence hashes; the activity log is append-only.
- **Works on cheap phones and poor networks.** Server-rendered pages, small bundles, offline-safe weigh-ins (idempotent on a device UUID), light-only design with high contrast.

## Main modules

| Module | Code | Tables |
|---|---|---|
| Weigh-in and receipts | `src/app/yard`, `src/app/me` | collections, collection_lines, scale_readings, pickups |
| Payouts | `supabase/functions/payouts-dispatch` | payouts, wallet_entries |
| Payments in (invoices, plans, wallet) | `src/app/pay`, `supabase/functions/paystack` | payments, client_invoices |
| Stock, batches, marketplace | `src/app/org`, `src/app/buyer` | batches, bids |
| Fleet and trips | `src/app/drive`, `src/app/org/fleet` | vehicles, trips |
| EPR | `src/app/producer`, `src/app/admin` | epr_credits, epr_certificates |
| Reports and map | `src/app/reports` | waste_reports, sites |
| Activity log | `src/app/audit` | audit_log |
| Open data | `src/app/api/open-data`, migration 48 | read-only functions over the tables above |

## Interfaces

- Web UI: https://matxchange.co.ke (and your own deployment)
- PostgREST API with row-level security (Supabase), used by the app and available to integrators with a user session
- Open data API: `/api/open-data/{materials|tonnage|epr-certificates}[.csv|.json]`
- Organization export: `/api/export?dataset=...&format=csv|json`
- Scale ingest: signed HTTP POST to the `scale-ingest` edge function (see `bridge/send-reading.mjs`)
