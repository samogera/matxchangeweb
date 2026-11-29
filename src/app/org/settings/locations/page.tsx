import ActionForm from "@/components/ActionForm";
import LocationPicker from "@/components/LocationPicker";
import { saveSite } from "../actions";
import { settingsContext } from "../data";

export const metadata = { title: "Locations · Settings" };

export default async function Locations() {
  const { org, sites } = await settingsContext();
  return (
    <>
      {sites.filter((s) => s.active).map((s) => (
        <section key={s.id} className="card st-sec">
          <div className="st-h"><h2>{s.name}</h2><p>{[s.ward, s.county].filter(Boolean).join(", ") || "No ward set"}</p></div>
          <ActionForm action={saveSite} submit="Save location" className="grid-form">
            <input type="hidden" name="id" value={s.id} />
            <label>Site name<input name="name" defaultValue={s.name} /></label>
            <label>Ward<input name="ward" defaultValue={s.ward ?? ""} /></label>
            <label>County<input name="county" defaultValue={s.county ?? org?.county ?? ""} /></label>
            <LocationPicker lat={s.lat} lng={s.lng} required />
          </ActionForm>
        </section>
      ))}
      <section className="card st-sec">
        <div className="st-h"><h2>Add a location</h2><p>Another yard, hub or plant. Search the place, use your location or tap the map.</p></div>
        <ActionForm action={saveSite} submit="Add location" className="grid-form">
          <input type="hidden" name="org_id" value={org?.id} />
          <label>Site name<input name="name" placeholder="e.g. Dandora hub" required /></label>
          <label>Ward<input name="ward" /></label>
          <label>County<input name="county" defaultValue={org?.county ?? ""} /></label>
          <LocationPicker required />
        </ActionForm>
      </section>
    </>
  );
}
