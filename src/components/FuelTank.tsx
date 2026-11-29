// Fuel level as liquid in a tank: two waves drift across the surface; the level rises on load.
export function FuelPump({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 52" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 48V8.5A4.5 4.5 0 0 1 10.5 4h15A4.5 4.5 0 0 1 30 8.5V48" />
      <path d="M2.5 48h31" />
      <rect x="11" y="10" width="14" height="11" rx="2.2" />
      <path d="M30 24h4a3 3 0 0 1 3 3v12a3.5 3.5 0 0 0 7 0V15l-6-6.5" />
      <path d="M44 19h-3.5a2 2 0 0 1-2-2v-3" />
    </svg>
  );
}

export default function FuelTank({ pct, litres, tank, note }: { pct: number | null; litres?: number | null; tank?: number | null; note?: string }) {
  const lvl = Math.max(0, Math.min(100, pct ?? 0));
  const low = pct != null && lvl < 20;
  return (
    <div className={`ft${low ? " low" : ""}`} style={{ ["--lvl" as string]: `${lvl}%` }} role="img" aria-label={pct != null ? `Fuel ${Math.round(lvl)}%` : "Fuel level not recorded"}>
      <div className="ft-liquid" aria-hidden="true">
        <svg className="ft-wave back" viewBox="0 0 200 20" preserveAspectRatio="none"><path d="M0 10 Q25 0 50 10 T100 10 T150 10 T200 10 V20 H0Z" /></svg>
        <svg className="ft-wave front" viewBox="0 0 200 20" preserveAspectRatio="none"><path d="M0 10 Q25 18 50 10 T100 10 T150 10 T200 10 V20 H0Z" /></svg>
        <span className="ft-bubbles"><i /><i /><i /></span>
      </div>
      <FuelPump className="ft-icon" />
      <div className="ft-text">
        <b>{pct == null ? "—" : litres != null && tank ? `${Math.round(litres)}/${Math.round(tank)} L` : `${Math.round(lvl)}%`}</b>
        <span>{pct != null ? `${Math.round(lvl)}% fuel${note ? `, ${note}` : ""}` : "Log fuel on the vehicle page"}</span>
      </div>
    </div>
  );
}
