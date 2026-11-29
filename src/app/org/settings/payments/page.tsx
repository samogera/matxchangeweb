import ActionForm from "@/components/ActionForm";
import { kes } from "@/lib/format";
import { savePayments } from "../actions";
import { settingsContext } from "../data";

export const metadata = { title: "Payments · Settings" };

export default async function Payments() {
  const { org, db, me } = await settingsContext();
  const { data: pms } = await db.from("payment_methods").select("kind, label, provider, last4, shortcode, is_default").eq("org_id", me.org_id!).eq("active", true);
  return (
    <>
      <section className="card st-sec">
        <div className="st-h"><h2>Paying collectors</h2><p>M-Pesa payouts are {org?.payouts_enabled ? <b className="st-on">switched on</b> : <b className="st-off">off until MatXchange activates your B2C shortcode</b>}.</p></div>
        <ActionForm action={savePayments} submit="Save limit" className="grid-form">
          <input type="hidden" name="org_id" value={org?.id} />
          <label>Pay automatically up to (KES)<input name="limit" inputMode="numeric" defaultValue={(org?.payout_auto_limit_cents ?? 0) / 100} /></label>
          <p className="form-note">Receipts up to {kes(org?.payout_auto_limit_cents)} are paid the moment they are posted. Bigger ones wait for finance to approve under Payouts.</p>
        </ActionForm>
      </section>
      <section className="card st-sec">
        <div className="st-h"><h2>Accounts you pay from and get paid into</h2><p>Shown on invoices you send under How to pay. Add or change them in the <a href="/finance">Wallet</a>.</p></div>
        <ul className="st-list">
          {(pms ?? []).map((p: { kind: string; label: string; provider: string | null; last4: string | null; shortcode: string | null; is_default: boolean }, i: number) => (
            <li key={i}><b>{p.label}</b><span>{p.kind === "mpesa" ? `M-Pesa${p.shortcode ? ` ${p.shortcode}` : ""}` : `${p.provider ?? p.kind}${p.last4 ? ` ending ${p.last4}` : ""}`}{p.is_default ? " · default" : ""}</span></li>
          ))}
          {!(pms ?? []).length && <li className="muted">None yet.</li>}
        </ul>
      </section>
    </>
  );
}
