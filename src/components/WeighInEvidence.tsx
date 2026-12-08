import { supabaseServer } from "@/lib/supabase/server";

// The weigh-in's own audit trail: photos of the load on the scale, and where the weigh-in happened.
export default async function WeighInEvidence({ collectionId }: { collectionId: string }) {
  const db = await supabaseServer();
  const { data: c } = await db.from("collections").select("photo_paths, lat, lng, accuracy_m, sites(name, lat, lng)").eq("id", collectionId).maybeSingle();
  if (!c) return null;
  const paths = (c.photo_paths ?? []) as string[];
  const { data: signed } = paths.length ? await db.storage.from("weighin-photos").createSignedUrls(paths, 3600) : { data: [] };
  const site = c.sites as unknown as { name: string; lat: number | null; lng: number | null } | null;
  const lat = c.lat ?? site?.lat, lng = c.lng ?? site?.lng;
  return (
    <section className="card no-print" style={{ marginTop: "1rem" }}>
      <div className="card-head"><h2>Weigh-in evidence</h2><span className="spacer" /><span className="muted" style={{ fontSize: ".85rem" }}>Added when the receipt was posted, can&apos;t be changed</span></div>
      <div className="pev-ph" style={{ marginBottom: ".6rem" }}>
        {((signed ?? []) as { path: string | null; signedUrl: string | null }[]).map((x, i) => x.signedUrl && (
          <a key={x.path ?? i} href={x.signedUrl} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={x.signedUrl} alt={`Load on the scale, photo ${i + 1}`} loading="lazy" />
          </a>
        ))}
        {!paths.length && <span className="muted">No photo was added to this weigh-in.</span>}
      </div>
      {lat != null && lng != null
        ? <a href={`https://www.google.com/maps?q=${lat},${lng}`} target="_blank" rel="noreferrer">
            {c.lat != null ? `Open where it was weighed${c.accuracy_m ? ` (within ${Math.round(Number(c.accuracy_m))} m)` : ""}` : `Open ${site?.name ?? "the yard"} on the map (the device didn't share its location)`}
          </a>
        : <span className="muted">No location on record.</span>}
    </section>
  );
}
