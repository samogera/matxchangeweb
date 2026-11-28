import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kesPerKg, kg, toCents } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";

export const metadata = { title: "Marketplace" };

async function bid(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("place_bid", { p_batch: f.get("id"), p_cents_per_kg: toCents(f.get("price")), p_note: f.get("note") || null },
    "Offer sent to the seller. Accepted offers move to Orders & deliveries.", "/buyer/market");
}

type Lot = {
  id: string; code: string; weight_kg: number; ask_cents_per_kg: number | null; listed_at: string | null; material_id: string;
  materials: { name: string; code: string } | null; organizations: { name: string; kind: string } | null; sites: { county: string | null; ward: string | null } | null;
};
const SORTS: [string, string][] = [["new", "Newest"], ["price", "Lowest price"], ["weight", "Largest lots"]];
const ago = (iso: string | null) => {
  if (!iso) return "";
  const h = Math.round((Date.now() - Date.parse(iso)) / 36e5);
  return h < 1 ? "just listed" : h < 24 ? `listed ${h} h ago` : `listed ${Math.round(h / 24)} d ago`;
};

export default async function Marketplace({ searchParams }: { searchParams: Promise<{ m?: string; county?: string; sort?: string; q?: string }> }) {
  const me = await requirePortal("/buyer");
  const { m, county, sort = "new", q } = await searchParams;
  const db = await supabaseServer();
  const [{ data: listed }, { data: myBids }] = await Promise.all([
    db.from("batches").select("id, code, weight_kg, ask_cents_per_kg, listed_at, material_id, materials(name, code), organizations(name, kind), sites(county, ward)")
      .eq("status", "listed").order("listed_at", { ascending: false }).limit(300),
    db.from("bids").select("batch_id, cents_per_kg, status").eq("buyer_org_id", me.org_id!),
  ]);
  const all = (listed ?? []) as unknown as Lot[];
  const mine = new Map<string, { cents_per_kg: number; status: string }>((myBids ?? []).map((b: { batch_id: string; cents_per_kg: number; status: string }) => [b.batch_id, b]));
  const materials = [...new Map(all.map((l) => [l.material_id, l.materials?.name ?? "Other"])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const counties = [...new Set(all.map((l) => l.sites?.county).filter(Boolean))] as string[];
  let lots = all.filter((l) => (!m || l.material_id === m) && (!county || l.sites?.county === county)
    && (!q || `${l.materials?.name} ${l.organizations?.name} ${l.code}`.toLowerCase().includes(q.toLowerCase())));
  lots = [...lots].sort((a, b) => sort === "price" ? Number(a.ask_cents_per_kg ?? 1e12) - Number(b.ask_cents_per_kg ?? 1e12)
    : sort === "weight" ? Number(b.weight_kg) - Number(a.weight_kg) : Date.parse(b.listed_at ?? "0") - Date.parse(a.listed_at ?? "0"));
  const totalKg = lots.reduce((a, l) => a + Number(l.weight_kg), 0);
  const priced = lots.filter((l) => l.ask_cents_per_kg);
  const avg = priced.length ? priced.reduce((a, l) => a + Number(l.ask_cents_per_kg) * Number(l.weight_kg), 0) / Math.max(1, priced.reduce((a, l) => a + Number(l.weight_kg), 0)) : null;
  const href = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ m, county, sort, q, ...o }).filter(([, v]) => v) as [string, string][]);
    return `/buyer/market${p.toString() ? `?${p}` : ""}`;
  };

  return (
    <>
      <header className="mk-head">
        <div>
          <h1>Marketplace</h1>
          <p className="muted">Sorted, weighed lots from verified yards. Every kilo comes with its source trail.</p>
        </div>
        <form className="mk-search">
          {m && <input type="hidden" name="m" value={m} />}{county && <input type="hidden" name="county" value={county} />}<input type="hidden" name="sort" value={sort} />
          <input name="q" defaultValue={q} placeholder="Search material, seller or lot" aria-label="Search the marketplace" />
        </form>
      </header>

      <div className="mk-stats">
        <div><span>Lots available</span><b>{lots.length}</b></div>
        <div><span>Volume</span><b>{kg(totalKg)}</b></div>
        <div><span>Average ask</span><b>{avg != null ? kesPerKg(avg) : "—"}</b></div>
        <div><span>Your open offers</span><b>{[...mine.values()].filter((b) => b.status === "open").length}</b></div>
      </div>

      <nav className="mk-chips" aria-label="Material">
        <Link href={href({ m: undefined })} aria-current={!m ? "true" : undefined}>All materials</Link>
        {materials.map(([id, name]) => <Link key={id} href={href({ m: id })} aria-current={m === id ? "true" : undefined}>{name}</Link>)}
      </nav>
      <div className="mk-bar">
        <span className="muted">{lots.length} lot{lots.length === 1 ? "" : "s"}</span>
        <span className="spacer" />
        {counties.length > 1 && (
          <nav className="seg" aria-label="County" style={{ margin: 0 }}>
            <Link href={href({ county: undefined })} aria-current={!county ? "page" : undefined}>All counties</Link>
            {counties.map((c) => <Link key={c} href={href({ county: c })} aria-current={county === c ? "page" : undefined}>{c}</Link>)}
          </nav>
        )}
        <nav className="seg" aria-label="Sort" style={{ margin: 0 }}>
          {SORTS.map(([k, l]) => <Link key={k} href={href({ sort: k })} aria-current={sort === k ? "page" : undefined}>{l}</Link>)}
        </nav>
      </div>

      <div className="mk-grid">
        {lots.map((l) => {
          const my = mine.get(l.id);
          const value = l.ask_cents_per_kg ? Number(l.ask_cents_per_kg) * Number(l.weight_kg) : null;
          return (
            <article key={l.id} className="lot">
              <div className="lot-top">
                <span className="lot-code">{l.materials?.code ?? "MIX"}</span>
                <span className="lot-ref">{l.code}</span>
              </div>
              <h2>{l.materials?.name ?? "Mixed material"}</h2>
              <p className="lot-seller">
                <b>{l.organizations?.name}</b><span className="lot-ver" title="Verified by MatXchange">verified {l.organizations?.kind === "aggregator" ? "aggregator" : "yard"}</span>
                <span className="muted">{[l.sites?.ward, l.sites?.county].filter(Boolean).join(", ")} · {ago(l.listed_at)}</span>
              </p>
              <dl className="lot-facts">
                <div><dt>Quantity</dt><dd>{kg(l.weight_kg)}</dd></div>
                <div><dt>Asking</dt><dd>{l.ask_cents_per_kg ? `${kesPerKg(l.ask_cents_per_kg)}` : "Open to offers"}</dd></div>
                <div><dt>Lot value</dt><dd>{value != null ? `KES ${Math.round(value / 100).toLocaleString("en-KE")}` : "—"}</dd></div>
              </dl>
              <ul className="lot-trust">
                <li>Weighed on the yard&apos;s scale, receipt by receipt</li>
                <li>Collectors paid on M-Pesa before listing</li>
                <li>EPR and carbon evidence travels with the lot</li>
              </ul>
              {my && <p className={`lot-mine ${my.status}`}>Your offer: {kesPerKg(my.cents_per_kg)} · {my.status}</p>}
              <div className="lot-actions">
                {l.ask_cents_per_kg ? (
                  <ActionForm action={bid} submit={`Buy at ${kesPerKg(l.ask_cents_per_kg)}`}>
                    <input type="hidden" name="id" value={l.id} /><input type="hidden" name="price" value={Number(l.ask_cents_per_kg) / 100} />
                    <input type="hidden" name="note" value="Accepting the asking price" />
                  </ActionForm>
                ) : null}
                <details className="lot-offer">
                  <summary className="btn secondary">{my ? "Change offer" : "Make an offer"}</summary>
                  <ActionForm action={bid} submit="Send offer" className="grid-form">
                    <input type="hidden" name="id" value={l.id} />
                    <label>Price per kg (KES)<input name="price" inputMode="decimal" required placeholder={l.ask_cents_per_kg ? String(Number(l.ask_cents_per_kg) / 100) : "30"} /></label>
                    <label>Collection date and terms<input name="note" placeholder="We collect Thursday with our truck" /></label>
                  </ActionForm>
                </details>
              </div>
            </article>
          );
        })}
        {!lots.length && <div className="card empty">No lots match. Try another material or county.</div>}
      </div>
    </>
  );
}
