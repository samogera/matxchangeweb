// Live checks of every service MatXchange depends on. Used by /api/health (public status page) and the admin System health page.
// Only reachability and timing are reported: no keys, data or error bodies leave the server.
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

export type CheckState = "up" | "degraded" | "down";
export type Check = { id: string; name: string; group: "MatXchange" | "Supabase" | "Payments & messages" | "Maps"; what: string; state: CheckState; ms: number; note?: string };

const SLOW_MS = 2500;

async function probe(url: string, init: RequestInit = {}, okIf: (s: number) => boolean = (s) => s < 500, timeout = 6000) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { ...init, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(timeout) });
    const ms = Date.now() - t0;
    return { ok: okIf(r.status), ms, status: r.status };
  } catch (e) {
    return { ok: false, ms: Date.now() - t0, status: 0, err: (e as Error).name === "TimeoutError" ? "timed out" : "unreachable" };
  }
}

const anon = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` };

type Def = Omit<Check, "state" | "ms" | "note"> & { run: () => ReturnType<typeof probe> };

const DEFS: Def[] = [
  { id: "website", name: "Website", group: "MatXchange", what: "matxchange.co.ke", run: () => probe("https://matxchange.co.ke/robots.txt", {}, (s) => s === 200) },
  { id: "database", name: "Database", group: "Supabase", what: "Records, receipts and payouts", run: () => probe(`${SUPABASE_URL}/rest/v1/materials?select=id&limit=1`, { headers: anon }, (s) => s === 200) },
  { id: "auth", name: "Sign-in", group: "Supabase", what: "Email and Google sign-in", run: () => probe(`${SUPABASE_URL}/auth/v1/health`, { headers: anon }, (s) => s === 200) },
  { id: "storage", name: "File storage", group: "Supabase", what: "Logos, documents and lot photos", run: () => probe(`${SUPABASE_URL}/storage/v1/object/public/lot-photos/.health`, { headers: anon }, (s) => s < 500) },
  { id: "functions", name: "Background services", group: "Supabase", what: "Scales, payouts, SMS and email workers", run: () => probe(`${SUPABASE_URL}/functions/v1/`, { method: "GET", headers: anon }, (s) => s < 500) },
  { id: "realtime", name: "Live updates", group: "Supabase", what: "Truck positions and notifications", run: () => probe(`${SUPABASE_URL}/realtime/v1/api/health`, { headers: anon }, (s) => s < 500) },
  { id: "paystack", name: "Paystack", group: "Payments & messages", what: "Card and mobile money checkout", run: () => probe("https://api.paystack.co/", {}, (s) => s < 500) },
  { id: "daraja", name: "M-Pesa (Daraja)", group: "Payments & messages", what: "Payouts to collectors", run: () => probe("https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials", {}, (s) => s < 500) },
  { id: "sms", name: "SMS (Africa's Talking)", group: "Payments & messages", what: "Receipts and alerts by text", run: () => probe("https://api.africastalking.com/", {}, (s) => s < 500) },
  { id: "email", name: "Email (Resend)", group: "Payments & messages", what: "Account and notification emails", run: () => probe("https://api.resend.com/", {}, (s) => s < 500) },
  { id: "tiles", name: "Map tiles", group: "Maps", what: "Satellite and street maps", run: () => probe("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer?f=json", {}, (s) => s === 200) },
  { id: "geocode", name: "Place search", group: "Maps", what: "Address search and pins", run: () => probe("https://photon.komoot.io/api/?q=Nairobi&limit=1", {}, (s) => s === 200) },
  { id: "routing", name: "Routes", group: "Maps", what: "Directions for trucks and collectors", run: () => probe("https://router.project-osrm.org/route/v1/driving/36.8219,-1.2921;36.8172,-1.2864?overview=false", {}, (s) => s === 200) },
];

export async function runChecks(): Promise<{ checked_at: string; overall: CheckState; checks: Check[] }> {
  const checks = await Promise.all(DEFS.map(async ({ run, ...d }) => {
    const r = await run();
    const slow = d.group === "MatXchange" || d.group === "Supabase" ? SLOW_MS : 4500;
    const state: CheckState = !r.ok ? "down" : r.ms > slow ? "degraded" : "up";
    return { ...d, state, ms: r.ms, note: !r.ok ? ("err" in r && r.err ? r.err : `HTTP ${r.status}`) : r.ms > slow ? "slow" : undefined } as Check;
  }));
  const core = checks.filter((c) => c.group === "MatXchange" || c.group === "Supabase");
  const overall: CheckState = core.some((c) => c.state === "down") ? "down" : checks.some((c) => c.state !== "up") ? "degraded" : "up";
  return { checked_at: new Date().toISOString(), overall, checks };
}
