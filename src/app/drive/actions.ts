"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/actions";

const ALLOWED = ["application/pdf", "image/png", "image/jpeg", "image/webp", "image/heic"];
const num = (v: FormDataEntryValue | null) => { const s = String(v ?? "").replace(/[^\d.]/g, ""); return s ? Number(s) : null; };

async function who() {
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  const { data: p } = await db.from("profiles").select("org_id").eq("id", user?.id ?? "").maybeSingle();
  return { db, uid: user?.id ?? null, org: p?.org_id ?? null };
}

export async function logFuel(_: ActionState, f: FormData): Promise<ActionState> {
  const { db } = await who();
  const litres = num(f.get("litres")), cost = num(f.get("cost"));
  const { error } = await db.rpc("driver_log_fuel", {
    p_litres: litres, p_cost_cents: cost != null ? Math.round(cost * 100) : 0, p_odometer: num(f.get("odometer")),
    p_station: String(f.get("station") ?? ""), p_level: f.get("level") ? Number(f.get("level")) : null,
  });
  if (error) return { error: error.message };
  revalidatePath("/drive");
  return { ok: "Fill-up saved. Your manager can see it." };
}

export async function sendReport(_: ActionState, f: FormData): Promise<ActionState> {
  const { db, uid, org } = await who();
  if (!uid || !org) return { error: "Please sign in again." };
  const type = f.get("type") === "renewal" ? "renewal" : "issue";
  const kind = String(f.get("kind") || "other");
  const description = String(f.get("description") ?? "").trim();
  if (type === "issue" && !description) return { error: "Say what's wrong so your manager can help." };
  if (type === "renewal" && !f.get("expires_on")) return { error: "Enter the new expiry date." };
  let file_path: string | null = null;
  const file = f.get("file");
  if (file instanceof File && file.size > 0) {
    if (!ALLOWED.includes(file.type)) return { error: "Upload a photo or a PDF." };
    if (file.size > 10 * 1024 * 1024) return { error: "That file is over 10 MB. Take a smaller photo." };
    const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-60);
    file_path = `${org}/driver-reports/${uid}/${Date.now()}-${safe}`;
    const { error } = await db.storage.from("vehicle-docs").upload(file_path, file, { contentType: file.type });
    if (error) return { error: `Upload failed: ${error.message}` };
  } else if (type === "renewal") return { error: "Add a photo or scan of the new document." };
  const { error } = await db.from("driver_reports").insert({
    org_id: org, vehicle_id: f.get("vehicle_id") || null, driver_user_id: uid, type, kind,
    urgency: f.get("urgency") === "urgent" ? "urgent" : f.get("urgency") === "low" ? "low" : "normal",
    description: description || null, number: String(f.get("number") ?? "").trim() || null, issuer: f.get("issuer") || null,
    expires_on: f.get("expires_on") || null, file_path,
  });
  if (error) return { error: error.message };
  revalidatePath("/drive");
  return { ok: type === "renewal" ? "Sent. Your manager will check it and update the records." : "Sent to your manager." };
}
