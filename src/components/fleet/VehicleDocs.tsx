import ActionForm from "@/components/ActionForm";
import { docState } from "@/lib/fleet";
import { supabaseServer } from "@/lib/supabase/server";
import { addDocument, deleteDocument } from "@/app/fleet/vehicles/actions";

export const DOC_KIND: Record<string, string> = {
  logbook: "Logbook", insurance: "Insurance", inspection: "Inspection", county_license: "County waste licence",
  nema_license: "NEMA licence", ntsa: "NTSA permit", other: "Other",
};

type Doc = { id: string; kind: string; number: string | null; issuer: string | null; issued_on: string | null; expires_on: string | null; file_path: string | null; notes: string | null; added_by_org: string | null; organizations: { name: string } | null };

/** Every document a vehicle carries, with the file, its status and an add form. Regulators see only the licence kinds. */
export default async function VehicleDocs({ orgId, vehicleId, canEdit, regulatorOrg }: { orgId: string; vehicleId: string; canEdit: boolean; regulatorOrg?: string | null }) {
  const db = await supabaseServer();
  const { data } = await db.from("vehicle_documents").select("id, kind, number, issuer, issued_on, expires_on, file_path, notes, added_by_org, organizations!vehicle_documents_added_by_org_fkey(name)")
    .eq("vehicle_id", vehicleId).order("created_at", { ascending: false });
  const docs = (data ?? []) as unknown as Doc[];
  const paths = docs.map((d) => d.file_path).filter(Boolean) as string[];
  const { data: signed } = paths.length ? await db.storage.from("vehicle-docs").createSignedUrls(paths, 3600) : { data: [] };
  const url = new Map((signed ?? []).map((s: { path: string | null; signedUrl: string }) => [s.path, s.signedUrl] as const));
  const kinds = regulatorOrg ? ["county_license", "nema_license", "inspection"] : Object.keys(DOC_KIND);
  const mayDelete = (d: Doc) => (regulatorOrg ? d.added_by_org === regulatorOrg : canEdit);
  // Newest of each kind decides the status; older ones are history.
  const newest = new Set<string>();
  const seen = new Set<string>();
  for (const d of docs) if (!seen.has(d.kind)) { seen.add(d.kind); newest.add(d.id); }

  return (
    <div className="vd">
      <ul className="vd-list">
        {docs.map((d) => {
          const st = d.expires_on ? docState(d.expires_on) : null;
          const old = !newest.has(d.id);
          return (
            <li key={d.id} className={old ? "old" : undefined}>
              <span className={`vd-ico ${d.file_path ? "file" : ""}`} aria-hidden="true">{d.file_path ? "PDF" : "—"}</span>
              <div>
                <b>{DOC_KIND[d.kind] ?? d.kind}{d.number ? ` · ${d.number}` : ""}</b>
                <span className="cell-sub">{d.issuer ?? "Issuer not set"}{d.issued_on ? ` · issued ${new Date(d.issued_on).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}` : ""}{d.organizations && d.added_by_org !== orgId ? ` · added by ${d.organizations.name}` : ""}{old ? " · replaced" : ""}</span>
              </div>
              {st ? <span className={`doc ${old ? "none" : st.k}`}>{st.label}</span> : <span className="doc none">No expiry</span>}
              {d.file_path && url.get(d.file_path) ? <a className="btn secondary sm" href={url.get(d.file_path)} target="_blank" rel="noreferrer">View</a> : <span />}
              {mayDelete(d) ? (
                <ActionForm action={deleteDocument} submit="Remove" variant="secondary" confirm="Remove this document and its file?">
                  <input type="hidden" name="id" value={d.id} /><input type="hidden" name="file_path" value={d.file_path ?? ""} /><input type="hidden" name="vehicle_id" value={vehicleId} />
                </ActionForm>
              ) : <span />}
            </li>
          );
        })}
        {!docs.length && <li className="muted">No documents yet.</li>}
      </ul>
      {(canEdit || regulatorOrg) && (
        <details className="vd-add">
          <summary className="btn">{regulatorOrg ? "Issue a licence or record an inspection" : "Add a document"}</summary>
          <ActionForm action={addDocument} submit="Save document" className="grid-form">
            <input type="hidden" name="org_id" value={orgId} /><input type="hidden" name="vehicle_id" value={vehicleId} />
            <label>Document
              <select name="kind" defaultValue={kinds[0]}>{kinds.map((k) => <option key={k} value={k}>{DOC_KIND[k]}</option>)}</select>
            </label>
            <label>Number<input name="number" placeholder="Policy, licence or certificate number" /></label>
            <label>Issued by<input name="issuer" placeholder={regulatorOrg ? "Your county or office" : "e.g. Jubilee Allianz, NTSA"} /></label>
            <label>Issued or done on<input type="date" name="issued_on" /></label>
            <label>Valid to<input type="date" name="expires_on" /></label>
            <label>File (PDF or photo, up to 10 MB)<input type="file" name="file" accept="application/pdf,image/png,image/jpeg,image/webp" /></label>
            <label className="wide">Notes<input name="notes" placeholder="Anything the fleet manager should know" /></label>
          </ActionForm>
        </details>
      )}
    </div>
  );
}
