import ActionForm from "@/components/ActionForm";
import { addOrgDoc, deleteOrgDoc } from "../actions";
import { settingsContext } from "../data";

export const metadata = { title: "Documents · Settings" };

const KINDS: [string, string][] = [["incorporation", "Certificate of incorporation"], ["kra", "KRA PIN certificate"], ["tax_compliance", "Tax compliance certificate"], ["business_permit", "County business permit"], ["nema_licence", "NEMA licence"], ["insurance", "Insurance"], ["contract", "Contract"], ["other", "Other"]];

export default async function Documents() {
  const { me, db, org } = await settingsContext();
  const { data } = await db.from("org_documents").select("*").eq("org_id", me.org_id!).order("created_at", { ascending: false });
  const docs = (data ?? []) as { id: string; kind: string; title: string | null; number: string | null; issued_on: string | null; expires_on: string | null; file_path: string | null }[];
  const paths = docs.map((d) => d.file_path).filter(Boolean) as string[];
  const { data: signed } = paths.length ? await db.storage.from("org-docs").createSignedUrls(paths, 3600) : { data: [] };
  const url = new Map((signed ?? []).map((x) => [x.path, x.signedUrl] as const));
  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const d = (x: string | null) => (x ? new Date(x).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : null);
  return (
    <>
      <section className="card st-sec">
        <div className="st-h"><h2>Company documents</h2><p>Private to your organization. We remind you before licences expire.</p></div>
        <ul className="st-docs">
          {docs.map((x) => {
            const state = x.expires_on ? (x.expires_on < today ? "bad" : x.expires_on < soon ? "soon" : "ok") : "none";
            return (
              <li key={x.id}>
                <span className="st-doc-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 3h9l5 5v13H6zM14 3v6h6" /></svg></span>
                <div><b>{x.title || KINDS.find(([k]) => k === x.kind)?.[1]}</b><span>{[x.number, d(x.issued_on) && `issued ${d(x.issued_on)}`].filter(Boolean).join(" · ") || "—"}</span></div>
                {x.expires_on && <span className={`doc ${state}`}>{state === "bad" ? "Expired" : "Valid to"} {d(x.expires_on)}</span>}
                <span className="st-acts">
                  {x.file_path && url.get(x.file_path) && <a className="btn secondary sm" href={url.get(x.file_path) ?? undefined} target="_blank" rel="noreferrer">View</a>}
                  <ActionForm action={deleteOrgDoc} submit="Remove" variant="danger" confirm="Remove this document?"><input type="hidden" name="id" value={x.id} /><input type="hidden" name="file_path" value={x.file_path ?? ""} /></ActionForm>
                </span>
              </li>
            );
          })}
          {!docs.length && <li className="muted">No documents yet.</li>}
        </ul>
      </section>
      <section className="card st-sec">
        <div className="st-h"><h2>Add a document</h2></div>
        <ActionForm action={addOrgDoc} submit="Save document" className="grid-form">
          <input type="hidden" name="org_id" value={org?.id} />
          <label>Type<select name="kind" defaultValue="business_permit">{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label>Title <span className="opt">optional</span><input name="title" placeholder="e.g. Single business permit 2026" /></label>
          <label>Number <span className="opt">optional</span><input name="number" /></label>
          <label>Issued <span className="opt">optional</span><input type="date" name="issued_on" /></label>
          <label>Valid to <span className="opt">optional</span><input type="date" name="expires_on" /></label>
          <label>File (PDF or photo, under 10 MB)<input type="file" name="file" accept="application/pdf,image/*" /></label>
        </ActionForm>
      </section>
    </>
  );
}
