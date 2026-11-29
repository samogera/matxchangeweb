"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { normalisePhone, toCents } from "@/lib/format";
import { rpc, type ActionState } from "@/lib/actions";

export async function savePayments(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const { error } = await db.from("organizations").update({ payout_auto_limit_cents: toCents(f.get("limit")) }).eq("id", String(f.get("org_id")));
  if (error) return { error: error.message };
  revalidatePath("/org/settings/payments");
  return { ok: "Auto-pay limit saved" };
}

export async function setFleet(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const on = f.get("has_fleet") === "true";
  const { error } = await db.from("organizations").update({ has_fleet: on }).eq("id", String(f.get("org_id")));
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: on ? "Fleet turned on. Trucks, drivers and tracking are in the menu." : "Fleet turned off." };
}

export async function addSite(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const { error } = await db.from("sites").insert({ org_id: f.get("org_id"), name: f.get("name"), county: f.get("county") || null, ward: f.get("ward") || null });
  if (error) return { error: error.message };
  revalidatePath("/org/settings", "layout");
  return { ok: "Site added" };
}

export async function addScale(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const { data, error } = await db.from("scales")
    .insert({ org_id: f.get("org_id"), site_id: f.get("site_id"), name: f.get("name"), capacity_kg: Number(f.get("capacity")) || null })
    .select("id").single();
  if (error) return { error: error.message };
  const { data: secret, error: e2 } = await db.rpc("scale_secret", { p_scale: data.id });
  if (e2) return { error: e2.message };
  revalidatePath("/org/settings", "layout");
  return { ok: `Scale added. ID ${data.id} · secret ${secret} — copy both into the scale bridge now.` };
}

export async function revealSecret(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const { data, error } = await db.rpc("scale_secret", { p_scale: f.get("id"), p_rotate: f.get("rotate") === "1" });
  if (error) return { error: error.message };
  return { ok: `Secret: ${data}` };
}

export async function invite(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const contact = String(f.get("contact") ?? "").trim();
  const phone = contact.includes("@") ? null : normalisePhone(contact);
  if (!contact.includes("@") && !phone) return { error: "Enter an email address or a Kenyan mobile number." };
  const { data, error } = await db.functions.invoke("invite-member", {
    body: { email: phone ? undefined : contact, phone: phone ? `+${phone}` : undefined, full_name: f.get("full_name"),
            role: f.get("role"), site_id: f.get("site_id") || null },
  });
  if (error || data?.error) return { error: data?.error ?? error?.message };
  revalidatePath("/org/settings", "layout");
  return { ok: phone ? "Added. They can sign in with their phone number." : "Invitation email sent." };
}

export async function changeRole(_: ActionState, f: FormData): Promise<ActionState> {
  return rpc("set_member_role", { p_user: f.get("id"), p_role: f.get("role"), p_site: f.get("site_id") || null }, "Role updated", "/org/settings");
}


export async function saveOrg(_: ActionState, f: FormData): Promise<ActionState> {
  const name = String(f.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Enter the organization's name." };
  const db = await supabaseServer();
  const { error } = await db.from("organizations").update({
    name, phone: String(f.get("phone") ?? "").replace(/\D/g, "") || null, email: f.get("email") || null,
    county: f.get("county") || null, kra_pin: String(f.get("kra_pin") ?? "").toUpperCase() || null,
    open_hours: f.get("open_hours") || null,
  }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: "Organization saved" };
}

export async function saveSite(_: ActionState, f: FormData): Promise<ActionState> {
  const lat = Number(f.get("lat")), lng = Number(f.get("lng"));
  if (!f.get("lat")) return { error: "Pin the location first: search, use your location, or tap the map." };
  if (!(lat > -5 && lat < 5.5 && lng > 33.5 && lng < 42.5)) return { error: "That pin isn't in Kenya. Move it to the right place." };
  const db = await supabaseServer();
  const row = { name: String(f.get("name") ?? "").trim() || "Main site", ward: f.get("ward") || null, county: f.get("county") || null, lat, lng };
  const id = String(f.get("id") ?? "");
  const { error } = id ? await db.from("sites").update(row).eq("id", id) : await db.from("sites").insert({ ...row, org_id: f.get("org_id") });
  if (error) return { error: error.message };
  revalidatePath("/org/settings/locations"); revalidatePath("/company");
  return { ok: id ? "Location saved" : "Site added" };
}

