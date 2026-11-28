import Sparkbars from "./Sparkbars";

export default function Kpi({ label, value, hint, lead, spark }: {
  label: string; value: React.ReactNode; hint?: React.ReactNode; lead?: boolean; spark?: number[];
}) {
  return (
    <div className={lead ? "kpi lead" : "kpi"}>
      <span className="label">{label}</span>
      <div className="top">
        <span className="value">{value}</span>
        {spark && spark.length > 1 && <Sparkbars values={spark} label={`${label} trend`} />}
      </div>
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

/** "+12% vs previous 30 days" style change line. */
export function Delta({ now, before, suffix = "vs previous 30 days" }: { now: number; before: number; suffix?: string }) {
  if (!before) return <>{now ? "First activity this period" : "No activity yet"}</>;
  const pct = Math.round(((now - before) / before) * 100);
  return (
    <>
      <span className={pct >= 0 ? "up" : "down"}>{pct >= 0 ? "↑" : "↓"} {Math.abs(pct)}%</span> {suffix}
    </>
  );
}
