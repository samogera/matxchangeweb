import { supabaseServer } from "@/lib/supabase/server";

type P = { id: string; material_text: string | null; est_kg: number; location_name: string | null; lat: number | null; lng: number | null; accuracy_m: number | null; photo_paths: string[]; collected_at: string | null; created_at: string };

// Where the material on a receipt was picked up: the collector's own photos and phone location, for the audit trail.
export default async function PickupEvidence({ collectionId }: { collectionId: string }) {
  const db = await supabaseServer();
  const { data } = await db.from("pickups").select("id, material_text, est_kg, location_name, lat, lng, accuracy_m, photo_paths, collected_at, created_at").eq("collection_id", collectionId).order("created_at");
  const rows = (data ?? []) as P[];
  if (!rows.length) return null;
  const paths = rows.flatMap((r) => r.photo_paths ?? []);
  const { data: signed } = paths.length ? await db.storage.from("pickup-photos").createSignedUrls(paths, 3600) : { data: [] };
  const url = new Map<string, string>();
  for (const x of (signed ?? []) as { path: string | null; signedUrl: string | null }[]) if (x.path && x.signedUrl) url.set(x.path, x.signedUrl);
  const at = (iso: string) => new Date(iso).toLocaleString("en-KE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" });
  return (
    <section className="card no-print" style={{ marginTop: "1rem" }}>
      <div className="card-head"><h2>Where it was collected</h2><span className="spacer" /><span className="muted" style={{ fontSize: ".85rem" }}>Logged by the collector on their phone</span></div>
      <ul className="pev">
        {rows.map((r) => (
          <li key={r.id}>
            <div className="pev-txt">
              <b>{r.material_text ?? "Material"} · about {Number(r.est_kg).toLocaleString("en-KE")} kg</b>
              <span className="muted">{at(r.collected_at ?? r.created_at)}{r.location_name ? ` · ${r.location_name}` : ""}</span>
              {r.lat != null && r.lng != null
                ? <a href={`https://www.google.com/maps?q=${r.lat},${r.lng}`} target="_blank" rel="noreferrer">Open the pickup location{r.accuracy_m ? ` (within ${Math.round(Number(r.accuracy_m))} m)` : ""}</a>
                : <span className="muted">No location was shared</span>}
            </div>
            {(r.photo_paths ?? []).length > 0 && (
              <div className="pev-ph">
                {r.photo_paths.map((p, i) => url.get(p) && (
                  <a key={p} href={url.get(p)} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url.get(p)} alt={`Pickup photo ${i + 1}`} loading="lazy" />
                  </a>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
