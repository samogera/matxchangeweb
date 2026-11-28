"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "./supabase/server";

export type ActionState = { error?: string; ok?: string } | null;

export async function signOut() {
  const db = await supabaseServer();
  await db.auth.signOut();
  redirect("/login");
}

/** Call a database function and turn its error into a message for the form. */
export async function rpc(fn: string, args: Record<string, unknown>, okMessage: string, path: string): Promise<ActionState> {
  const db = await supabaseServer();
  const { error } = await db.rpc(fn, args);
  if (error) return { error: error.message };
  revalidatePath(path);
  return { ok: okMessage };
}
