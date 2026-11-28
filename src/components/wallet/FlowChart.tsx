import "./wallet.css";

/** Smooth area chart of a monthly series with the latest month highlighted. Server-rendered SVG. */
export default function FlowChart({ points, format }: { points: { label: string; value: number }[]; format: (v: number) => string }) {
  const W = 520, H = 200, pad = 18;
  if (points.length < 2) return <p className="muted">Not enough history yet.</p>;
  const max = Math.max(...points.map((p) => p.value), 1), min = Math.min(0, ...points.map((p) => p.value));
  const x = (i: number) => pad + (i * (W - pad * 2)) / (points.length - 1);
  const y = (v: number) => pad + (H - pad * 2) * (1 - (v - min) / (max - min || 1));
  const pts = points.map((p, i) => [x(i), y(p.value)] as const);
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[Math.max(0, i - 1)], [x1, y1] = pts[i], [x2, y2] = pts[i + 1], [x3, y3] = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C${x1 + (x2 - x0) / 6},${y1 + (y2 - y0) / 6} ${x2 - (x3 - x1) / 6},${y2 - (y3 - y1) / 6} ${x2},${y2}`;
  }
  const last = pts[pts.length - 1];
  return (
    <figure className="flow">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={points.map((p) => `${p.label}: ${format(p.value)}`).join(", ")}>
        <defs>
          <linearGradient id="fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c98a4f" stopOpacity=".32" /><stop offset="1" stopColor="#c98a4f" stopOpacity="0" /></linearGradient>
          <linearGradient id="fl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#c98a4f" /><stop offset="1" stopColor="#6b3609" /></linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((t) => <line key={t} x1={pad} x2={W - pad} y1={pad + (H - pad * 2) * t} y2={pad + (H - pad * 2) * t} stroke="#efe9e2" strokeDasharray="3 5" />)}
        <path d={`${d} L${last[0]},${H} L${pts[0][0]},${H}Z`} fill="url(#fg)" />
        <path d={d} fill="none" stroke="url(#fl)" strokeWidth="3" strokeLinecap="round" />
        {pts.slice(0, -1).map(([px, py], i) => <circle key={i} cx={px} cy={py} r="2.5" fill="#fff" stroke="#c98a4f" strokeWidth="1.5" />)}
        <line x1={last[0]} x2={last[0]} y1={last[1]} y2={H} stroke="#6b3609" strokeWidth="1" strokeDasharray="2 3" />
        <circle cx={last[0]} cy={last[1]} r="10" fill="#f0a556" fillOpacity=".25" />
        <circle cx={last[0]} cy={last[1]} r="5.5" fill="#fff" stroke="#6b3609" strokeWidth="3" />
        <text x={Math.min(last[0], W - 60)} y={Math.max(14, last[1] - 16)} textAnchor="middle" className="flow-v">{format(points[points.length - 1].value)}</text>
      </svg>
      <figcaption className="flow-x">{points.map((p, i) => <span key={p.label} className={i === points.length - 1 ? "on" : ""}>{p.label}</span>)}</figcaption>
    </figure>
  );
}
