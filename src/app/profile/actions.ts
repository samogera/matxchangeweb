"use server";
import { supabaseServer } from "@/lib/supabase/server";

export async function deleteAccount(confirm: string): Promise<{ error?: string }> {
  const db = await supabaseServer();
  const { error } = await db.rpc("delete_my_account", { confirm });
  if (error) return { error: error.message };
  await db.auth.signOut();
  return {};
}
