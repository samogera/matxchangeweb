// Tiny tick strip for number cards: thin lines, the latest period in ink.
export default function Sparkbars({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(1, ...values);
  const w = 2, gap = 3, h = 30;
  return (
    <svg className="spark" width={values.length * (w + gap)} height={h} viewBox={`0 0 ${values.length * (w + gap)} ${h}`} role="img" aria-label={label}>
      {values.map((v, i) => {
        const bh = Math.max(3, (h * v) / max);
        return <rect key={i} x={i * (w + gap)} y={h - bh} width={w} height={bh} rx={1} className={i === values.length - 1 ? "on" : ""} />;
      })}
    </svg>
  );
}
