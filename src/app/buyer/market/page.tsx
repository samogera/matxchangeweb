import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { day, kesPerKg, kg, toCents } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";

async function bid(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("place_bid", { p_batch: f.get("id"), p_cents_per_kg: toCents(f.get("price")), p_note: f.get("note") || null },
    "Bid placed. You will see it under Orders if accepted.", "/buyer/market");
}

export default async function Marketplace({ searchParams }: { searchParams: Promise<{ material?: string }> }) {
  const me = await requirePortal("/buyer");
  const { material } = await searchParams;
  const db = await supabaseServer();
  let q = db.from("batches")
    .select("id, code, weight_kg, ask_cents_per_kg, listed_at, material_id, materials(name), organizations(name), sites(county, ward)")
    .eq("status", "listed").order("listed_at", { ascending: false });
  if (material) q = q.eq("material_id", material);
  const [{ data: listed }, { data: myBids }, { data: materials }] = await Promise.all([
    q,
    db.from("bids").select("batch_id, cents_per_kg").eq("buyer_org_id", me.org_id!).eq("status", "open"),
    db.from("materials").select("id, name").eq("active", true).order("name"),
  ]);
  const mine = new Map<string, number>((myBids ?? []).map((b: { batch_id: string; cents_per_kg: number }) => [b.batch_id, b.cents_per_kg]));

  return (
    <>
      <h1>Marketplace</h1>
      <form className="inline" style={{ marginBottom: "1rem" }}>
        <select name="material" defaultValue={material ?? ""}>
          <option value="">All materials</option>
          {(materials ?? []).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <button className="secondary">Filter</button>
      </form>
      <div className="card scroll">
        <table>
          <thead><tr><th>Batch</th><th>Seller</th><th>Location</th><th className="num">Weight</th><th>Ask</th><th>Your bid</th></tr></thead>
          <tbody>
            {(listed ?? []).map((b) => {
              const site = b.sites as unknown as { county: string | null; ward: string | null };
              return (
                <tr key={b.id}>
                  <td>{b.code}<div className="muted">{(b.materials as unknown as { name: string })?.name} · listed {day(b.listed_at)}</div></td>
                  <td>{(b.organizations as unknown as { name: string })?.name}</td>
                  <td>{[site?.ward, site?.county].filter(Boolean).join(", ") || "—"}</td>
                  <td className="num">{kg(b.weight_kg)}</td>
                  <td>{kesPerKg(b.ask_cents_per_kg)}</td>
                  <td>
                    {mine.has(b.id) && <div className="muted">current: {kesPerKg(mine.get(b.id))}</div>}
                    <ActionForm action={bid} submit={mine.has(b.id) ? "Replace bid" : "Bid"}>
                      <input type="hidden" name="id" value={b.id} />
                      <input name="price" inputMode="decimal" placeholder="KES/kg" required style={{ width: 90 }} />
                      <input name="note" placeholder="Pickup date, terms" style={{ width: 150 }} />
                    </ActionForm>
                  </td>
                </tr>
              );
            })}
            {!listed?.length && <tr><td colSpan={6} className="muted">No batches listed right now.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
