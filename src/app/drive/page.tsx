import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg, when } from "@/lib/format";
import Greeting from "@/components/Greeting";
import Truck from "@/components/Truck";
import TripProgress from "@/components/TripProgress";
import Status from "@/components/Status";
import DriverConsole from "./DriverConsole";

export const metadata = { title: "My trip" };

export default async function Drive() {
  const me = await requirePortal("/drive");
  const db = await supabaseServer();
  const { data: vehicle } = await db.from("vehicles").select("*").eq("driver_user_id", me.id).eq("active", true).limit(1).maybeSingle();
  const { data: trips } = vehicle
    ? await db.from("trips").select("*").eq("vehicle_id", vehicle.id).order("planned_at", { ascending: false }).limit(15)
    : { data: [] };
  const list = (trips ?? []) as { id: string; code: string; status: string; origin_name: string; destination_name: string; load_kg: number; material_summary: string | null; planned_at: string; delivered_at: string | null }[];
  const current = list.find((t) => ["planned", "loading", "in_transit", "arrived"].includes(t.status));
  const done = list.filter((t) => t.status === "delivered");

  return (
    <>
      <Greeting name={me.full_name} description={vehicle ? `You're driving ${vehicle.reg_no}.` : "No vehicle is assigned to you yet. Ask your yard admin."} />
      {vehicle && (
        <div className="split">
          <section className="card">
            {current ? (
              <>
                <div className="row"><h2 style={{ margin: 0 }}>{current.code}</h2><span className="spacer" /><Status s={current.status} /></div>
                <p className="muted" style={{ margin: ".3rem 0 0" }}>{current.material_summary ?? "Load"} · {kg(current.load_kg)}</p>
                <div style={{ margin: "1rem 0" }}><Truck pct={(100 * Number(current.load_kg)) / Number(vehicle.capacity_kg)} kind={vehicle.kind} /></div>
                <TripProgress status={current.status} from={current.origin_name} to={current.destination_name} />
              </>
            ) : (
              <>
                <h2 style={{ marginTop: 0 }}>No trip right now</h2>
                <p className="muted">When the yard plans a trip for {vehicle.reg_no}, it appears here.</p>
              </>
            )}
            <DriverConsole tripId={current?.id ?? null} status={current?.status ?? null} />
          </section>
          <section className="card">
            <h2 style={{ marginTop: 0 }}>Delivered</h2>
            <ol className="timeline">
              {done.map((t) => (
                <li key={t.id}><span className="t">{t.code} to {t.destination_name}</span><time>{kg(t.load_kg)} · {when(t.delivered_at)}</time></li>
              ))}
              {!done.length && <li><span className="muted">Your delivered trips will show here.</span></li>}
            </ol>
          </section>
        </div>
      )}
    </>
  );
}
