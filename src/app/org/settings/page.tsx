import ActionForm from "@/components/ActionForm";
import { logoUrl } from "@/lib/logo";
import { removeLogo, saveLogo, saveOrg } from "./actions";
import { COUNTIES, KIND, settingsContext } from "./data";

export const metadata = { title: "Settings" };

export default async function OrganizationSettings() {
  const { org } = await settingsContext();
  const initials = (org?.name ?? "?").split(/\s+/).slice(0, 2).map((w: string) => w[0]).join("").toUpperCase();
  return (
    <>
      <section className="card st-sec">
        <div className="st-h"><h2>Logo</h2><p>Shows in the menu, on invoices and on receipts. PNG with a clear background works best, under 2 MB.</p></div>
        <div className="st-logo">
          <span className="st-logo-box">{org?.logo_path ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={logoUrl(org.logo_path)} alt={`${org.name} logo`} /> : <b>{initials}</b>}</span>
          <ActionForm action={saveLogo} submit={org?.logo_path ? "Replace logo" : "Upload logo"} className="st-logo-form">
            <input type="hidden" name="org_id" value={org?.id} />
            <input type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" required aria-label="Logo file" />
          </ActionForm>
          {org?.logo_path && <ActionForm action={removeLogo} submit="Remove" variant="secondary"><input type="hidden" name="org_id" value={org.id} /></ActionForm>}
        </div>
      </section>

      <ActionForm action={saveOrg} submit="Save" className="st-form">
        <input type="hidden" name="id" value={org?.id} />
        <section className="card st-sec">
          <div className="st-h"><h2>Organization</h2><p>{KIND[org?.kind] ?? org?.kind}. Name, contact person and email are required.</p></div>
          <div className="grid-form">
            <label>Name<input name="name" defaultValue={org?.name} required /></label>
            <label>Contact person<input name="contact_name" defaultValue={org?.contact_name ?? ""} required placeholder="Who clients should ask for" /></label>
            <label>Email<input name="email" type="email" defaultValue={org?.email ?? ""} required /></label>
            <label>Phone <span className="opt">optional</span><input name="phone" defaultValue={org?.phone ?? ""} inputMode="tel" placeholder="0712 345 678" /></label>
            <label>Address <span className="opt">optional</span><input name="address" defaultValue={org?.address ?? ""} placeholder="Street, building, area" /></label>
            <label>County <span className="opt">optional</span><select name="county" defaultValue={org?.county ?? ""}><option value="">Choose…</option>{COUNTIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label>Website <span className="opt">optional</span><input name="website" defaultValue={org?.website ?? ""} placeholder="www.example.co.ke" /></label>
            <label>Opening hours <span className="opt">optional</span><input name="open_hours" defaultValue={org?.open_hours ?? ""} placeholder="Mon to Sat, 7 am to 6 pm" /></label>
          </div>
        </section>
        <section className="card st-sec">
          <div className="st-h"><h2>Registration and licences</h2><p>All optional. Only you and your team see these. KRA PIN and registration number print on your invoices.</p></div>
          <div className="grid-form">
            <label>Business registration no. (BRS) <span className="opt">optional</span><input name="brs_no" defaultValue={org?.brs_no ?? ""} placeholder="PVT-AB1CD2EF" /></label>
            <label>KRA PIN <span className="opt">optional</span><input name="kra_pin" defaultValue={org?.kra_pin ?? ""} placeholder="P051234567X" /></label>
            <label>County business permit no. <span className="opt">optional</span><input name="county_permit_no" defaultValue={org?.county_permit_no ?? ""} /></label>
            <label>NEMA licence no. <span className="opt">optional</span><input name="nema_licence_no" defaultValue={org?.nema_licence_no ?? ""} /></label>
            <label>NEMA licence valid to <span className="opt">optional</span><input type="date" name="nema_licence_expiry" defaultValue={org?.nema_licence_expiry ?? ""} /></label>
          </div>
          <p className="form-note">Keep copies of certificates and licences under <a href="/org/settings/documents">Documents</a>.</p>
        </section>
      </ActionForm>
    </>
  );
}
