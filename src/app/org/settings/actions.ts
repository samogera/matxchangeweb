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
  const contact = String(f.get("contact_name") ?? "").trim();
  const email = String(f.get("email") ?? "").trim();
  if (name.length < 2) return { error: "Enter the organization's name." };
  if (!contact) return { error: "Enter a contact person." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address." };
  const db = await supabaseServer();
  const opt = (k: string) => String(f.get(k) ?? "").trim() || null;
  const { error } = await db.from("organizations").update({
    name, contact_name: contact, email, phone: String(f.get("phone") ?? "").replace(/\D/g, "") || null,
    county: opt("county"), address: opt("address"), website: opt("website"), open_hours: opt("open_hours"),
    kra_pin: opt("kra_pin")?.toUpperCase() ?? null, brs_no: opt("brs_no")?.toUpperCase() ?? null,
    county_permit_no: opt("county_permit_no"), nema_licence_no: opt("nema_licence_no"), nema_licence_expiry: opt("nema_licence_expiry"),
  }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: "Saved" };
}

const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
export async function saveLogo(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const org = String(f.get("org_id"));
  const file = f.get("logo");
  if (!(file instanceof File) || !file.size) return { error: "Choose a logo file." };
  if (!LOGO_TYPES.includes(file.type)) return { error: "Use a PNG, JPG, WebP or SVG logo." };
  if (file.size > 2 * 1024 * 1024) return { error: "The logo must be under 2 MB." };
  const path = `${org}/logo-${Date.now()}.${file.type === "image/svg+xml" ? "svg" : file.type.split("/")[1]}`;
  const up = await db.storage.from("org-logos").upload(path, file, { contentType: file.type, upsert: true });
  if (up.error) return { error: up.error.message };
  const { data: old } = await db.from("organizations").select("logo_path").eq("id", org).single();
  const { error } = await db.from("organizations").update({ logo_path: path }).eq("id", org);
  if (error) return { error: error.message };
  if (old?.logo_path) await db.storage.from("org-logos").remove([old.logo_path]);
  revalidatePath("/", "layout");
  return { ok: "Logo saved. It shows in the menu and on your invoices." };
}

export async function removeLogo(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const org = String(f.get("org_id"));
  const { data: old } = await db.from("organizations").select("logo_path").eq("id", org).single();
  const { error } = await db.from("organizations").update({ logo_path: null }).eq("id", org);
  if (error) return { error: error.message };
  if (old?.logo_path) await db.storage.from("org-logos").remove([old.logo_path]);
  revalidatePath("/", "layout");
  return { ok: "Logo removed" };
}

export async function addOrgDoc(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const org = String(f.get("org_id"));
  const file = f.get("file");
  let file_path: string | null = null;
  if (file instanceof File && file.size) {
    if (!["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(file.type)) return { error: "Upload a PDF or a photo." };
    if (file.size > 10 * 1024 * 1024) return { error: "The file must be under 10 MB." };
    file_path = `${org}/${Date.now()}-${file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-60)}`;
    const up = await db.storage.from("org-docs").upload(file_path, file, { contentType: file.type });
    if (up.error) return { error: up.error.message };
  }
  const { error } = await db.from("org_documents").insert({
    org_id: org, kind: f.get("kind") || "other", title: String(f.get("title") ?? "").trim() || null, number: String(f.get("number") ?? "").trim() || null,
    issued_on: f.get("issued_on") || null, expires_on: f.get("expires_on") || null, file_path,
  });
  if (error) return { error: error.message };
  revalidatePath("/org/settings/documents");
  return { ok: "Document saved" };
}

export async function deleteOrgDoc(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const { error } = await db.from("org_documents").delete().eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  if (f.get("file_path")) await db.storage.from("org-docs").remove([String(f.get("file_path"))]);
  revalidatePath("/org/settings/documents");
  return { ok: "Removed" };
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

