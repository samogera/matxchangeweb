// Server-rendered SVG bar chart: one bar per day, value labels on the max and the latest bar.
export default function BarChart({
  data, format, height = 180, label,
}: { data: { x: string; y: number }[]; format: (n: number) => string; height?: number; label: string }) {
  const W = 720, H = height, padL = 8, padR = 8, padT = 22, padB = 24;
  const max = Math.max(1, ...data.map((d) => d.y));
  const bw = (W - padL - padR) / Math.max(1, data.length);
  const maxIdx = data.findIndex((d) => d.y === max);
  const last = data.length - 1;
  const short = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-KE", { day: "numeric", month: "short" });
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <line className="grid-line" x1={padL} x2={W - padR} y1={H - padB} y2={H - padB} />
      {data.map((d, i) => {
        const h = d.y > 0 ? Math.max(3, ((H - padT - padB) * d.y) / max) : 3;
        const x = padL + i * bw + bw * 0.18;
        return (
          <g key={d.x}>
            <rect className={d.y > 0 ? "bar" : "bar zero"} x={x} y={H - padB - h} width={bw * 0.64} height={h} rx={2}>
              <title>{`${short(d.x)}: ${format(d.y)}`}</title>
            </rect>
            {(i === maxIdx && d.y > 0) || (i === last && d.y > 0) ? (
              <text className="axis" x={x + bw * 0.32} y={H - padB - h - 6} textAnchor="middle">{format(d.y)}</text>
            ) : null}
          </g>
        );
      })}
      <text className="axis" x={padL} y={H - 6}>{data[0] ? short(data[0].x) : ""}</text>
      <text className="axis" x={W - padR} y={H - 6} textAnchor="end">{data[last] ? short(data[last].x) : ""}</text>
    </svg>
  );
}
