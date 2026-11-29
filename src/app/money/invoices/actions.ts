"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/actions";

type Item = { description: string; qty: number; unit_cents: number };

export async function createInvoice(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  let items: Item[] = [];
  try { items = (JSON.parse(String(f.get("items") ?? "[]")) as Item[]).filter((i) => i.description.trim() && i.qty > 0); } catch { /* handled below */ }
  const name = String(f.get("bill_to_name") ?? "").trim();
  if (!name) return { error: "Who is this invoice for? Enter the client's name." };
  if (!items.length) return { error: "Add at least one line with a description, quantity and price." };
  const { data, error } = await db.from("client_invoices").insert({
    org_id: f.get("org_id"), client_id: f.get("client_id") || null, bill_to_name: name,
    bill_to_email: f.get("bill_to_email") || null, bill_to_phone: f.get("bill_to_phone") || null, bill_to_address: f.get("bill_to_address") || null,
    items, tax_pct: Number(f.get("tax_pct") || 0), notes: f.get("notes") || null,
    issued_on: f.get("issued_on") || undefined, due_on: f.get("due_on") || null, status: f.get("status") === "draft" ? "draft" : "sent",
    style: f.get("style") === "classic" ? "classic" : "minimal",
  }).select("id").single();
  if (error) return { error: error.message };
  revalidatePath("/money/invoices");
  redirect(`/money/invoices/${data.id}`);
}

export async function setInvoiceStatus(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const status = String(f.get("status"));
  const { error } = await db.from("client_invoices").update({ status, paid_on: status === "paid" ? new Date().toISOString().slice(0, 10) : null }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath(`/money/invoices/${f.get("id")}`); revalidatePath("/money/invoices"); revalidatePath("/money");
  return { ok: status === "paid" ? "Marked paid and added to Finances" : status === "void" ? "Invoice cancelled" : "Invoice sent" };
}

export async function setInvoiceStyle(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const { error } = await db.from("client_invoices").update({ style: f.get("style") === "classic" ? "classic" : "minimal" }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath(`/money/invoices/${f.get("id")}`);
  return {};
}
