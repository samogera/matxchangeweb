// Vehicle document status and fuel consumption helpers.
export type Fuel = { vehicle_id: string; litres: number; cost_cents: number; odometer_km: number | null; filled_at: string };

/** valid / expiring within 30 days / expired, from an expiry date. */
export function docState(d: string | null): { k: "ok" | "soon" | "bad" | "none"; label: string } {
  if (!d) return { k: "none", label: "Not recorded" };
  const days = Math.ceil((Date.parse(d) - Date.now()) / 864e5);
  const date = new Date(d).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
  if (days < 0) return { k: "bad", label: `Expired ${date}` };
  if (days <= 30) return { k: "soon", label: `Expires in ${days} day${days === 1 ? "" : "s"}` };
  return { k: "ok", label: `Valid to ${date}` };
}
/** Litres per 100 km from fill-ups with odometer readings (the first fill only sets the start). */
export function per100(logs: Fuel[]): number | null {
  const xs = logs.filter((l) => l.odometer_km != null).sort((a, b) => Number(a.odometer_km) - Number(b.odometer_km));
  if (xs.length < 2) return null;
  const dist = Number(xs[xs.length - 1].odometer_km) - Number(xs[0].odometer_km);
  return dist > 0 ? (100 * xs.slice(1).reduce((a, l) => a + Number(l.litres), 0)) / dist : null;
}
export type Trip = { id: string; vehicle_id: string; code: string; status: string; load_kg: number; destination_name: string };

