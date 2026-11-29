import Link from "next/link";
import ActionForm from "@/components/ActionForm";
import Plate from "@/components/Plate";
import { kg } from "@/lib/format";
import { setFleet } from "../actions";
import { settingsContext } from "../data";

export const metadata = { title: "Fleet · Settings" };

export default async function FleetSettings() {
  const { me, db, org } = await settingsContext();
  const { data: vs } = await db.from("vehicles").select("id, reg_no, kind, status, make, model, capacity_kg, driver_name, use_type").eq("org_id", me.org_id!).eq("active", true).order("reg_no");
  return (
    <>
      <section className="card st-sec">
        <div className="st-h"><h2>Fleet</h2><p>{org?.has_fleet ? "You run your own vehicles. Fleet, trips, drivers, businesses and live tracking are switched on." : "Turn this on if you run trucks, pickups, vans, tuk-tuks or company cars, to add vehicles and drivers, plan trips and track them."}</p></div>
        <ActionForm action={setFleet} submit={org?.has_fleet ? "We no longer run vehicles" : "Yes, we have vehicles"} variant={org?.has_fleet ? "secondary" : undefined}>
          <input type="hidden" name="org_id" value={me.org_id!} />
          <input type="hidden" name="has_fleet" value={org?.has_fleet ? "false" : "true"} />
        </ActionForm>
      </section>
      {org?.has_fleet && (
        <section className="card st-sec">
          <div className="st-h"><h2>Vehicles</h2><p>{(vs ?? []).length} active. Add and edit them in <Link href="/fleet">Fleet</Link>.</p></div>
          <ul className="co-veh">
            {(vs ?? []).map((v: { id: string; reg_no: string; kind: string; status: string; make: string | null; model: string | null; capacity_kg: number; driver_name: string | null; use_type: string }) => (
              <li key={v.id}>
                <Plate reg={v.reg_no} size="sm" href={`/fleet/vehicles/${v.id}`} />
                <span>{[v.make, v.model].filter(Boolean).join(" ") || v.kind}</span>
                <span className="muted">{v.use_type === "company" ? "Company use" : kg(v.capacity_kg)} · {v.driver_name ?? "no driver"}</span>
                <span className={`fx-state ${v.status}`}>{v.status === "on_trip" ? "On route" : v.status === "maintenance" ? "Maintenance" : "Available"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
