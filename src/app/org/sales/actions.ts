"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/actions";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX = 4, MB = 5;

async function current(db: Awaited<ReturnType<typeof supabaseServer>>, id: string) {
  const { data } = await db.from("batches").select("org_id, photos, description").eq("id", id).single();
  return data as { org_id: string; photos: string[]; description: string | null } | null;
}

export async function addLotPhotos(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const id = String(f.get("id"));
  const b = await current(db, id);
  if (!b) return { error: "Lot not found." };
  const files = f.getAll("photos").filter((x): x is File => x instanceof File && x.size > 0);
  const desc = String(f.get("description") ?? "");
  if (!files.length && !desc.trim()) return { error: "Choose photos or write a description." };
  if (b.photos.length + files.length > MAX) return { error: `A lot can have up to ${MAX} photos. It has ${b.photos.length}; remove some first.` };
  for (const x of files) {
    if (!TYPES.includes(x.type)) return { error: `${x.name} isn't a JPG, PNG or WebP photo.` };
    if (x.size > MB * 1024 * 1024) return { error: `${x.name} is over ${MB} MB. Take a smaller photo.` };
  }
  const added: string[] = [];
  for (const x of files) {
    const path = `${b.org_id}/${id}/${Date.now()}-${added.length}.${x.type.split("/")[1]}`;
    const { error } = await db.storage.from("lot-photos").upload(path, x, { contentType: x.type });
    if (error) return { error: `Upload failed: ${error.message}` };
    added.push(path);
  }
  const { error } = await db.rpc("set_lot_photos", { p_batch: id, p_photos: [...b.photos, ...added], p_description: desc || null });
  if (error) return { error: error.message };
  revalidatePath("/org/sales"); revalidatePath("/org/market"); revalidatePath("/buyer/market");
  return { ok: added.length ? `${added.length} photo${added.length === 1 ? "" : "s"} added` : "Description saved" };
}

export async function removeLotPhoto(_: ActionState, f: FormData): Promise<ActionState> {
  const db = await supabaseServer();
  const id = String(f.get("id")), path = String(f.get("path"));
  const b = await current(db, id);
  if (!b) return { error: "Lot not found." };
  const { error } = await db.rpc("set_lot_photos", { p_batch: id, p_photos: b.photos.filter((p) => p !== path) });
  if (error) return { error: error.message };
  await db.storage.from("lot-photos").remove([path]);
  revalidatePath("/org/sales"); revalidatePath("/org/market"); revalidatePath("/buyer/market");
  return { ok: "Photo removed" };
}
