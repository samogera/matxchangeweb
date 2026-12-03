"use server";
import { redirect } from "next/navigation";
import { paystack, SITE } from "@/lib/pay";
import type { ActionState } from "@/lib/actions";

async function go(body: Record<string, unknown>, signedIn: boolean): Promise<ActionState> {
  const r = await paystack<{ url?: string }>(body, signedIn);
  if (!r.url) return { error: r.error ?? "Couldn't start the payment. Try again." };
  redirect(r.url);
}

/** Public pay link: client invoice or plan invoice. */
export async function payByLink(_: ActionState, f: FormData): Promise<ActionState> {
  const token = String(f.get("token") ?? "");
  return go({ action: "init", purpose: String(f.get("kind")) === "plan" ? "plan" : "client_invoice", token, email: f.get("email") || undefined, callback_url: `${SITE}/pay/done?t=${token}` }, false);
}

/** A buyer pays a marketplace invoice. */
export async function payOrderInvoice(_: ActionState, f: FormData): Promise<ActionState> {
  return go({ action: "init", purpose: "order_invoice", target_id: f.get("id"), callback_url: `${SITE}/pay/done?to=/buyer/orders` }, true);
}

/** Admin or finance adds money to the payout float. */
export async function topUpByPaystack(_: ActionState, f: FormData): Promise<ActionState> {
  const kes = Number(String(f.get("amount") ?? "").replace(/[,\s]/g, ""));
  if (!(kes >= 100)) return { error: "Enter at least KES 100." };
  return go({ action: "init", purpose: "wallet_topup", amount_kes: kes, callback_url: `${SITE}/pay/done?to=/finance` }, true);
}
