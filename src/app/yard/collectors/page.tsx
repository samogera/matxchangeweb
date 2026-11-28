import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg, normalisePhone, when } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";

async function addCollector(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const phone = normalisePhone(String(f.get("phone") ?? ""));
  if (!phone) return { error: "Enter a valid Kenyan mobile number." };
  const mpesa = f.get("mpesa_phone") ? normalisePhone(String(f.get("mpesa_phone"))) : null;
  const { error } = await db.from("collectors").insert({
    org_id: f.get("org_id"), full_name: String(f.get("full_name")).trim(), phone, mpesa_phone: mpesa,
    national_id: f.get("national_id") || null, gender: f.get("gender"), ward: f.get("ward") || null,
  });
  if (error) return { error: error.code === "23505" ? "That phone number is already registered." : error.message };
  revalidatePath("/yard/collectors");
  return { ok: "Collector registered" };
}

export default async function Collectors({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requirePortal("/yard");
  const { q } = await searchParams;
  const db = await supabaseServer();
  let req = db.from("collectors").select("id, full_name, phone, gender, ward, created_at").eq("org_id", me.org_id!).order("created_at", { ascending: false }).limit(200);
  if (q) req = req.or(`full_name.ilike.%${q.replace(/[,()]/g, "")}%,phone.like.%${q.replace(/\D/g, "")}%`);
  const [{ data: list }, { data: earnings }] = await Promise.all([
    req,
    db.from("v_collector_earnings").select("collector_id, kg, earned_cents, last_visit").eq("org_id", me.org_id!),
  ]);
  type Earn = { collector_id: string; kg: number; earned_cents: number; last_visit: string };
  const e = new Map<string, Earn>((earnings ?? []).map((x: Earn) => [x.collector_id, x]));

  return (
    <>
      <h1>Collectors</h1>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Register collector</h2>
        <ActionForm action={addCollector} submit="Register">
          <input type="hidden" name="org_id" value={me.org_id!} />
          <label>Full name<input name="full_name" required /></label>
          <label>Phone<input name="phone" required placeholder="07…" /></label>
          <label>M-Pesa number (if different)<input name="mpesa_phone" /></label>
          <label>National ID<input name="national_id" /></label>
          <label>Gender
            <select name="gender" defaultValue="undisclosed">
              <option value="female">Female</option><option value="male">Male</option>
              <option value="other">Other</option><option value="undisclosed">Prefer not to say</option>
            </select>
          </label>
          <label>Ward<input name="ward" /></label>
        </ActionForm>
      </div>

      <form className="inline" style={{ marginBottom: "1rem" }}>
        <input name="q" defaultValue={q} placeholder="Search name or phone" />
        <button className="secondary">Search</button>
      </form>
      <div className="card scroll">
        <table>
          <thead><tr><th>Name</th><th>Phone</th><th>Ward</th><th className="num">Total kg</th><th className="num">Earned</th><th>Last visit</th></tr></thead>
          <tbody>
            {(list ?? []).map((c) => (
              <tr key={c.id}>
                <td>{c.full_name}</td><td>{c.phone}</td><td>{c.ward ?? "—"}</td>
                <td className="num">{kg(e.get(c.id)?.kg ?? 0)}</td>
                <td className="num">{kes(e.get(c.id)?.earned_cents ?? 0)}</td>
                <td>{when(e.get(c.id)?.last_visit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
