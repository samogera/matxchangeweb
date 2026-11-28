import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { kg } from "@/lib/format";

/** Collector → aggregator → truck → recycler → producer, with live numbers for the last 30 days. */
export default async function ValueChain() {
  const db = await supabaseServer();
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const sum = (rows: Record<string, unknown>[] | null, k: string) => (rows ?? []).reduce((a, r) => a + Number(r[k] ?? 0), 0);
  const [collectors, pickups, orgs, weighed, vehicles, moving, delivered, credits] = await Promise.all([
    db.from("collectors").select("id", { count: "exact", head: true }).eq("active", true),
    db.from("pickups").select("est_kg").gte("collected_at", since).neq("status", "cancelled").limit(10000),
    db.from("organizations").select("kind"),
    db.from("collections").select("total_kg").eq("status", "posted").gte("posted_at", since).limit(20000),
    db.from("vehicles").select("status").eq("active", true),
    db.from("trips").select("load_kg").eq("status", "in_transit"),
    db.from("trips").select("load_kg").eq("status", "delivered").gte("delivered_at", since),
    db.from("epr_credits").select("kg, status").limit(20000),
  ]);
  const kinds = (orgs.data ?? []).reduce<Record<string, number>>((a, o: { kind: string }) => ({ ...a, [o.kind]: (a[o.kind] ?? 0) + 1 }), {});
  const vs = (vehicles.data ?? []) as { status: string }[];
  const steps = [
    { k: "collect", title: "Collectors", who: `${collectors.count ?? 0} registered`, big: kg(sum(pickups.data, "est_kg")), small: "logged on the phone", href: "/admin/collectors" },
    { k: "aggregate", title: "Yards & aggregators", who: `${(kinds.yard ?? 0) + (kinds.aggregator ?? 0)} sites`, big: kg(sum(weighed.data, "total_kg")), small: "weighed and paid", href: "/admin/orgs?k=yard" },
    { k: "move", title: "Trucks", who: `${vs.filter((v) => v.status === "on_trip").length} of ${vs.length} on the road`, big: kg(sum(moving.data, "load_kg")), small: "moving right now", href: "/admin/fleet" },
    { k: "recycle", title: "Recyclers", who: `${kinds.recycler ?? 0} recyclers`, big: kg(sum(delivered.data, "load_kg")), small: "delivered to the gate", href: "/admin/orgs?k=recycler" },
    { k: "certify", title: "Producers", who: `${(kinds.producer ?? 0) + (kinds.pro ?? 0)} producers & PROs`, big: kg(sum((credits.data ?? []).filter((c: { status: string }) => c.status !== "available"), "kg")), small: "EPR credits bought", href: "/admin/epr" },
  ];
  return (
    <section className="chain" aria-label="Value chain, last 30 days">
      {steps.map((s, i) => (
        <Link key={s.k} href={s.href} className={`chain-step ${s.k}`}>
          <span className="chain-n">{i + 1}</span>
          <span className="chain-title">{s.title}</span>
          <b>{s.big}</b>
          <span className="chain-small">{s.small}</span>
          <span className="chain-who">{s.who}</span>
        </Link>
      ))}
    </section>
  );
}
