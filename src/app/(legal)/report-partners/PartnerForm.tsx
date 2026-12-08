"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { COUNTIES_AZ } from "@/lib/counties";

const TYPES: [string, string][] = [["county", "County government"], ["national_agency", "National agency (e.g. NEMA)"], ["waste_company", "Waste collection or recycling company"], ["ngo", "NGO, CBO or youth group"], ["other", "Other"]];
const WASTE = ["Plastics", "Paper & cardboard", "Metals", "Glass", "E-waste", "Organics", "Textiles", "Rubble", "Mixed"];

export default function PartnerForm() {
  const [country, setCountry] = useState("Kenya");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; err?: string } | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get("website")) return; // spam trap
    const areas = country === "Kenya" ? f.getAll("areas").map(String) : String(f.get("areas_text") ?? "").split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    if (!areas.length) return setMsg({ err: country === "Kenya" ? "Tick at least one county you cover." : "List at least one region or city you cover." });
    setBusy(true); setMsg(null);
    const { error } = await supabaseBrowser().rpc("apply_report_partner", { p: {
      org_name: f.get("org_name"), partner_type: f.get("partner_type"), country, areas,
      waste_types: f.getAll("waste_types").map(String), contact_name: f.get("contact_name"),
      contact_email: f.get("contact_email"), contact_phone: f.get("contact_phone"), message: f.get("message"),
    } });
    setBusy(false);
    if (error) return setMsg({ err: /already applied/.test(error.message) ? error.message : "That didn't send. Check the email address and try again, or write to hello@matxchange.co.ke." });
    e.currentTarget.reset();
    setMsg({ ok: "Thank you. We'll check your details and reply within 2 working days. Once approved, waste reports for your area come straight to you." });
  }

  if (msg?.ok) return <div className="msg ok" role="status">{msg.ok}</div>;
  return (
    <form className="stack" onSubmit={submit}>
      <label>Organization name<input name="org_name" required minLength={2} maxLength={160} autoComplete="organization" /></label>
      <label>What kind of organization
        <select name="partner_type" required defaultValue="">
          <option value="" disabled>Choose one</option>
          {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label>Country
        <select value={country} onChange={(e) => setCountry(e.target.value)}>
          <option>Kenya</option><option>Uganda</option><option>Tanzania</option><option>Rwanda</option><option>Ethiopia</option><option>Other</option>
        </select>
      </label>
      {country === "Kenya" ? (
        <fieldset><legend>Counties you cover</legend>
          <div className="chk-grid">{COUNTIES_AZ.map((c) => <label key={c} className="chk"><input type="checkbox" name="areas" value={c} />{c}</label>)}</div>
        </fieldset>
      ) : (
        <label>Regions or cities you cover<textarea name="areas_text" rows={2} placeholder="e.g. Kampala, Wakiso" required /></label>
      )}
      <fieldset><legend>Kinds of waste you handle (leave blank for all)</legend>
        <div className="chk-grid">{WASTE.map((t) => <label key={t} className="chk"><input type="checkbox" name="waste_types" value={t} />{t}</label>)}</div>
      </fieldset>
      <label>Contact person<input name="contact_name" required minLength={2} maxLength={120} autoComplete="name" /></label>
      <label>Work email<input name="contact_email" type="email" required autoComplete="email" /></label>
      <label>Phone (optional)<input name="contact_phone" type="tel" autoComplete="tel" /></label>
      <label>Anything we should know (optional)<textarea name="message" rows={3} maxLength={2000} placeholder="e.g. we run collection in Kasarani and Embakasi under a county contract" /></label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px" }} />
      {msg?.err && <div className="msg err" role="alert">{msg.err}</div>}
      <button className="big" disabled={busy}>{busy ? "Sending…" : "Apply to receive reports"}</button>
    </form>
  );
}
