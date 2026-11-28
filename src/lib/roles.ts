/** The roles people pick at sign-up or on the welcome screen. Keys match the `signup_as` / request_access values in the database. */
export const ROLE_CHOICES: { key: string; label: string; blurb: string; needsOrg: boolean; orgLabel?: string; orgPlaceholder?: string; after: string }[] = [
  { key: "collector", label: "Collector", blurb: "I collect and sell recyclables", needsOrg: false, after: "You can start straight away. Yards pay you on M-Pesa when they weigh your material." },
  { key: "yard", label: "Yard or aggregator", blurb: "I run a yard or buy from collectors", needsOrg: true, orgLabel: "Yard or company name", orgPlaceholder: "e.g. Kariobangi Recovery Yard", after: "We'll check your yard and switch on weighing, payouts, stock and fleet." },
  { key: "recycler", label: "Recycler", blurb: "I buy sorted material to process", needsOrg: true, orgLabel: "Company name", orgPlaceholder: "e.g. Nairobi PET Recyclers", after: "We'll check your company and open the marketplace and live deliveries." },
  { key: "producer", label: "Producer or PRO", blurb: "I need EPR credits and impact data", needsOrg: true, orgLabel: "Company or PRO name", after: "We'll check your company and open EPR credits and impact reports." },
  { key: "regulator", label: "County or NEMA", blurb: "I oversee waste in my area", needsOrg: true, orgLabel: "County or office", orgPlaceholder: "e.g. Nairobi City County, Environment", after: "We verify every regulator account before it can see reports and the network map." },
  { key: "fleet_manager", label: "Fleet manager", blurb: "I run trucks and drivers for a yard or recycler", needsOrg: true, orgLabel: "Which company's fleet?", orgPlaceholder: "e.g. Kariobangi Recovery Yard", after: "Your company admin can also add you directly. Once linked, you'll see every truck and driver live." },
  { key: "driver", label: "Driver", blurb: "I drive a truck for a yard or recycler", needsOrg: true, orgLabel: "Who do you drive for?", after: "Your yard can also add you directly. Once linked, you'll get the driver app." },
];

/** Small line icons for the role cards (24×24 paths). */
export const ROLE_ICON: Record<string, string> = {
  collector: "M8 7V5a4 4 0 0 1 8 0v2M5 7h14l-1.4 12.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8z",
  yard: "M3 21V9l9-5 9 5v12M7 21v-6h10v6M8 11h2M14 11h2",
  recycler: "M7 7a5 5 0 0 1 9.3-1.5L18 4v5h-5l1.8-1.8A3 3 0 0 0 9 8M17 17a5 5 0 0 1-9.3 1.5L6 20v-5h5l-1.8 1.8A3 3 0 0 0 15 16",
  producer: "M12 3l7 4v6c0 4-3 6.5-7 8-4-1.5-7-4-7-8V7zM9.5 12l1.8 1.8L15 10",
  regulator: "M4 10h16M6 10v8M10 10v8M14 10v8M18 10v8M3 20h18M12 3l9 5H3z",
  fleet_manager: "M12 21s-6-5.4-6-10a6 6 0 0 1 12 0c0 4.6-6 10-6 10zM12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
  driver: "M2 7h11v8H2zM13 10h4.5l3.5 3.5V15h-8M6 18a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 6 18M17 18a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6",
};

/** Longer explanations for the help centre. */
export const ROLE_GUIDE: Record<string, { who: string; get: string[]; need: string; approval: string }> = {
  collector: { who: "Waste pickers and anyone who collects recyclables to sell.", get: ["Get paid on M-Pesa or by bank the moment a yard weighs your material", "Log pickups from your phone and build a verified earnings record", "See every receipt from every yard you sell to"], need: "A phone number. Email is optional.", approval: "Instant. You can start right away." },
  yard: { who: "Scrap yards, aggregation centres and buy-back points that buy from collectors.", get: ["Weigh-ins with receipts, including offline", "Pay collectors on M-Pesa with two-person approval", "Stock, batches, sales to recyclers and live truck tracking"], need: "Your yard or company name, and who will run the account.", approval: "We check your yard, usually within one working day." },
  recycler: { who: "Recyclers and manufacturers that buy sorted material.", get: ["Bid on verified batches with a full source trail", "Follow every inbound truck to your gate", "Invoices and delivery confirmation in one place"], need: "Your company name.", approval: "We check your company, usually within one working day." },
  producer: { who: "Brands, importers and Producer Responsibility Organisations (PROs) with EPR obligations.", get: ["Buy EPR credits backed by weighed, delivered tonnage", "Certificates with evidence anyone can verify", "Impact and carbon data for reporting"], need: "Your company or PRO name.", approval: "We check your company, usually within one working day." },
  regulator: { who: "County environment offices and NEMA officers.", get: ["Waste reports from the public, with locations and photos", "An anonymous map of the collection network", "Audit trails and impact figures for your area"], need: "Your county or office.", approval: "Every regulator account is verified before it can see reports." },
  fleet_manager: { who: "People who run the trucks and drivers for a yard, aggregator or recycler.", get: ["Every truck on one live map, with speed and last GPS", "Plan trips, assign drivers and follow each load to the gate", "Add, park or retire vehicles and see who is driving what"], need: "Which company's fleet you manage.", approval: "Your company admin confirms you." },
  driver: { who: "Drivers who move material for a yard or recycler.", get: ["One-tap trip updates: loading, departed, arrived", "Share live GPS so the yard and buyer can follow the load", "Your trips in one list"], need: "Who you drive for. Your yard can also add you directly.", approval: "Your yard links you to its truck." },
};
