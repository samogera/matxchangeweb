import Link from "next/link";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import LiveMap, { type MapPlace } from "@/components/LiveMap";

export const metadata = { title: "Network map" };

type Site = { lat: number; lng: number; name: string; org: string; kind: string; collectors: number };
type Rep = { lat: number; lng: number; ref: string; kind: string; status: string };

export default async function NetworkMap() {
  const me = await requireMe();
  // The network map is for MatXchange admins and regulators; everyone else sees their own organization page.
  if (me.role !== "super_admin" && me.role !== "regulator") redirect(me.role === "collector" ? "/me/sell" : "/company");
  const db = await supabaseServer();
  const { data } = await db.rpc("network_map");
  const m = (data ?? { sites: [], collectors: [], reports: [] }) as { sites: Site[]; collectors: [number, number, string][]; reports: Rep[] };
  const places: MapPlace[] = [
    ...m.sites.map((s) => ({ lat: Number(s.lat), lng: Number(s.lng), kind: (s.kind === "recycler" ? "recycler" : "yard") as MapPlace["kind"],
      label: `${s.org}, ${s.name}${s.kind !== "recycler" ? ` · ${s.collectors} collectors` : ""}` })),
    ...m.reports.map((r) => ({ lat: Number(r.lat), lng: Number(r.lng), kind: "report" as const, label: `${r.ref}: ${r.kind.replace("_", " ")}` })),
  ];
  const dots = m.collectors.map(([lat, lng]) => [Number(lat), Number(lng)] as [number, number]);
  const yards = m.sites.filter((s) => s.kind !== "recycler");
  const recyclers = m.sites.filter((s) => s.kind === "recycler");
  const everyone = ["super_admin", "regulator"].includes(me.role);

  return (
    <>
      <PageHeader title="Network map" description={everyone ? "Every yard, recycler and collector on MatXchange, and open waste reports." : "Yards and recyclers on MatXchange, and where your collectors work from."}>
        <Link className="btn accent" href="/reports/new">Report waste</Link>
      </PageHeader>
      <div className="grid">
        <Kpi lead label="Yards & aggregators" value={yards.length} hint={`${yards.reduce((a, s) => a + Number(s.collectors), 0)} registered collectors`} />
        <Kpi label="Recyclers" value={recyclers.length} />
        <Kpi label="Collectors on the map" value={dots.length} hint="shared their location at registration" />
        <Kpi label="Open reports" value={m.reports.length} />
      </div>
      <section className="card">
        <LiveMap places={places} dots={dots} height={620} live={false} />
        <div className="row" style={{ marginTop: ".8rem", fontSize: "var(--step--1)" }}>
          <span className="method-tag"><span className="map-place yard" style={{ display: "inline-block" }} /> Yard</span>
          <span className="method-tag"><span className="map-place recycler" style={{ display: "inline-block" }} /> Recycler</span>
          <span className="method-tag"><span className="map-place report" style={{ display: "inline-block" }} /> Open report</span>
          <span className="method-tag"><span style={{ width: 9, height: 9, borderRadius: "50%", background: "#c77a35", display: "inline-block" }} /> Collector</span>
          <span className="spacer" />
          <span className="muted">Collector points are rounded to about 100 m and carry no names.</span>
        </div>
      </section>
    </>
  );
}
