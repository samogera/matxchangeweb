// Simple line icons for the kinds of places a fleet collects from.
const P: Record<string, string> = {
  apartment: "M4 21V5l8-3 8 3v16M4 21h16M9 8h1M14 8h1M9 12h1M14 12h1M9 16h1M14 16h1M11 21v-3h2v3",
  estate: "M3 21v-8l5-4 5 4v8M13 21v-6l4-3 4 3v6M2 21h20M7 21v-3h2v3",
  hotel: "M3 21V4h18v17M3 21h18M8 8h2M14 8h2M8 12h2M14 12h2M10 21v-4h4v4",
  restaurant: "M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 3c-2 1.5-3 4-3 7h3v11",
  office: "M4 21V7h10v14M14 11h6v10M2 21h20M7 10h1M10 10h1M7 14h1M10 14h1M17 14h1M17 17h1",
  school: "M2 9l10-5 10 5-10 5zM6 11v5c2 2 10 2 12 0v-5M22 9v6",
  hospital: "M4 21V6h16v15M2 21h20M12 9v6M9 12h6",
  mall: "M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2",
  market: "M3 9l2-5h14l2 5M3 9h18M5 9v12h14V9M3 9c0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0",
  factory: "M2 21V11l6 3V11l6 3V6h4l2 15M2 21h20M6 18h2M11 18h2",
  business: "M4 8h16v12H4zM9 8V5h6v3M4 13h16",
  church: "M12 2v5M10 4h4M6 21v-9l6-5 6 5v9M3 21h18M10 21v-4a2 2 0 0 1 4 0v4",
  mosque: "M12 4c3 2 6 4 6 8H6c0-4 3-6 6-8zM12 2v2M5 21v-9M19 21v-9M3 21h18M10 21v-3a2 2 0 0 1 4 0v3M4 12V8l1-2 1 2v4M18 12V8l1-2 1 2v4",
  temple: "M3 9h18L12 3zM5 9v10M9 9v10M15 9v10M19 9v10M3 21h18M3 19h18",
  other: "M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
};
export default function PlaceIcon({ kind, className }: { kind: string; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={P[kind] ?? P.other} /></svg>;
}
