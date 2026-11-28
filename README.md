# MatXchange

MatXchange records recyclables from the scale to the recycler. It weighs material on signed IoT scales and pays collectors on M-Pesa. It then batches, sells and verifies the stock, and issues EPR credits with a full evidence trail.

Stack: **Next.js 15** (this folder, deployed on Vercel) + **Supabase** (Postgres with row-level security, Auth, Edge Functions, Vault, Cron, Realtime). It replaces the earlier Frappe/ERPNext server.

Design doc: https://claude.ai/artifact/A7JsTdJvyiL9qtEHWRYBLc

```
src/                 Next.js app (App Router, server actions, @supabase/ssr)
supabase/
  migrations/        1 schema · 2 functions · 3 RLS · 4 Vault/cron · 5 hardening · 6 admin · 7-8 fleet & trips · 9 wallet · 10-12 reports & map
  functions/         payouts-dispatch · mpesa-result · scale-ingest · sms-dispatch · invite-member
  seed.sql           material catalogue
  tests/             flow_test.sql (13 checks) and logistics_test.sql (5 checks)
bridge/              example scale-bridge signer (port to ESP32 / tablet)
```

## Live services

| Piece | Where | Status |
|---|---|---|
| Database | Supabase project `matxchange` (`mbmpayfkgkfutdpuwmyo`, eu-central-1) | Migrations 1–5 and seed applied |
| Edge functions | same project | All 5 deployed |
| Cron | `payouts-dispatch` and `sms-dispatch` every minute, `prune-readings` nightly | Running |
| Web app | Vercel, imported from this repo | See *Deploy* |

No tokens live in env vars or in this repo. The cron and Daraja-callback tokens are generated inside Supabase Vault and checked in the database.

## Portals

| Role | Home | What they do |
|---|---|---|
| super_admin | /admin | Platform overview, organizations, users & roles, collectors, live fleet, payouts, marketplace, EPR registry, materials, system health |
| org_admin | /org | Dashboard, weigh-in, batches, fleet & trip tracking, prices, sales, EPR credits, wallet, performance report, team & sites |
| yard_operator | /yard | Weigh-in (live scale or manual), receipts, collectors, batches, trips |
| finance | /finance | Wallet (float, M-Pesa/bank/card methods, history), payout approvals, invoices |
| driver | /drive | Current trip, one-tap status updates, GPS sharing from the phone |
| collector | /me | Earnings wallet, receipts, M-Pesa refs, reports (phone OTP login) |
| buyer | /buyer | Live inbound trucks, marketplace bids, orders, confirm delivery |
| producer | /producer | EPR certificates with evidence, available verified supply |
| regulator | /reports | Every waste report, network map (anonymous collector points) |
| auditor | /audit | Trace a batch to every receipt, append-only audit log |

Everyone can file a waste report at /reports/new (step-by-step, tap to answer). The public landing page is at / with SEO metadata, an Open Graph image, robots.txt and sitemap.xml.

## Rules the database enforces

- Prices come from the server price list. The browser never sends an amount.
- A scale reading must be HMAC-signed and under 30 minutes old, and can be used once. Manual weights are flagged.
- A weigh-in is idempotent on a device-generated UUID, so an offline resend never creates a second receipt.
- Each receipt gets one payout. Payouts above the org limit need a second person (maker-checker).
- Posted lines cannot be edited. Corrections are reversals, allowed only before the money has gone.
- A batch becomes an EPR credit only after delivery is confirmed, and only once. Each credit carries a SHA-256 evidence hash.
- Org admins cannot switch on their own payouts or change their own plan.
- The audit log is append-only.

## Deploy

### Vercel (one time)
1. In Vercel, go to **Add New → Project** and import `samogera/matxchangeweb`. The framework is detected as Next.js and the root is this folder.
2. Add the environment variables, or connect the Supabase integration to the project:
   - `NEXT_PUBLIC_SUPABASE_URL=https://mbmpayfkgkfutdpuwmyo.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_3bsvg2-ijWCpSB4U7MiH2A_0GG40pKf`
3. Deploy. Every push to `main` deploys again.

### Supabase Auth (one time, in the dashboard)
- **URL configuration:** set Site URL to your Vercel URL, and add `https://<your-domain>/auth/callback` to the redirect URLs.
- **Email templates, Invite user:** point the link to `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite`.
- **Phone provider:** turn on Phone auth with an SMS provider, needed for collector and operator OTP sign-in.
- **Make yourself super admin:** sign up once, then run
  `update profiles set role = 'super_admin' where id = (select id from auth.users where email = 'you@example.com');`

### M-Pesa and SMS (when credentials are ready)
Set these under **Edge Functions → Secrets**:
```
DARAJA_ENV=sandbox|production
DARAJA_CONSUMER_KEY  DARAJA_CONSUMER_SECRET  DARAJA_B2C_SHORTCODE
DARAJA_INITIATOR_NAME  DARAJA_SECURITY_CREDENTIAL   # initiator password encrypted with Safaricom's cert
AT_USERNAME  AT_API_KEY  AT_SENDER_ID(optional)      # Africa's Talking
```
Until these are set, payouts and SMS wait in their queues and nothing is lost. Payouts also only go out for orgs a super admin has switched on in /admin.

### Local development
```
cp .env.example .env.local
npm install
npm run dev
```

## Not built yet
- USSD balance check (Africa's Talking USSD → `v_collector_earnings`)
- Nightly M-Pesa Transaction Status reconcile for payouts stuck in `processing`
- Frappe import script (collectors, prices, opening stock)
- Photo capture to Storage on weigh-in, plus a service worker for an offline app shell
- Stellar anchoring of `batches.evidence_hash`
