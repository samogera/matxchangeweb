import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";

async function addMaterial(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("materials").insert({
    category_id: f.get("category"), code: String(f.get("code")).toUpperCase().trim(), name: f.get("name"),
    epr_eligible: f.get("epr") === "on",
  });
  if (error) return { error: error.message };
  revalidatePath("/admin/materials");
  return { ok: "Material added" };
}

async function setFactor(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const v = Number(f.get("factor"));
  if (!(v >= 0)) return { error: "Enter a number of kg CO₂e per kg." };
  const { error } = await db.from("materials").update({ co2e_kg_per_kg: v }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/admin/materials");
  return { ok: "Saved" };
}

export default async function Materials() {
  await requirePortal("/admin");
  const db = await supabaseServer();
  const [{ data: cats }, { data: mats }] = await Promise.all([
    db.from("material_categories").select("id, name").order("name"),
    db.from("materials").select("id, code, name, epr_eligible, active, co2e_kg_per_kg, material_categories(name)").order("code"),
  ]);
  return (
    <>
      <h1>Material catalogue</h1>
      <div className="card">
        <ActionForm action={addMaterial} submit="Add">
          <label>Category<select name="category">{(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>Code<input name="code" required style={{ width: 90 }} /></label>
          <label>Name<input name="name" required /></label>
          <label style={{ display: "flex", alignItems: "center", gap: ".4rem" }}><input type="checkbox" name="epr" defaultChecked /> EPR eligible</label>
        </ActionForm>
      </div>
      <div className="card scroll">
        <table>
          <thead><tr><th>Code</th><th>Name</th><th>Category</th><th>EPR</th><th>Avoided emissions (kg CO₂e per kg)</th></tr></thead>
          <tbody>
            {(mats ?? []).map((m) => (
              <tr key={m.id}><td>{m.code}</td><td>{m.name}</td><td>{(m.material_categories as unknown as { name: string })?.name}</td><td>{m.epr_eligible ? "yes" : "no"}</td>
                <td><ActionForm action={setFactor} submit="Save" variant="secondary"><input type="hidden" name="id" value={m.id} /><input name="factor" inputMode="decimal" defaultValue={String(m.co2e_kg_per_kg ?? 1)} style={{ width: 80 }} aria-label={`Factor for ${m.name}`} /></ActionForm></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
