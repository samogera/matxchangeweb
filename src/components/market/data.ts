import { SUPABASE_URL } from "@/lib/env";

export type MarketLot = {
  id: string; code: string; weight_kg: number; ask_cents_per_kg: number | null; listed_at: string | null; photos: string[]; description: string | null;
  material_id: string; material: string; material_code: string; category: string; co2e_kg_per_kg: number | null;
  seller_org_id: string; seller: string; seller_kind: string; ward: string | null; county: string | null; verified: boolean; receipts: number; collectors: number;
};
export type Filters = { q?: string; cat?: string; m?: string; county?: string; price?: string; size?: string; sort?: string; photos?: string };

export const photoUrl = (path: string) => `${SUPABASE_URL}/storage/v1/object/public/lot-photos/${path.split("/").map(encodeURIComponent).join("/")}`;

export const PRICES: [string, string, number, number][] = [["u10", "Under KES 10/kg", 0, 1000], ["10-20", "KES 10 to 20/kg", 1000, 2000], ["20-40", "KES 20 to 40/kg", 2000, 4000], ["40", "KES 40/kg and up", 4000, Infinity]];
export const SIZES: [string, string, number][] = [["500", "500 kg and up", 500], ["1000", "1 tonne and up", 1000], ["5000", "5 tonnes and up", 5000]];
export const SORTS: [string, string][] = [["new", "Newest"], ["price", "Lowest price"], ["price-desc", "Highest price"], ["weight", "Largest lots"]];

// Soft tints per category so lots without photos still read at a glance.
const TINTS: [RegExp, string, string][] = [
  [/plastic|pet|hdpe|ldpe|pp/i, "#e8f1fb", "#2d5d8f"], [/paper|card|tetra/i, "#f6efe4", "#7a5a2c"], [/glass/i, "#e7f4f1", "#2b6b5f"],
  [/metal|alu|steel|scrap|can/i, "#eef0f3", "#4a5563"], [/e-?waste|electr/i, "#efeaf6", "#5b4683"], [/organic|food/i, "#edf5e6", "#4b6b2a"],
];
export const tint = (s: string) => { const t = TINTS.find(([r]) => r.test(s)); return t ? { bg: t[1], fg: t[2] } : { bg: "#f2efeb", fg: "#5c564f" }; };

export function applyFilters(all: MarketLot[], f: Filters) {
  const price = PRICES.find((p) => p[0] === f.price), size = SIZES.find((s) => s[0] === f.size);
  let xs = all.filter((l) => (!f.cat || l.category === f.cat) && (!f.m || l.material_id === f.m) && (!f.county || l.county === f.county)
    && (!price || (l.ask_cents_per_kg != null && l.ask_cents_per_kg >= price[2] && l.ask_cents_per_kg < price[3]))
    && (!size || Number(l.weight_kg) >= size[2]) && (!f.photos || l.photos.length > 0)
    && (!f.q || `${l.material} ${l.category} ${l.seller} ${l.code} ${l.ward ?? ""} ${l.county ?? ""}`.toLowerCase().includes(f.q.toLowerCase())));
  const s = f.sort ?? "new";
  xs = [...xs].sort((a, b) => s === "price" ? Number(a.ask_cents_per_kg ?? 1e12) - Number(b.ask_cents_per_kg ?? 1e12)
    : s === "price-desc" ? Number(b.ask_cents_per_kg ?? -1) - Number(a.ask_cents_per_kg ?? -1)
    : s === "weight" ? Number(b.weight_kg) - Number(a.weight_kg) : Date.parse(b.listed_at ?? "0") - Date.parse(a.listed_at ?? "0"));
  return xs;
}

export const ago = (iso: string | null) => {
  if (!iso) return "";
  const h = Math.round((Date.now() - Date.parse(iso)) / 36e5);
  return h < 1 ? "just listed" : h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
};

// Example photos (Unsplash, free licence) for lots the seller hasn't photographed yet. Shown with an "Example photo" tag.
const U = (id: string, w = 640) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=60`;
const STOCK: Record<string, string> = {
  PET: "1595278069441-2cf29f8005a4", PETC: "1571727153934-b9e0059b7ab2", HDPE: "1576729388723-8699e1a2bb23",
  PP: "1537127070961-2205c4df49da", LDPE: "1761494907751-faf14c99f7ed", COPPER: "1640602344715-a6ef5c281037",
  ALU: "1674176508097-463b009c6004", SCRAP: "1785900976828-9d67c8b24134", EWASTE: "1717667745934-53091623e8ee",
  CARD: "1764529310915-f73129d29c22", WHITE: "1558047454-117667853aea", TETRA: "1781243680823-aae6c7f1ff12",
  GLASS: "1481761289552-381112059e05",
};
const STOCK_BY_CATEGORY: [RegExp, string][] = [
  [/plastic/i, STOCK.PET], [/metal|scrap/i, STOCK.SCRAP], [/paper|card/i, STOCK.CARD], [/glass/i, STOCK.GLASS], [/e-?waste|electronic/i, STOCK.EWASTE],
];
export function stockPhoto(code: string, category: string, w?: number): string | null {
  const id = STOCK[code?.toUpperCase()] ?? STOCK_BY_CATEGORY.find(([re]) => re.test(category ?? ""))?.[1];
  return id ? U(id, w) : null;
}
