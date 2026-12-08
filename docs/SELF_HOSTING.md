# Self-hosting and platform independence

MatXchange can run entirely on open-source software on your own servers. Every closed or commercial service it can use is optional and has an open alternative that needs only configuration, not a rewrite.

## Components

| Need | Default on matxchange.co.ke | Licence | Open alternative / how to replace | Required? |
|---|---|---|---|---|
| Web app | Next.js | MIT | Run `npm run build && npm start` on any Node.js 20+ server, or in Docker | Yes (open) |
| Hosting | Vercel | Closed (service) | Any Linux server, Docker, Kubernetes, Coolify, Dokku, or Netlify. No Vercel-specific APIs are used | No |
| Database, auth, storage, realtime, edge functions | Supabase Cloud | Apache-2.0 (Supabase), PostgreSQL licence | Self-host Supabase with Docker: https://supabase.com/docs/guides/self-hosting. Same migrations, no code changes | Yes (open) |
| Maps | Leaflet + OpenStreetMap tiles | BSD-2, ODbL | Your own tile server (e.g. OpenStreetMap Tile Server, OpenMapTiles); change the tile URL in `src/components/LiveMap.tsx` and `LocationPicker.tsx` | Yes (open) |
| Payments in (cards, mobile money) | Paystack | Closed (service) | Optional. Without it, invoices and plans are marked paid manually. The payment code is isolated in `supabase/functions/paystack` and `src/lib/pay.ts`; add another provider (e.g. an M-Pesa Daraja integration, Flutterwave, a Mojaloop-based switch) behind the same `payments` table | No |
| Payouts to collectors | Paystack Transfers | Closed (service) | Optional. Without it, yards pay collectors in cash or by their own mobile money and receipts still record every sale. `payouts.provider` and `supabase/functions/payouts-dispatch` are the only places to change | No |
| Email | Resend | Closed (service) | Any SMTP server (Postfix, Mailcow, etc.): set Supabase Auth's custom SMTP for sign-in emails, and swap the `send` function in `supabase/functions/_shared/email.ts` for SMTP | No |
| Sign-in with Google | Google OAuth | Closed (service) | Optional; email and password, and phone OTP, work without it. Supabase Auth also supports open identity providers via OIDC/SAML (e.g. Keycloak) | No |
| Status page | GitHub Actions + static pages | — | Any static host; any cron runner | No |

With only the open components (Next.js, self-hosted Supabase/PostgreSQL, Leaflet with your own tiles), every core feature works: accounts and roles, weigh-ins and receipts with photos and location, stock and batches, marketplace, trips, EPR credits and certificates, reports, activity log, open data and exports. Only automatic card/mobile-money collection and automatic payouts need a payment provider.

## Step by step (own servers)

1. **Database and backend.** Install Supabase self-hosted with Docker. Note its URL and anon key.
2. **Schema.** Run every file in `supabase/migrations/` in name order, then `supabase/seed.sql` (material catalogue). With the Supabase CLI: `supabase db push --db-url postgres://...`.
3. **Edge functions.** `supabase functions deploy` for the functions in `supabase/functions/` you need (`scale-ingest` for scales; `notify-email`, `auth-email`, `invite-member` for email; `paystack` and `payouts-dispatch` only if you use Paystack). Set their secrets (see `.env.example`).
4. **Web app.** Copy `.env.example` to `.env.local` (or set the variables in your host), then `npm ci && npm run build && npm start`. Put it behind a reverse proxy with HTTPS (Caddy, Nginx, Traefik).
5. **Auth settings.** Set the Site URL and add `https://<your-domain>/auth/callback` as a redirect URL. Configure SMTP for sign-in emails, and an SMS provider if you want phone OTP.
6. **First admin.** Sign up, then run `update profiles set role = 'super_admin' where id = (select id from auth.users where email = 'you@example.com');`

## Environment variables

See [`.env.example`](../.env.example). The web app needs only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Everything else is a Supabase edge function secret and optional.
