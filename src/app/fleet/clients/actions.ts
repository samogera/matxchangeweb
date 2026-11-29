"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/actions";

export async function saveClient(_: ActionState, f: FormData): Promise<ActionState> {
  const name = String(f.get("name") ?? "").trim();
  if (!name) return { error: "Enter the business or building name." };
  const lat = f.get("lat") ? Number(f.get("lat")) : null, lng = f.get("lng") ? Number(f.get("lng")) : null;
  if (lat != null && !(lat > -5 && lat < 5.5 && lng != null && lng > 33.5 && lng < 42.5)) return { error: "That location isn't in Kenya. Check the coordinates." };
  const fee = String(f.get("fee") ?? "").replace(/[^\d.]/g, "");
  const row = {
    name, kind: f.get("kind") || "business", contact_name: f.get("contact_name") || null,
    contact_phone: String(f.get("contact_phone") ?? "").replace(/\D/g, "").replace(/^0/, "254") || null,
    address: f.get("address") || null, ward: f.get("ward") || null, lat, lng,
    pickup_days: f.getAll("days").map(String), waste_types: f.getAll("waste").map(String),
    fee_cents: fee ? Math.round(Number(fee) * 100) : null, fee_period: f.get("fee_period") || "monthly",
    est_kg_per_pickup: f.get("kg") ? Number(f.get("kg")) : null, notes: f.get("notes") || null, email: f.get("email") || null,
  };
  const db = await supabaseServer();
  const id = String(f.get("id") ?? "");
  const { error } = id ? await db.from("pickup_clients").update(row).eq("id", id) : await db.from("pickup_clients").insert({ ...row, org_id: f.get("org_id") });
  if (error) return { error: error.message };
  revalidatePath("/fleet/clients"); revalidatePath(`/fleet/clients/${f.get("id") ?? ""}`);
  return { ok: id ? "Saved" : "Business added" };
}

export async function removeClient(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const { error } = await db.from("pickup_clients").update({ active: false }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/fleet/clients"); revalidatePath(`/fleet/clients/${f.get("id") ?? ""}`);
  return { ok: "Removed" };
}

