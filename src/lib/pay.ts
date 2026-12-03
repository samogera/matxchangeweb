import "server-only";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import { supabaseServer } from "@/lib/supabase/server";

export const SITE = "https://matxchange.co.ke";
export const payLink = (token: string) => `${SITE}/pay/${token}`;

/** Talks to the `paystack` edge function, which holds the secret key. Signed-in calls carry the user's session. */
export async function paystack<T = Record<string, unknown>>(body: Record<string, unknown>, signedIn = false): Promise<T & { error?: string }> {
  const headers: Record<string, string> = { "Content-Type": "application/json", apikey: SUPABASE_KEY };
  if (signedIn) {
    const db = await supabaseServer();
    const { data } = await db.auth.getSession();
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  try {
    const r = await fetch(`${SUPABASE_URL}/functions/v1/paystack`, { method: "POST", headers, body: JSON.stringify(body), cache: "no-store" });
    return (await r.json()) as T & { error?: string };
  } catch {
    return { error: "Payments couldn't be reached. Try again in a minute." } as T & { error?: string };
  }
}
