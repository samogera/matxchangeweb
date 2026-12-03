// Turns raw audit rows into plain sentences, the way Frappe's activity feed reads.

type Row = Record<string, unknown> | null;

export const DOCS: Record<string, { one: string; ref: string[]; href?: (id: string) => string }> = {
  collections: { one: "weigh-in", ref: ["receipt_no"], href: (id) => `/yard/receipts/${id}` },
  collection_lines: { one: "weigh-in line", ref: ["weight_kg"] },
  stock_movements: { one: "stock movement", ref: ["qty_kg"] },
  payouts: { one: "payout", ref: ["reference", "amount_cents"] },
  batches: { one: "batch", ref: ["code"] },
  price_list_items: { one: "buying price", ref: ["price_cents"] },
  collectors: { one: "collector", ref: ["full_name"] },
  profiles: { one: "team member", ref: ["full_name"] },
  vehicles: { one: "vehicle", ref: ["reg_no"], href: (id) => `/fleet/vehicles/${id}` },
  trips: { one: "trip", ref: ["code"], href: (id) => `/fleet/trips/${id}` },
  pickups: { one: "pickup", ref: ["code"] },
  payment_methods: { one: "payment method", ref: ["label", "provider"] },
  waste_reports: { one: "waste report", ref: ["code", "category"] },
  sales_orders: { one: "sales order", ref: ["order_no"] },
  invoices: { one: "invoice", ref: ["invoice_no"] },
  epr_credits: { one: "EPR credit", ref: ["serial", "code"] },
};

const SKIP = /(^id$|_id$|^created_at$|^updated_at$|hash|^search|_tsv$|^meta$|^raw)/;

const LABEL: Record<string, string> = {
  qty_kg: "Quantity", weight_kg: "Weight", verified_kg: "Verified weight", total_kg: "Total weight", load_kg: "Load",
  amount_cents: "Amount", total_cents: "Total", price_cents: "Price", revenue_cents: "Revenue",
  reg_no: "Registration", full_name: "Name", receipt_no: "Receipt", last_lat: "Latitude", last_lng: "Longitude",
  last_speed_kmh: "Speed", last_ping_at: "Last seen", fuel_level_pct: "Fuel level",
};
export const label = (k: string) =>
  LABEL[k] ?? (k.replace(/_(cents|kg|at|pct|kmh)$/, "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()));

const date = (v: string) => new Date(v).toLocaleString("en-KE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" });

export function show(k: string, v: unknown): string {
  if (v == null || v === "") return "empty";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (k.endsWith("_cents")) return `KES ${(Number(v) / 100).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
  if (k.endsWith("_kg")) return `${Number(v).toLocaleString("en-KE", { maximumFractionDigits: 1 })} kg`;
  if (k.endsWith("_pct")) return `${Math.round(Number(v))}%`;
  if (k.endsWith("_kmh")) return `${Math.round(Number(v))} km/h`;
  if (typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v)) return date(v);
  if (typeof v === "string") return v.length > 80 ? v.slice(0, 77) + "…" : v.replace(/_/g, " ");
  if (typeof v === "number") return v.toLocaleString("en-KE");
  return Array.isArray(v) ? `${v.length} items` : "updated";
}

export function changes(oldRow: Row, newRow: Row) {
  if (!oldRow || !newRow) return [];
  return Object.keys(newRow)
    .filter((k) => !SKIP.test(k) && JSON.stringify(oldRow[k]) !== JSON.stringify(newRow[k]))
    .map((k) => ({ field: label(k), from: show(k, oldRow[k]), to: show(k, newRow[k]) }));
}

export function details(row: Row) {
  if (!row) return [];
  return Object.entries(row)
    .filter(([k, v]) => !SKIP.test(k) && v != null && v !== "" && typeof v !== "object")
    .slice(0, 10)
    .map(([k, v]) => ({ field: label(k), to: show(k, v) }));
}

export function ref(table: string, row: Row) {
  const d = DOCS[table];
  const r = row ?? {};
  const k = d?.ref.find((x) => r[x] != null && r[x] !== "");
  return k ? show(k, r[k]) : "";
}

export function sentence(table: string, action: string, oldRow: Row, newRow: Row) {
  const doc = DOCS[table]?.one ?? table.replace(/_/g, " ").replace(/s$/, "");
  if (action === "INSERT") return { verb: "created", doc };
  if (action === "DELETE") return { verb: "deleted", doc };
  const st = oldRow && newRow && oldRow.status !== newRow.status && newRow.status != null ? String(newRow.status).replace(/_/g, " ") : null;
  if (st) return { verb: `marked`, doc, tail: `as ${st}` };
  return { verb: "updated", doc };
}
