import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg, normalisePhone, when } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import LiveMap, { type MapPlace } from "@/components/LiveMap";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Collectors" };

async function addCollector(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const phone = normalisePhone(String(f.get("phone") ?? ""));
  if (!phone) return { error: "Enter a valid Kenyan mobile number." };
  const mpesa = f.get("mpesa_phone") ? normalisePhone(String(f.get("mpesa_phone"))) : null;
  const method = f.get("payout_method") === "bank" ? "bank" : "mpesa";
  const last4 = String(f.get("bank_account_last4") ?? "").trim();
  if (method === "bank" && !/^[0-9]{4}$/.test(last4)) return { error: "Enter the last 4 digits of the bank account." };
  const { error } = await db.from("collectors").insert({
    org_id: f.get("org_id"), full_name: String(f.get("full_name")).trim(), phone, mpesa_phone: mpesa,
    national_id: f.get("national_id") || null, gender: f.get("gender"), ward: f.get("ward") || null,
    kind: f.get("kind") === "team" ? "team" : "independent", payout_method: method,
    bank_name: method === "bank" ? f.get("bank_name") || null : null, bank_account_last4: method === "bank" ? last4 : null,
  });
  if (error) return { error: error.code === "23505" ? "That phone number is already registered." : error.message };
  revalidatePath("/yard/collectors");
  return { ok: "Collector registered" };
}

