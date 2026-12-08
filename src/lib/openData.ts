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
  "epr-certificates": {
    fn: "open_data_epr_certificates", title: "Issued EPR certificates",
    about: "Certificate number, issue date, total kilograms and the evidence hash, so anyone can check a certificate is genuine.",
    columns: ["certificate_no", "issued_at", "total_kg", "evidence_hash"],
  },
};
