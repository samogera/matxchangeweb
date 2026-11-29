import { FuelPump } from "./FuelTank";

// A dashboard fuel gauge: E on the left, F on the right, red ticks in the reserve, and a needle that
// sweeps from empty to the reading when the page opens. 100% is a full tank, 50% points straight up.
export default function FuelGauge({ pct, caption }: { pct: number | null; caption?: string }) {
  const v = Math.max(0, Math.min(100, pct ?? 0));
  const angle = -90 + (v / 100) * 180; // -90 = E, 0 = half, 90 = F
  const ticks = Array.from({ length: 9 }, (_, i) => {
    const a = (Math.PI * (180 - i * 22.5)) / 180;
    const big = i === 4;
    const r1 = big ? 70 : 74, r2 = 90;
    return { x1: 110 + r1 * Math.cos(a), y1: 110 - r1 * Math.sin(a), x2: 110 + r2 * Math.cos(a), y2: 110 - r2 * Math.sin(a), red: i < 2, big };
  });
  return (
    <figure className="fg" role="img" aria-label={pct == null ? "Fuel level not recorded" : `Fuel ${Math.round(v)}%`}>
      <FuelPump className="fg-pump" />
      <svg viewBox="0 0 220 132">
        {ticks.map((t, i) => <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} className={t.red ? "tick red" : "tick"} strokeWidth={t.big ? 9 : 7} />)}
        <text x="22" y="128" className="fg-ef">E</text>
        <text x="186" y="128" className="fg-ef">F</text>
        {pct != null && (
          <g className="fg-needle" style={{ ["--a" as string]: `${angle}deg` }}>
            <line x1="110" y1="110" x2="110" y2="34" />
          </g>
        )}
        <circle cx="110" cy="110" r="9" className="fg-hub" />
      </svg>
      <figcaption><b>{pct == null ? "—" : `${Math.round(v)}%`}</b>{caption && <span>{caption}</span>}</figcaption>
    </figure>
  );
}
