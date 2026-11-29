"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/actions";

const ALLOWED = ["application/pdf", "image/png", "image/jpeg", "image/webp"];

/** Upload a file (if any) to the private vehicle-docs bucket and return its path. */
async function upload(db: Awaited<ReturnType<typeof supabaseServer>>, org: string, vehicle: string, file: FormDataEntryValue | null) {
  if (!(file instanceof File) || file.size === 0) return { path: null as string | null };
  if (!ALLOWED.includes(file.type)) return { error: "Upload a PDF or a photo (JPG, PNG or WebP)." };
  if (file.size > 10 * 1024 * 1024) return { error: "That file is over 10 MB. Take a smaller photo or compress the PDF." };
  const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-60);
  const path = `${org}/${vehicle}/${Date.now()}-${safe}`;
  const { error } = await db.storage.from("vehicle-docs").upload(path, file, { contentType: file.type, upsert: false });
  return error ? { error: `Upload failed: ${error.message}` } : { path };
}

export async function addDocument(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const org = String(f.get("org_id")), vehicle = String(f.get("vehicle_id")), kind = String(f.get("kind"));
  const up = await upload(db, org, vehicle, f.get("file"));
  if ("error" in up) return { error: up.error };
  const { data: { user } } = await db.auth.getUser();
  const { data: me } = await db.from("profiles").select("org_id").eq("id", user?.id ?? "").maybeSingle();
  const { error } = await db.from("vehicle_documents").insert({
    org_id: org, vehicle_id: vehicle, kind, number: String(f.get("number") ?? "").trim() || null, issuer: f.get("issuer") || null,
    issued_on: f.get("issued_on") || null, expires_on: f.get("expires_on") || null, notes: f.get("notes") || null,
    file_path: up.path, added_by_org: me?.org_id ?? null,
  });
  if (error) return { error: error.message };
  revalidatePath(`/fleet/vehicles/${vehicle}`); revalidatePath("/regulator/vehicles");
  return { ok: "Document saved" };
}

export async function deleteDocument(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const path = String(f.get("file_path") ?? "");
  const { error } = await db.from("vehicle_documents").delete().eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  if (path) await db.storage.from("vehicle-docs").remove([path]);
  revalidatePath(`/fleet/vehicles/${f.get("vehicle_id")}`); revalidatePath("/regulator/vehicles");
  return { ok: "Removed" };
}

export async function saveLogbook(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const id = String(f.get("vehicle_id"));
  const make = String(f.get("make") ?? "").trim(), model = String(f.get("model") ?? "").trim();
  const { error } = await db.from("vehicles").update({
    make: make || null, model: model || null, make_model: [make, model].filter(Boolean).join(" ") || null,
    year: f.get("year") ? Number(f.get("year")) : null, color: f.get("color") || null, body_type: f.get("body_type") || null,
    chassis_no: String(f.get("chassis_no") ?? "").toUpperCase() || null, engine_no: String(f.get("engine_no") ?? "").toUpperCase() || null,
    logbook_no: String(f.get("logbook_no") ?? "").toUpperCase() || null, owner_name: f.get("owner_name") || null,
    registered_on: f.get("registered_on") || null, capacity_kg: f.get("capacity_kg") ? Number(f.get("capacity_kg")) : undefined,
    fuel_type: f.get("fuel_type") || undefined,
    use_type: f.get("use_type") === "company" ? "company" : f.get("use_type") === "cargo" ? "cargo" : undefined,
  }).eq("id", id);
  if (error) return { error: error.message };
  const file = f.get("file");
  if (file instanceof File && file.size > 0) {
    const up = await upload(db, String(f.get("org_id")), id, file);
    if ("error" in up) return { error: up.error };
    await db.from("vehicle_documents").insert({ org_id: f.get("org_id"), vehicle_id: id, kind: "logbook", number: String(f.get("logbook_no") ?? "").toUpperCase() || null,
      issuer: "NTSA", issued_on: f.get("registered_on") || null, file_path: up.path, added_by_org: f.get("org_id") });
  }
  revalidatePath(`/fleet/vehicles/${id}`);
  return { ok: "Logbook details saved" };
}

export async function saveTracking(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const id = String(f.get("vehicle_id"));
  const fuel = f.get("fuel_level_pct");
  const { error } = await db.from("vehicles").update({
    tracking_mode: f.get("tracking_mode"), gps_device_id: f.get("gps_device_id") || null,
    fuel_tank_l: f.get("fuel_tank_l") ? Number(f.get("fuel_tank_l")) : null,
    ...(fuel !== null && fuel !== "" ? { fuel_level_pct: Math.max(0, Math.min(100, Number(fuel))), fuel_level_at: new Date().toISOString() } : {}),
  }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/fleet/vehicles/${id}`); revalidatePath("/fleet/trips");
  return { ok: "Saved" };
}

export async function addMaintenance(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const id = String(f.get("vehicle_id"));
  const cost = String(f.get("cost") ?? "").replace(/[^\d.]/g, "");
  const scheduled = f.get("status") === "scheduled";
  let vendor = String(f.get("vendor_id") ?? "") || null;
  const newVendor = String(f.get("new_vendor") ?? "").trim();
  if (newVendor) {
    const { data: v, error } = await db.from("vendors").insert({ org_id: f.get("org_id"), name: newVendor, kind: f.get("kind") === "tyres" ? "tyres" : f.get("kind") === "parts" ? "parts" : "garage" }).select("id").single();
    if (error) return { error: error.message };
    vendor = v.id;
  }
  const { error } = await db.from("vehicle_maintenance").insert({
    org_id: f.get("org_id"), vehicle_id: id, kind: f.get("kind") || "service", description: String(f.get("description") ?? "").trim() || "Service",
    vendor_id: vendor, cost_cents: cost ? Math.round(Number(cost) * 100) : 0, odometer_km: f.get("odometer") ? Number(f.get("odometer")) : null,
    done_on: f.get("done_on") || new Date().toISOString().slice(0, 10), status: scheduled ? "scheduled" : "done",
    next_due_on: f.get("next_due_on") || null, next_due_km: f.get("next_due_km") ? Number(f.get("next_due_km")) : null,
  });
  if (error) return { error: error.message };
  if (!scheduled && f.get("odometer")) await db.from("vehicles").update({ odometer_km: Number(f.get("odometer")) }).eq("id", id).lt("odometer_km", Number(f.get("odometer")));
  revalidatePath(`/fleet/vehicles/${id}`); revalidatePath("/money");
  return { ok: scheduled ? "Service booked. We'll remind you a week before." : "Saved to the service history" };
}

export async function completeMaintenance(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const cost = String(f.get("cost") ?? "").replace(/[^\d.]/g, "");
  const { error } = await db.from("vehicle_maintenance").update({ status: "done", done_on: new Date().toISOString().slice(0, 10), ...(cost ? { cost_cents: Math.round(Number(cost) * 100) } : {}) }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath(`/fleet/vehicles/${f.get("vehicle_id")}`); revalidatePath("/money");
  return { ok: "Marked done" };
}