async function setActive(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const active = f.get("active") === "true";
  const { error } = await db.from("collectors").update({ active }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/yard/collectors");
  return { ok: active ? "Restored" : "Removed" };
}

async function setKind(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("collectors").update({ kind: f.get("kind") === "team" ? "team" : "independent" }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/yard/collectors");
  return { ok: "Saved" };
}

async function setKindNow(f: FormData) {
  "use server";
  await setKind(null, f);
}

type C = {
  id: string; full_name: string; phone: string; ward: string | null; kind: string; active: boolean; payout_method: string;
  bank_name: string | null; bank_account_last4: string | null; lat: number | null; lng: number | null; user_id: string | null; created_at: string;
};
type Earn = { collector_id: string; kg: number; earned_cents: number; paid_cents: number; receipts: number; last_visit: string };

const KINDS: [string, string][] = [["all", "Everyone"], ["team", "Our team"], ["independent", "Independent"], ["removed", "Removed"]];

export default async function Collectors({ searchParams }: { searchParams: Promise<{ q?: string; k?: string; s?: string }> }) {
  const me = await requirePortal("/yard");
  const { q, k = "all", s: sort = "new" } = await searchParams;
  const db = await supabaseServer();
  let req = db.from("collectors")
    .select("id, full_name, phone, ward, kind, active, payout_method, bank_name, bank_account_last4, lat, lng, user_id, created_at")
    .eq("org_id", me.org_id!).order("full_name").limit(500);
  if (q) req = req.or(`full_name.ilike.%${q.replace(/[,()%]/g, "")}%,phone.like.%${q.replace(/\D/g, "")}%`);
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [{ data: list }, { data: earnings }, { data: recent }, { data: sites }] = await Promise.all([
    req,
    db.from("v_collector_earnings").select("collector_id, kg, earned_cents, paid_cents, receipts, last_visit").eq("org_id", me.org_id!),
    db.from("collections").select("collector_id, total_kg, total_cents").eq("org_id", me.org_id!).eq("status", "posted").gte("posted_at", since),
    db.from("sites").select("name, lat, lng").eq("org_id", me.org_id!),
  ]);
  const all = (list ?? []) as C[];
  const e = new Map<string, Earn>(((earnings ?? []) as Earn[]).map((x) => [x.collector_id, x]));
  const r30 = (recent ?? []) as { collector_id: string; total_kg: number; total_cents: number }[];
  const activeIds = new Set(r30.map((x) => x.collector_id));
  const live = all.filter((c) => c.active);
  const isNew = (c: C) => Date.now() - Date.parse(c.created_at) < 7 * 864e5;
  const shown = all.filter((c) => (k === "removed" ? !c.active : c.active && (k === "all" || c.kind === k)))
    .sort((a, b) => sort === "name" ? a.full_name.localeCompare(b.full_name)
      : sort === "kg" ? (e.get(b.id)?.kg ?? 0) - (e.get(a.id)?.kg ?? 0)
      : Date.parse(b.created_at) - Date.parse(a.created_at));
  const fresh = live.filter(isNew).length;
  const count = (key: string) => (key === "removed" ? all.filter((c) => !c.active).length : key === "all" ? live.length : live.filter((c) => c.kind === key).length);

  const places: MapPlace[] = ((sites ?? []) as { name: string; lat: number | null; lng: number | null }[])
    .filter((s) => s.lat != null && s.lng != null).map((s) => ({ lat: Number(s.lat), lng: Number(s.lng), label: s.name, kind: "yard" }));
  const dots = shown.filter((c) => c.lat != null && c.lng != null).map((c) => [Number(c.lat), Number(c.lng)] as [number, number]);
  const top = [...live].sort((a, b) => (e.get(b.id)?.kg ?? 0) - (e.get(a.id)?.kg ?? 0)).slice(0, 5);

  return (
    <>
      <PageHeader title="Collectors" description="Everyone who sells to your yard: your own team and independent collectors. Add, remove and follow what each one brings in.">
        <a className="btn" href="#add">Register a collector</a>
      </PageHeader>

      <div className="grid">
        <Kpi lead label="Collectors" value={live.length} hint={`${count("team")} on your team · ${count("independent")} independent`} />
        <Kpi label="Active in 30 days" value={live.filter((c) => activeIds.has(c.id)).length} hint="sold to you at least once" />
        <Kpi label="Bought in 30 days" value={kg(r30.reduce((a, x) => a + Number(x.total_kg), 0))} />
        <Kpi label="Paid in 30 days" value={kes(r30.reduce((a, x) => a + Number(x.total_cents), 0))} hint={`${live.filter((c) => c.payout_method === "bank").length} paid by bank, the rest on M-Pesa`} />
      </div>

      <div className="col-split">
        <section className="card" style={{ padding: 0, overflow: "hidden", marginBottom: 0 }}>
          <LiveMap places={places} dots={dots} height={340} live={false} />
        </section>
        <section className="card" style={{ marginBottom: 0 }}>
          <h2 style={{ marginTop: 0 }}>Top collectors</h2>
          <ol className="rank">
            {top.map((c) => (
              <li key={c.id}>
                <div><b>{c.full_name}</b><span className="cell-sub">{c.kind === "team" ? "Team" : "Independent"} · {c.ward ?? "no ward"} · last visit {when(e.get(c.id)?.last_visit)}</span></div>
                <span className="num">{kg(e.get(c.id)?.kg ?? 0)}</span>
              </li>
            ))}
            {!top.length && <li className="muted">No weigh-ins yet.</li>}
          </ol>
        </section>
      </div>

      <div className="row" style={{ flexWrap: "wrap", gap: ".6rem", marginBottom: "1rem" }}>
        <nav className="seg" aria-label="Filter collectors" style={{ margin: 0 }}>
          {KINDS.map(([key, label]) => (
            <Link key={key} href={`/yard/collectors?k=${key}&s=${sort}${q ? `&q=${encodeURIComponent(q)}` : ""}`} aria-current={key === k ? "page" : undefined}>
              {label}<span className="n">{count(key)}</span>
            </Link>
          ))}
        </nav>
        <nav className="seg" aria-label="Sort" style={{ margin: 0 }}>
          {[["new", `Newest${fresh ? ` (${fresh} this week)` : ""}`], ["kg", "Most kg"], ["name", "A to Z"]].map(([key, label]) => (
            <Link key={key} href={`/yard/collectors?k=${k}&s=${key}${q ? `&q=${encodeURIComponent(q)}` : ""}`} aria-current={key === sort ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
        <span className="spacer" />
        <form className="inline">
          <input type="hidden" name="s" value={sort} />
          <input type="hidden" name="k" value={k} />
          <input name="q" defaultValue={q} placeholder="Search name or phone" aria-label="Search collectors" />
          <button className="secondary">Search</button>
        </form>
      </div>

      <div className="card scroll">
        <table>
          <thead><tr><th>Collector</th><th>Works as</th><th>Paid by</th><th>Ward</th><th className="num">Receipts</th><th className="num">Total kg</th><th className="num">Earned</th><th>Last visit</th><th /></tr></thead>
          <tbody>
            {shown.map((c) => {
              const x = e.get(c.id);
              return (
                <tr key={c.id}>
                  <td><div className="cell-main">{c.full_name}{isNew(c) && <span className="new-tag">New</span>}</div><div className="cell-sub">{c.phone}{c.user_id ? " · uses the app" : ""}{isNew(c) ? ` · joined ${when(c.created_at)}` : ""}</div></td>
                  <td>
                    {c.active ? (
                      <form action={setKindNow} className="kind-tog" aria-label={`How ${c.full_name} works with you`}>
                        <input type="hidden" name="id" value={c.id} />
                        <button name="kind" value="team" aria-pressed={c.kind === "team"}>Team</button>
                        <button name="kind" value="independent" aria-pressed={c.kind !== "team"}>Independent</button>
                      </form>
                    ) : <span className="pill">{c.kind === "team" ? "team" : "independent"}</span>}
                  </td>
                  <td>{c.payout_method === "bank" ? `${c.bank_name ?? "Bank"} ••${c.bank_account_last4 ?? ""}` : "M-Pesa"}</td>
                  <td>{c.ward ?? "—"}</td>
                  <td className="num">{x?.receipts ?? 0}</td>
                  <td className="num">{kg(x?.kg ?? 0)}</td>
                  <td className="num">{kes(x?.earned_cents ?? 0)}</td>
                  <td>{when(x?.last_visit)}{x && !activeIds.has(c.id) && c.active ? <div className="cell-sub">quiet for 30+ days</div> : null}</td>
                  <td>
                    <ActionForm action={setActive} submit={c.active ? "Remove" : "Restore"} variant="secondary"
                      confirm={c.active ? `Remove ${c.full_name}? Their receipts and payouts stay on record, and you can restore them later.` : undefined}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="active" value={c.active ? "false" : "true"} />
                    </ActionForm>
                  </td>
                </tr>
              );
            })}
            {!shown.length && <tr><td colSpan={9} className="empty">{k === "removed" ? "No removed collectors." : "No collectors here yet. Register one below."}</td></tr>}
          </tbody>
        </table>
      </div>

      <section className="card" id="add" style={{ marginTop: "1rem" }}>
        <h2 style={{ marginTop: 0 }}>Register a collector</h2>
        <p className="muted" style={{ marginTop: 0 }}>Anyone can sell to you. Mark people who collect for your yard as your team, and everyone else as independent.</p>
        <ActionForm action={addCollector} submit="Register" className="grid-form">
          <input type="hidden" name="org_id" value={me.org_id!} />
          <label>Full name<input name="full_name" required /></label>
          <label>Phone<input name="phone" required placeholder="07…" inputMode="tel" /></label>
          <label>Works as
            <select name="kind" defaultValue="independent">
              <option value="independent">Independent collector</option><option value="team">On our team</option>
            </select>
          </label>
          <label>Ward<input name="ward" /></label>
          <label>Paid by
            <select name="payout_method" defaultValue="mpesa">
              <option value="mpesa">M-Pesa</option><option value="bank">Bank</option>
            </select>
          </label>
          <label>M-Pesa number (if different)<input name="mpesa_phone" inputMode="tel" /></label>
          <label>Bank (if paid by bank)<input name="bank_name" placeholder="e.g. Equity Bank" /></label>
          <label>Account, last 4 digits<input name="bank_account_last4" inputMode="numeric" maxLength={4} /></label>
          <label>National ID<input name="national_id" /></label>
          <label>Gender
            <select name="gender" defaultValue="undisclosed">
              <option value="female">Female</option><option value="male">Male</option>
              <option value="other">Other</option><option value="undisclosed">Prefer not to say</option>
            </select>
          </label>
        </ActionForm>
      </section>
    </>
  );
}
