import { NextResponse } from "next/server";
import { getMe } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { buildXlsx } from "@/lib/xlsx";

// Performance report as an Excel workbook: summary, every receipt line, materials, collectors, payouts and trips.
export async function GET(req: Request) {
  const me = await getMe();
  if (!me?.org_id) return NextResponse.json({ error: "Sign in" }, { status: 401 });
  const days = Math.min(366, Math.max(1, Number(new URL(req.url).searchParams.get("r") ?? 30)));
  const from = new Date(Date.now() - days * 864e5).toISOString();
  const db = await supabaseServer();
  const [{ data: lines }, { data: pays }, { data: trips }, { data: org }] = await Promise.all([
    db.from("collection_lines").select("weight_kg, unit_cents_per_kg, amount_cents, materials(name), collections!inner(receipt_no, posted_at, status, collectors(full_name, phone, gender, ward, kind))")
      .eq("org_id", me.org_id).gte("collections.posted_at", from).eq("collections.status", "posted").limit(50000),
    db.from("payouts").select("created_at, amount_cents, status, phone, mpesa_receipt, paid_at, collectors(full_name)").eq("org_id", me.org_id).gte("created_at", from).limit(50000),
    db.from("trips").select("code, status, origin_name, destination_name, material_summary, load_kg, planned_at, delivered_at, vehicles(reg_no)").eq("org_id", me.org_id).gte("planned_at", from).limit(5000),
    db.from("organizations").select("name, county").eq("id", me.org_id).maybeSingle(),
  ]);
  type L = { weight_kg: number; unit_cents_per_kg: number; amount_cents: number; materials: { name: string } | null;
    collections: { receipt_no: string; posted_at: string; collectors: { full_name: string; phone: string; gender: string | null; ward: string | null; kind: string } | null } };
  const ls = (lines ?? []) as unknown as L[];
  const d = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" }) : "");
  const kes = (c: number) => Math.round(Number(c)) / 100;

  const byMat = new Map<string, { kg: number; cents: number; n: number }>();
  const byCol = new Map<string, { name: string; phone: string; kind: string; ward: string; gender: string; kg: number; cents: number; n: Set<string> }>();
  for (const l of ls) {
    const m = l.materials?.name ?? "Other", v = byMat.get(m) ?? { kg: 0, cents: 0, n: 0 };
    byMat.set(m, { kg: v.kg + Number(l.weight_kg), cents: v.cents + Number(l.amount_cents), n: v.n + 1 });
    const c = l.collections.collectors, key = c?.phone ?? "unknown";
    const x = byCol.get(key) ?? { name: c?.full_name ?? "Unknown", phone: c?.phone ?? "", kind: c?.kind ?? "", ward: c?.ward ?? "", gender: c?.gender ?? "", kg: 0, cents: 0, n: new Set<string>() };
    x.kg += Number(l.weight_kg); x.cents += Number(l.amount_cents); x.n.add(l.collections.receipt_no); byCol.set(key, x);
  }
  const totKg = ls.reduce((a, l) => a + Number(l.weight_kg), 0), totC = ls.reduce((a, l) => a + Number(l.amount_cents), 0);
  const women = [...byCol.values()].filter((c) => c.gender === "female").reduce((a, c) => a + c.cents, 0);
  type P = { created_at: string; amount_cents: number; status: string; phone: string; mpesa_receipt: string | null; paid_at: string | null; collectors: { full_name: string } | null };
  type T = { code: string; status: string; origin_name: string; destination_name: string; material_summary: string | null; load_kg: number; planned_at: string; delivered_at: string | null; vehicles: { reg_no: string } | null };

  const file = buildXlsx([
    { name: "Summary", rows: [
      ["MatXchange performance report", ""],
      ["Organization", org?.name ?? me.org_name ?? ""],
      ["Period", `Last ${days} days, to ${new Date().toLocaleDateString("en-KE", { dateStyle: "medium" })}`],
      ["Material recovered (kg)", Math.round(totKg * 10) / 10],
      ["Paid to collectors (KES)", kes(totC)],
      ["Receipts", new Set(ls.map((l) => l.collections.receipt_no)).size],
      ["Collectors earning", byCol.size],
      ["Share of pay to women (%)", totC ? Math.round((100 * women) / totC) : 0],
      ["Trips delivered", ((trips ?? []) as unknown as T[]).filter((t) => t.status === "delivered").length],
      ["Generated", d(new Date().toISOString())],
    ], widths: [30, 44] },
    { name: "By material", rows: [["Material", "Kilograms", "Paid (KES)", "Average KES/kg", "Share of weight (%)", "Lines"],
      ...[...byMat.entries()].sort((a, b) => b[1].kg - a[1].kg).map(([m, v]) => [m, Math.round(v.kg * 10) / 10, kes(v.cents), v.kg ? Math.round(v.cents / v.kg) / 100 : 0, totKg ? Math.round((1000 * v.kg) / totKg) / 10 : 0, v.n])] },
    { name: "Collectors", rows: [["Name", "Phone", "Works as", "Ward", "Gender", "Receipts", "Kilograms", "Earned (KES)"],
      ...[...byCol.values()].sort((a, b) => b.cents - a.cents).map((c) => [c.name, c.phone, c.kind === "team" ? "Team" : "Independent", c.ward, c.gender, c.n.size, Math.round(c.kg * 10) / 10, kes(c.cents)])] },
    { name: "Receipt lines", rows: [["Date", "Receipt", "Collector", "Material", "Kilograms", "KES per kg", "Amount (KES)"],
      ...ls.sort((a, b) => a.collections.posted_at.localeCompare(b.collections.posted_at)).map((l) => [d(l.collections.posted_at), l.collections.receipt_no, l.collections.collectors?.full_name ?? "", l.materials?.name ?? "", Number(l.weight_kg), kes(l.unit_cents_per_kg), kes(l.amount_cents)])] },
    { name: "Payouts", rows: [["Requested", "Collector", "Phone", "Amount (KES)", "Status", "M-Pesa receipt", "Paid"],
      ...((pays ?? []) as unknown as P[]).map((p) => [d(p.created_at), p.collectors?.full_name ?? "", p.phone, kes(p.amount_cents), p.status.replace("_", " "), p.mpesa_receipt ?? "", d(p.paid_at)])] },
    { name: "Trips", rows: [["Trip", "Vehicle", "From", "To", "Material", "Load (kg)", "Status", "Planned", "Delivered"],
      ...((trips ?? []) as unknown as T[]).map((t) => [t.code, t.vehicles?.reg_no ?? "", t.origin_name, t.destination_name, t.material_summary ?? "", Number(t.load_kg), t.status.replace("_", " "), d(t.planned_at), d(t.delivered_at)])] },
  ], `${org?.name ?? "MatXchange"} performance report`);

  const name = `${(org?.name ?? "matxchange").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-report-${days}d-${new Date().toISOString().slice(0, 10)}.xlsx`;
  return new NextResponse(file as unknown as BodyInit, {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
}
