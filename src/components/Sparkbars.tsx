// Tiny bar strip for KPI cards (last N periods). The final bar is drawn in copper.
export default function Sparkbars({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(1, ...values);
  const w = 4, gap = 2, h = 28;
  return (
    <svg className="spark" width={values.length * (w + gap)} height={h} viewBox={`0 0 ${values.length * (w + gap)} ${h}`} role="img" aria-label={label}>
      {values.map((v, i) => {
        const bh = Math.max(2, (h * v) / max);
        return <rect key={i} x={i * (w + gap)} y={h - bh} width={w} height={bh} rx={1} className={i === values.length - 1 ? "on" : ""} />;
      })}
    </svg>
  );
}
