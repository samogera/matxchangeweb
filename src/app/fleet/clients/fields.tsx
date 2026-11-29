import LocationPicker from "@/components/LocationPicker";

export const KINDS: [string, string][] = [["apartment", "Apartments"], ["estate", "Estate"], ["hotel", "Hotel"], ["restaurant", "Restaurant"], ["office", "Office"], ["school", "School"],
  ["hospital", "Hospital"], ["mall", "Mall"], ["market", "Market"], ["factory", "Factory"], ["business", "Business"], ["church", "Church"], ["mosque", "Mosque"], ["temple", "Temple"], ["other", "Other"]];
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WASTE = ["PET bottles", "HDPE", "Cardboard", "White office paper", "Glass bottles", "Aluminium cans", "Mixed", "Organic", "E-waste"];
export const PERIOD: Record<string, string> = { per_pickup: "per pickup", weekly: "a week", monthly: "a month" };

export type C = { id: string; name: string; kind: string; contact_name: string | null; contact_phone: string | null; address: string | null; ward: string | null; lat: number | null; lng: number | null;
  pickup_days: string[]; waste_types: string[]; fee_cents: number | null; fee_period: string; est_kg_per_pickup: number | null; notes: string | null; email: string | null; created_at: string };

export function ClientFields({ c }: { c?: C }) {
return (
  <>
    <label>Business or building<input name="name" defaultValue={c?.name} placeholder="e.g. Garden Estate Apartments" required /></label>
    <label>Type<select name="kind" defaultValue={c?.kind ?? "apartment"}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
    <label>Contact person<input name="contact_name" defaultValue={c?.contact_name ?? ""} placeholder="Caretaker or manager" /></label>
    <label>Contact phone<input name="contact_phone" defaultValue={c?.contact_phone ?? ""} inputMode="tel" placeholder="0712 345 678" /></label>
    <label>Email for invoices <span className="opt">optional</span><input name="email" type="email" defaultValue={c?.email ?? ""} /></label>
    <label>Address or directions<input name="address" defaultValue={c?.address ?? ""} /></label>
    <label>Ward<input name="ward" defaultValue={c?.ward ?? ""} /></label>
    <LocationPicker lat={c?.lat} lng={c?.lng} height={220} />
    <fieldset className="chips-field"><legend>Pickup days</legend>
      {DAYS.map((d) => <label key={d} className="chip-ck"><input type="checkbox" name="days" value={d} defaultChecked={c?.pickup_days.includes(d)} /><span>{d}</span></label>)}
    </fieldset>
    <fieldset className="chips-field"><legend>What they give</legend>
      {WASTE.map((w) => <label key={w} className="chip-ck"><input type="checkbox" name="waste" value={w} defaultChecked={c?.waste_types.includes(w)} /><span>{w}</span></label>)}
    </fieldset>
    <label>Fee they pay you (KES)<input name="fee" inputMode="decimal" defaultValue={c?.fee_cents ? c.fee_cents / 100 : ""} placeholder="0 if free" /></label>
    <label>Charged<select name="fee_period" defaultValue={c?.fee_period ?? "monthly"}><option value="monthly">Monthly</option><option value="weekly">Weekly</option><option value="per_pickup">Per pickup</option></select></label>
    <label>Usual kg per pickup<input name="kg" inputMode="decimal" defaultValue={c?.est_kg_per_pickup ?? ""} /></label>
    <label className="wide">Notes for drivers<input name="notes" defaultValue={c?.notes ?? ""} placeholder="Gate code, where the bins are, who signs" /></label>
  </>
);
}

/** What a client pays in an average month. */
export const monthlyFee = (c: Pick<C, "fee_cents" | "fee_period" | "pickup_days">) =>
  !c.fee_cents ? 0 : c.fee_period === "monthly" ? c.fee_cents : c.fee_period === "weekly" ? c.fee_cents * 4.33 : c.fee_cents * c.pickup_days.length * 4.33;
