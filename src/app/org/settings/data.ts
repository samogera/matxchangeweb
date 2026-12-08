import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";

export const KIND: Record<string, string> = { yard: "Recovery yard", aggregator: "Aggregator", recycler: "Recycler", producer: "Producer or PRO", county: "County government", waste_partner: "Waste partner", regulator: "Regulator" };
export const COUNTIES = ["Nairobi", "Kiambu", "Machakos", "Kajiado", "Mombasa", "Kisumu", "Nakuru", "Uasin Gishu", "Kilifi", "Kwale", "Nyeri", "Murang'a", "Meru", "Embu", "Kakamega", "Bungoma", "Kericho", "Kisii", "Laikipia", "Narok", "Other"];
export const ROLES = ["org_admin", "yard_operator", "fleet_manager", "finance", "auditor", "driver"];
export const ROLE: Record<string, [string, string]> = {
  org_admin: ["Admin", "Everything, including team, prices and settings"], yard_operator: ["Yard operator", "Weigh-ins, receipts and collectors"],
  fleet_manager: ["Fleet manager", "Vehicles, drivers, trips and businesses"], finance: ["Finance", "Payouts, invoices and finances"],
  auditor: ["Auditor", "Reads everything, changes nothing"], driver: ["Driver", "Their vehicle and trips"],
};

export async function settingsContext() {
  const me = await requirePortal("/org");
  const db = await supabaseServer();
  const [{ data: org }, { data: sites }] = await Promise.all([
    db.from("organizations").select("*").eq("id", me.org_id!).single(),
    db.from("sites").select("id, name, county, ward, lat, lng, active").eq("org_id", me.org_id!).order("created_at"),
  ]);
  return { me, db, org, sites: (sites ?? []) as { id: string; name: string; county: string | null; ward: string | null; lat: number | null; lng: number | null; active: boolean }[] };
}
