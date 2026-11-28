// Small stroke icon set (24px grid). Paths are hand-drawn, not from an icon library.
const P: Record<string, string> = {
  overview: "M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z",
  orgs: "M3 21V8l6-4 6 4v13M15 21V11l6 3v7M7 10h4M7 14h4M7 18h4",
  users: "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.15a3.5 3.5 0 0 1 0 6.7",
  collectors: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M5 21a7 7 0 0 1 14 0",
  payouts: "M3 7h18v12H3zM3 11h18M7 15h3",
  market: "M4 7l2-3h12l2 3M4 7v13h16V7M4 7h16M9 11a3 3 0 0 0 6 0",
  epr: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 12l2 2 4-4",
  materials: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5",
  system: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1",
  audit: "M9 4h6l1 2h3v15H5V6h3zM9 12h6M9 16h4",
  scale: "M4 20h16M6 20l2-9h8l2 9M12 11V7M8 7h8M12 4v3",
  receipts: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  batches: "M4 8l8-4 8 4-8 4zM4 12l8 4 8-4M4 16l8 4 8-4",
  prices: "M20 12l-8 8-9-9V3h8zM7.5 7.5h.01",
  sales: "M3 17l6-6 4 4 8-8M15 7h6v6",
  finance: "M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6",
  invoices: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  team: "M3 10l9-6 9 6v10H3zM9 20v-6h6v6",
  home: "M3 11l9-7 9 7v9H3z",
  earnings: "M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6",
  orders: "M3 7h18l-2 13H5zM8 7V5a4 4 0 0 1 8 0v2",
};

export type IconName = keyof typeof P;

export default function Icon({ name }: { name: string }) {
  const d = P[name] ?? P.overview;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
