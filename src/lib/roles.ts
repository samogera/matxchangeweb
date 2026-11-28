/** The roles people pick at sign-up or on the welcome screen. Keys match the `signup_as` / request_access values in the database. */
export const ROLE_CHOICES: { key: string; label: string; blurb: string; needsOrg: boolean; orgLabel?: string; orgPlaceholder?: string; after: string }[] = [
  { key: "collector", label: "Collector", blurb: "I collect and sell recyclables", needsOrg: false, after: "You can start straight away. Yards pay you on M-Pesa when they weigh your material." },
  { key: "yard", label: "Yard or aggregator", blurb: "I run a yard or buy from collectors", needsOrg: true, orgLabel: "Yard or company name", orgPlaceholder: "e.g. Kariobangi Recovery Yard", after: "We'll check your yard and switch on weighing, payouts, stock and fleet." },
  { key: "recycler", label: "Recycler", blurb: "I buy sorted material to process", needsOrg: true, orgLabel: "Company name", orgPlaceholder: "e.g. Nairobi PET Recyclers", after: "We'll check your company and open the marketplace and live deliveries." },
  { key: "producer", label: "Producer or PRO", blurb: "I need EPR credits and impact data", needsOrg: true, orgLabel: "Company or PRO name", after: "We'll check your company and open EPR credits and impact reports." },
  { key: "regulator", label: "County or NEMA", blurb: "I oversee waste in my area", needsOrg: true, orgLabel: "County or office", orgPlaceholder: "e.g. Nairobi City County, Environment", after: "We verify every regulator account before it can see reports and the network map." },
  { key: "driver", label: "Driver", blurb: "I drive a truck for a yard or recycler", needsOrg: true, orgLabel: "Who do you drive for?", after: "Your yard can also add you directly. Once linked, you'll get the driver app." },
];
