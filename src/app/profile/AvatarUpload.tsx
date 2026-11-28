"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

const initials = (n: string | null) => (n ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

/** Square-crops the picture to 512 px WebP in the browser, then uploads it to the avatars bucket. */
async function toSquareWebp(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const c = document.createElement("canvas"); c.width = c.height = 512;
  c.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 512, 512);
  return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't read that picture"))), "image/webp", 0.86));
}

export default function AvatarUpload({ userId, url, name }: { userId: string; url: string | null; name: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [src, setSrc] = useState(url);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function pick(file?: File) {
    if (!file) return;
    if (!/^image\//.test(file.type)) return setMsg("Choose a photo (JPG, PNG or WebP).");
    if (file.size > 10 * 1024 * 1024) return setMsg("That photo is over 10 MB. Choose a smaller one.");
    setBusy(true); setMsg(null);
    try {
      const blob = await toSquareWebp(file);
      const db = supabaseBrowser();
      const path = `${userId}/avatar-${Date.now()}.webp`;
      const { error } = await db.storage.from("avatars").upload(path, blob, { contentType: "image/webp", upsert: true, cacheControl: "31536000" });
      if (error) throw error;
      const publicUrl = db.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      const { error: e2 } = await db.from("profiles").update({ avatar_url: publicUrl }).eq("id", userId);
      if (e2) throw e2;
      setSrc(publicUrl); router.refresh();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Upload failed"); }
    setBusy(false);
  }
  async function remove() {
    setBusy(true);
    await supabaseBrowser().from("profiles").update({ avatar_url: null }).eq("id", userId);
    setSrc(null); setBusy(false); router.refresh();
  }

  return (
    <div className="avatar-up">
      <button type="button" className="avatar-xl" onClick={() => input.current?.click()} disabled={busy} aria-label="Change profile photo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src ? <img src={src} alt="" /> : <span>{initials(name)}</span>}
        <i aria-hidden="true">{busy ? "…" : <svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>}</i>
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} />
      {src && <button type="button" className="linklike small" onClick={remove} disabled={busy}>Remove photo</button>}
      {msg && <span className="msg err" role="alert">{msg}</span>}
    </div>
  );
}
