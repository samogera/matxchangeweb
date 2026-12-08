// Public open datasets (served by /api/open-data/[dataset], described on /open-data and in docs/DATA.md).
export const DATASETS: Record<string, { fn: string; title: string; about: string; columns: string[] }> = {
  materials: {
    fn: "open_data_materials", title: "Material catalogue",
    about: "Every recyclable material MatXchange trades, its category, whether it counts for EPR, and the CO2e saved per kilogram recycled.",
    columns: ["code", "name", "category", "epr_eligible", "co2e_kg_per_kg"],
  },
  tonnage: {
    fn: "open_data_tonnage", title: "Recyclables collected by month, county and material",
    about: "Kilograms bought from collectors, per month, county and material, with the number of collections and CO2e avoided. Cells built from fewer than 3 collections are withheld. Optional ?from=YYYY-MM-DD&to=YYYY-MM-DD.",
    columns: ["month", "county", "material_code", "material", "kg", "collections", "co2e_avoided_kg"],
  },
  totals: {
    fn: "open_data_totals", title: "Impact totals",
    about: "Running totals across MatXchange: kilograms collected, collections, collectors paid, materials, counties, KES paid to collectors, CO2e avoided and the average a collector earns per month.",
    columns: ["kg", "collections", "collectors", "materials", "counties", "kes_paid", "co2e_avoided_kg", "avg_monthly_kes_per_collector", "since", "updated_at"],
  },
  "epr-certificates": {
    fn: "open_data_epr_certificates", title: "Issued EPR certificates",
    about: "Certificate number, issue date, total kilograms and the evidence hash, so anyone can check a certificate is genuine.",
    columns: ["certificate_no", "issued_at", "total_kg", "evidence_hash"],
  },
};

export type Totals = { kg: number; collections: number; collectors: number; materials: number; counties: number; kes_paid: number;
  co2e_avoided_kg: number; avg_monthly_kes_per_collector: number | null; since: string | null; updated_at: string };
