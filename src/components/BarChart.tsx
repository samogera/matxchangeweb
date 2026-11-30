// Server-rendered bar chart in a flat style: slate bars, the busiest day in teal with a flag above it.
export default function BarChart({
  data, format, height = 220, label,
}: { data: { x: string; y: number }[]; format: (n: number) => string; height?: number; label: string; rows?: number }) {
  const W = 760, H = height, padL = 46, padR = 6, padT = 34, padB = 26;
  const max = Math.max(1, ...data.map((d) => d.y));
  const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); const m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; })();
  const n = Math.max(1, data.length);
  const plotH = H - padT - padB;
  const colW = (W - padL - padR) / n;
  const bw = Math.max(3, Math.min(26, colW * 0.62));
  const peak = data.findIndex((d) => d.y === max && d.y > 0);
  const short = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-KE", { day: "numeric", month: "short" });
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const step = Math.max(1, Math.ceil(n / 6));
  const yOf = (v: number) => H - padB - (plotH * v) / nice;
  return (
    <svg className="chart flat" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line className="grid-line" x1={padL} x2={W - padR} y1={yOf(nice * t)} y2={yOf(nice * t)} />
          <text className="axis" x={padL - 10} y={yOf(nice * t) + 3} textAnchor="end">{format(nice * t).replace(/\.0(?=\D|$)/, "")}</text>
        </g>
      ))}
      {data.map((d, i) => {
        const x = padL + i * colW + (colW - bw) / 2;
        const h = d.y > 0 ? Math.max(3, (plotH * d.y) / nice) : 0;
        return (
          <g key={d.x} className={i === peak ? "col peak" : "col"}>
            <title>{`${short(d.x)}: ${format(d.y)}`}</title>
            <rect className="track" x={x} y={padT} width={bw} height={plotH} rx={bw / 2} />
            {h > 0 && <rect className="bar" x={x} y={H - padB - h} width={bw} height={h} rx={Math.min(bw / 2, h / 2)} />}
            {i % step === 0 || i === n - 1 ? <text className="axis" x={x + bw / 2} y={H - 8} textAnchor="middle">{short(d.x)}</text> : null}
          </g>
        );
      })}
      {peak >= 0 && (() => {
        const x = padL + peak * colW + colW / 2;
        const top = H - padB - Math.max(3, (plotH * max) / nice);
        const lbl = format(max);
        const w = lbl.length * 6.6 + 16;
        const bx = Math.min(Math.max(padL, x - w / 2), W - padR - w);
        const by = Math.max(2, top - 28);
        return (
          <g className="marker">
            <rect x={bx} y={by} width={w} height={20} rx={4} />
            <path d={`M${x - 5} ${by + 20} L${x} ${by + 25} L${x + 5} ${by + 20} Z`} />
            <text x={bx + w / 2} y={by + 13.5} textAnchor="middle">{lbl}</text>
          </g>
        );
      })()}
    </svg>
  );
}
