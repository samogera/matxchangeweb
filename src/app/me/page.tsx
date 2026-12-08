import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg, when } from "@/lib/format";
import Greeting from "@/components/Greeting";
import Status from "@/components/Status";
import PayCard from "@/components/PayCard";
import Pocket from "@/components/wallet/Pocket";
import type { Method } from "@/components/PayCard";
import LogPickup, { type Buyer } from "./LogPickup";

export const metadata = { title: "My earnings" };

// A collector can sell to several yards; RLS returns only their own records from each.
export default async function MyEarnings() {
  const me = await requirePortal("/me");
  const db = await supabaseServer();
  const [{ data: receipts }, { data: profile }, { data: materials }, { data: yards }, { data: pickups }, { data: own }] = await Promise.all([
    db.from("collections")
      .select("id, receipt_no, posted_at, total_kg, total_cents, status, organizations(name), payouts(status, mpesa_receipt), collection_lines(weight_kg, amount_cents, materials(name))")
      .order("posted_at", { ascending: false }).limit(100),
    db.from("collectors").select("id, org_id, kind, payout_method, mpesa_phone, phone, bank_name, bank_account_last4, card_brand, organizations(name)").eq("active", true).limit(10),
    db.from("materials").select("id, name").eq("active", true).order("name"),
    db.rpc("places_to_sell"),
    db.from("pickups").select("id, material_text, est_kg, location_name, status, collected_at, organizations(name)").order("collected_at", { ascending: false }).limit(30),
    db.from("user_payout_methods").select("*").order("created_at"),
  ]);
  type PU = { id: string; material_text: string | null; est_kg: number; location_name: string | null; status: string; collected_at: string; organizations: { name: string } | null };
  const pus = (pickups ?? []) as unknown as PU[];
  type R = { id: string; receipt_no: string; posted_at: string; total_kg: number; total_cents: number; status: string; organizations: { name: string };
    payouts: { status: string; mpesa_receipt: string | null }[]; collection_lines: { weight_kg: number; amount_cents: number; materials: { name: string } }[] };
  const rs = (receipts ?? []) as unknown as R[];
  const posted = rs.filter((r) => r.status === "posted");
  // A receipt has one payout; the API returns it as an object (one-to-one) or a one-item list.
  const pay = (r: R) => (Array.isArray(r.payouts) ? r.payouts[0] : (r.payouts as unknown as R["payouts"][number] | null)) ?? null;
  const paid = posted.filter((r) => pay(r)?.status === "paid").reduce((a, r) => a + Number(r.total_cents), 0);
  const waiting = posted.filter((r) => pay(r) && pay(r)!.status !== "paid" && pay(r)!.status !== "cancelled").reduce((a, r) => a + Number(r.total_cents), 0);
  const month = posted.filter((r) => Date.parse(r.posted_at) > Date.now() - 30 * 864e5);
  const byMat = new Map<string, { kg: number; cents: number }>();
  posted.forEach((r) => r.collection_lines.forEach((l) => {
    const k = l.materials?.name ?? "Other"; const v = byMat.get(k) ?? { kg: 0, cents: 0 };
    byMat.set(k, { kg: v.kg + Number(l.weight_kg), cents: v.cents + Number(l.amount_cents) });
  }));
  const mats = [...byMat.entries()].sort((a, b) => b[1].cents - a[1].cents);
  // Earnings month by month (last 6 months), so a collector can see their income change over time.
  const monthKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" }).slice(0, 7);
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - i)); return d.toLocaleDateString("en-CA").slice(0, 7); });
  const byMonth = new Map<string, number>(months.map((m) => [m, 0]));
  posted.forEach((r) => { const k = monthKey(r.posted_at); if (byMonth.has(k)) byMonth.set(k, byMonth.get(k)! + Number(r.total_cents)); });
  const maxM = Math.max(1, ...byMonth.values());
  const maxC = Math.max(1, ...mats.map(([, v]) => v.cents));
  const totalKg = posted.reduce((a, r) => a + Number(r.total_kg), 0);
  type CP = { id: string; payout_method: string; mpesa_phone: string | null; phone: string; bank_name: string | null; bank_account_last4: string | null; card_brand: string | null };
  // One card per distinct way the collector is paid, across every yard they sell to.
  const seen = new Set<string>();
  const methods: Method[] = ((profile ?? []) as unknown as CP[]).flatMap((c, i) => {
    const kind = (["mpesa", "airtel", "bank", "card"].includes(c.payout_method) ? c.payout_method : "mpesa") as Method["kind"];
    const key = kind === "mpesa" || kind === "airtel" ? `${kind}:${c.mpesa_phone ?? c.phone}` : `${kind}:${c.bank_account_last4}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ id: c.id, kind, label: me.full_name ?? "My account", holder_name: me.full_name,
      provider: kind === "card" ? c.card_brand : kind === "bank" ? c.bank_name : null, issuer: kind === "card" ? c.bank_name : null,
      last4: c.bank_account_last4, shortcode: kind === "mpesa" || kind === "airtel" ? c.mpesa_phone ?? c.phone : null,
      branch: null, expiry: null, is_default: i === 0 }];
  });
  for (const u of (own ?? []) as { id: string; kind: Method["kind"]; provider: string | null; issuer: string | null; holder_name: string | null; last4: string | null; phone: string | null; expiry: string | null; is_default: boolean }[]) {
    methods.push({ id: u.id, kind: u.kind, label: me.full_name ?? "My account", holder_name: u.holder_name ?? me.full_name, provider: u.provider, issuer: u.issuer,
      last4: u.last4, shortcode: u.phone, branch: null, expiry: u.expiry, is_default: u.is_default });
  }

  return (
    <>
      <Greeting name={me.full_name} description="Your earnings from every yard you sell to.">
        <Link className="btn secondary" href="/reports/new">Report waste</Link>
      </Greeting>
      <div className="split">
        <div className="wallet-side">
          <Link href="/me/wallet" className="wallet-link" aria-label="Open your wallet">
          {methods.length > 1 ? (
            <Pocket label="Paid to you" amountCents={paid} caption={`${kg(totalKg)} recovered · ${methods.length} ways to get paid`} methods={methods} />
          ) : (
            <>
              <div className="wallet-balance"><span>Paid to you</span><b><small>KES</small> {Math.trunc(paid / 100).toLocaleString("en-KE")}</b><em>{kg(totalKg)} recovered</em></div>
              {methods[0] && <PayCard m={methods[0]} />}
            </>
          )}
          </Link>
          <div className="wallet-meta">
            <div><span>This month</span><b className="up">{kes(month.reduce((a, r) => a + Number(r.total_cents), 0))}</b></div>
            <div><span>On the way</span><b>{kes(waiting)}</b></div>
          </div>
        </div>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>What earns you the most</h2>
          <div className="bars">
            {mats.slice(0, 6).map(([name, v]) => (
              <div key={name} className="b">
                <div className="row1"><span>{name}</span><b>{kes(v.cents)}</b></div>
                <div className="rail"><span style={{ width: `${(100 * v.cents) / maxC}%` }} /></div>
                <span className="cell-sub">{kg(v.kg)}</span>
              </div>
            ))}
            {!mats.length && <p className="muted">Sell at a MatXchange yard and your earnings by material show here.</p>}
          </div>
        </section>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Your earnings by month</h2>
          <div className="bars">
            {[...byMonth.entries()].map(([m, c]) => (
              <div key={m} className="b">
                <div className="row1"><span>{new Date(m + "-15").toLocaleDateString("en-KE", { month: "long", year: "numeric" })}</span><b>{kes(c)}</b></div>
                <div className="rail"><span style={{ width: `${(100 * c) / maxM}%` }} /></div>
              </div>
            ))}
          </div>
          <p className="muted" style={{ marginBottom: 0 }}>A record of your income you can show a bank, a SACCO or a lender.</p>
        </section>
      </div>
      <div className="split">
        <LogPickup materials={(materials ?? []) as { id: string; name: string }[]} buyers={(yards ?? []) as Buyer[]}
          myYards={((profile ?? []) as { org_id: string; kind: string | null }[]).filter((c) => c.kind === "team").map((c) => c.org_id)} />
        <section className="card">
          <div className="card-head"><h2>My pickups</h2><span className="spacer" /><b>{kg(pus.filter((p) => p.status !== "cancelled").reduce((a, p) => a + Number(p.est_kg), 0))}</b></div>
          <ul className="txl">
            {pus.map((p) => (
              <li key={p.id}>
                <span className="tx-ic in" aria-hidden="true">♻</span>
                <div style={{ minWidth: 0 }}><div className="tx-t">{p.material_text ?? "Material"}</div><div className="tx-s">{when(p.collected_at)}{p.location_name ? ` · ${p.location_name}` : ""}{p.organizations ? ` · to ${p.organizations.name}` : ""}</div></div>
                <div className="tx-a">{kg(p.est_kg)}<small>{p.status === "sold" ? "sold" : "logged"}</small></div>
              </li>
            ))}
            {!pus.length && <li style={{ display: "block" }} className="muted">Log what you collect each day. It builds your record, and yards see what&apos;s coming.</li>}
          </ul>
        </section>
      </div>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Payments from yards</h2>
        <div className="scroll"><table>
          <thead><tr><th>Yard</th><th>Materials</th><th className="num">Weight</th><th>Status</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {rs.map((r) => (
              <tr key={r.id}>
                <td><div className="cell-main">{r.organizations?.name}</div><div className="cell-sub">{when(r.posted_at)} · <a href={`/me/receipts/${r.id}`}>{r.receipt_no}</a></div></td>
                <td>{r.collection_lines.map((l) => l.materials?.name).join(", ")}</td>
                <td className="num">{kg(r.total_kg)}</td>
                <td>{r.status === "reversed" ? <Status s="reversed" /> : <Status s={pay(r)?.status} />}<div className="cell-sub mono">{pay(r)?.mpesa_receipt ?? ""}</div></td>
                <td className="num" style={{ fontWeight: 700, color: pay(r)?.status === "paid" ? "var(--good)" : "var(--ink)" }}>+{kes(r.total_cents)}</td>
              </tr>
            ))}
            {!rs.length && <tr><td colSpan={5} className="empty">No receipts yet. Your receipts appear here after you sell at a MatXchange yard with this phone number.</td></tr>}
          </tbody>
        </table></div>
      </section>
    </>
  );
}
