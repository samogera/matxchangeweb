// Server-rendered cell chart: each day is a column of small squares, filled from the bottom.
// Quiet greys with ink for the data, so the shape reads at a glance; the busiest day gets a marker.
export default function BarChart({
  data, format, height = 220, label, rows = 14,
}: { data: { x: string; y: number }[]; format: (n: number) => string; height?: number; label: string; rows?: number }) {
  const W = 760, H = height, padL = 46, padR = 6, padT = 30, padB = 26;
  const max = Math.max(1, ...data.map((d) => d.y));
  const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); const m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; })();
  const n = Math.max(1, data.length);
  const colW = (W - padL - padR) / n, gap = Math.max(1.5, colW * 0.12);
  const cell = Math.min(colW - gap, (H - padT - padB) / rows - gap);
  const rowH = (H - padT - padB) / rows;
  const peak = data.findIndex((d) => d.y === max && d.y > 0);
  const short = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-KE", { day: "numeric", month: "short" });
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const step = Math.max(1, Math.ceil(n / 6));
  return (
    <svg className="chart cells" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {ticks.map((t) => (
        <text key={t} className="axis" x={padL - 10} y={H - padB - t * (H - padT - padB) + 3} textAnchor="end">{format(nice * t).replace(/\.0(?=\D|$)/, "")}</text>
      ))}
      {data.map((d, i) => {
        const filled = d.y > 0 ? Math.max(1, Math.round((rows * d.y) / nice)) : 0;
        const x = padL + i * colW + (colW - cell) / 2;
        return (
          <g key={d.x} className={i === peak ? "col peak" : "col"}>
            <title>{`${short(d.x)}: ${format(d.y)}`}</title>
            {Array.from({ length: rows }, (_, r) => (
              <rect key={r} x={x} y={H - padB - (r + 1) * rowH + gap / 2} width={cell} height={cell} rx={1} className={r < filled ? "on" : "off"} />
            ))}
            {i % step === 0 || i === n - 1 ? <text className="axis" x={x + cell / 2} y={H - 8} textAnchor="middle">{short(d.x)}</text> : null}
          </g>
        );
      })}
      {peak >= 0 && (() => {
        const x = padL + peak * colW + colW / 2;
        const top = H - padB - Math.max(1, Math.round((rows * max) / nice)) * rowH;
        const lbl = `${short(data[peak].x)} · ${format(max)}`;
        const w = lbl.length * 6.4 + 16;
        const bx = Math.min(Math.max(padL, x - w / 2), W - padR - w);
        return (
          <g className="marker">
            <line x1={x} x2={x} y1={padT - 4} y2={top - 3} />
            <rect x={bx} y={2} width={w} height={20} rx={5} />
            <text x={bx + w / 2} y={15.5} textAnchor="middle">{lbl}</text>
          </g>
        );
      })()}
    </svg>
  );
}
