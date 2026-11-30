// Donut chart with a centre total; segments are drawn clockwise from 12 o'clock.
export type Slice = { label: string; value: number; color: string };

export default function Donut({ slices, total, caption, format = (n: number) => String(n) }: {
  slices: Slice[]; total?: string; caption: string; format?: (n: number) => string;
}) {
  const sum = slices.reduce((a, s) => a + s.value, 0);
  const R = 54, C = 2 * Math.PI * R, gap = slices.filter((s) => s.value > 0).length > 1 ? 2 : 0;
  let acc = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 140 140" role="img" aria-label={caption}>
        <circle cx="70" cy="70" r={R} fill="none" stroke="#e7ecf0" strokeWidth="16" />
        {sum > 0 && slices.map((s) => {
          const len = (C * s.value) / sum;
          const el = (
            <circle key={s.label} className="donut-seg" cx="70" cy="70" r={R} fill="none" stroke={s.color} strokeWidth="16" strokeLinecap="butt"
              strokeDasharray={`${Math.max(0.01, len - gap)} ${C}`} strokeDashoffset={-acc} transform="rotate(-90 70 70)">
              <title>{`${s.label}: ${format(s.value)} (${Math.round((100 * s.value) / sum)}%)`}</title>
            </circle>
          );
          acc += len;
          return el;
        })}
        <text x="70" y="69" textAnchor="middle" className="donut-total">{total ?? format(sum)}</text>
        <text x="70" y="85" textAnchor="middle" className="donut-cap">{caption}</text>
      </svg>
      <div className="legend">
        {slices.map((s) => (
          <div key={s.label}>
            <i style={{ background: s.color }} />{s.label}
            <b>{format(s.value)}{sum ? <span className="muted"> · {Math.round((100 * s.value) / sum)}%</span> : null}</b>
          </div>
        ))}
        {!slices.length && <div className="muted">No data yet.</div>}
      </div>
    </div>
  );
}

// Flat chart palette: deep slate, teal, amber, then softer tints.
export const PALETTE = ["#2d4356", "#1fa98a", "#f2a43a", "#7d8f9f", "#7fd1bd", "#f7cd8a", "#b9c5cf", "#465d70"];
