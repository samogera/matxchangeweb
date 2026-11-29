import { requirePortal } from "@/lib/session";
import { currentSite, pricedMaterials } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import WeighIn from "./WeighIn";

export default async function YardPage() {
  const me = await requirePortal("/yard");
  const site = await currentSite(me.org_id!, me.site_id);
  if (!site) return <div className="card">No site yet. An org admin needs to add a yard under Org → Sites.</div>;

  const db = await supabaseServer();
  const [materials, { data: scales }] = await Promise.all([
    pricedMaterials(me.org_id!),
    db.from("scales").select("id, name").eq("site_id", site.id).eq("active", true).order("name"),
  ]);

  return (
    <>
      <h1>Weigh-in at {site.name}</h1>
      <WeighIn orgName={me.org_name ?? "Yard"} siteName={site.name} orgId={me.org_id!} siteId={site.id} materials={materials.filter((m) => m.buy_cents_per_kg != null)} scales={scales ?? []} />
    </>
  );
}
