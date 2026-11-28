import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { pricedMaterials } from "@/lib/data";
import { kesPerKg, toCents } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";

// Saving publishes a NEW price list effective today. Old receipts keep the price they were weighed at.
async function savePrices(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const orgId = String(f.get("org_id"));
  const items = [...f.entries()]
    .filter(([k, v]) => k.startsWith("buy:") && String(v).trim() !== "")
    .map(([k, v]) => ({ material_id: k.slice(4), buy_cents_per_kg: toCents(v) }));
  if (!items.length) return { error: "Enter at least one price." };
  if (items.some((i) => !(i.buy_cents_per_kg >= 0))) return { error: "Prices must be numbers." };

  const { data: list, error } = await db.from("price_lists")
    .insert({ org_id: orgId, name: `Prices ${new Date().toLocaleDateString("en-KE")}` })
    .select("id").single();
  if (error) return { error: error.message };
  const { error: e2 } = await db.from("price_list_items").insert(items.map((i) => ({ ...i, org_id: orgId, price_list_id: list.id })));
  if (e2) return { error: e2.message };
  revalidatePath("/org/prices");
  return { ok: `New prices live for ${items.length} materials` };
}

export default async function Prices() {
  const me = await requirePortal("/org");
  const materials = await pricedMaterials(me.org_id!);
  return (
    <>
      <h1>Buying prices</h1>
      <p className="muted">Prices are per kg paid to collectors. Saving starts a new price list from today; past receipts are not changed. Leave a box empty to stop buying that material.</p>
      <div className="card">
        <ActionForm action={savePrices} submit="Publish prices" className="">
          <input type="hidden" name="org_id" value={me.org_id!} />
          <table>
            <thead><tr><th>Material</th><th>Current</th><th>New price (KES/kg)</th></tr></thead>
            <tbody>
              {materials.map((m) => (
                <tr key={m.id}>
                  <td>{m.name}</td>
                  <td>{kesPerKg(m.buy_cents_per_kg)}</td>
                  <td><input name={`buy:${m.id}`} inputMode="decimal" defaultValue={m.buy_cents_per_kg != null ? m.buy_cents_per_kg / 100 : ""} style={{ width: 120 }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </ActionForm>
      </div>
    </>
  );
}
