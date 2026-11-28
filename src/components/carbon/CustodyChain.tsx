// Chain of custody for carbon evidence: who handled each kilo, drawn as line illustrations.
// Ink strokes with one copper accent, so it reads like a registry document, not a game.

const S = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const A = { ...S, stroke: "var(--copper)" };

/** The recycling mark (three chasing arrows), drawn on a 24-unit grid and placed at (cx, cy). */
function Recycle({ cx, cy, r = 7 }: { cx: number; cy: number; r?: number }) {
  const k = (r * 2) / 24;
  return (
    <g transform={`translate(${cx - 12 * k} ${cy - 12 * k}) scale(${k})`} {...A} strokeWidth={1.6 / k}>
      <path d="M7 19H4.8a1.8 1.8 0 0 1-1.6-.9 1.8 1.8 0 0 1 0-1.8L7.2 9.5" />
      <path d="M11 19h8.2a1.8 1.8 0 0 0 1.6-.9 1.8 1.8 0 0 0 0-1.8l-1.2-2.1" />
      <path d="M14 16l-3 3 3 3" />
      <path d="M8.3 13.6L7.2 9.5 3.1 10.6" />
      <path d="M9.3 5.8l1.1-1.9A1.8 1.8 0 0 1 12 3a1.8 1.8 0 0 1 1.5.9l4 6.8" />
      <path d="M13.4 9.6l4.1 1.1 1.1-4.1" />
    </g>
  );
}

const ART: Record<string, React.ReactNode> = {
  collect: (
    <g>
      <path d="M8 84h104" {...S} strokeWidth={1} opacity={.35} />
      {/* collector carrying a sack over the shoulder */}
      <circle cx="44" cy="22" r="6" {...S} />
      <path d="M44 28v24M44 52l-7 30M44 52l7 30M44 34l-10 12M44 34l12 4" {...S} />
      <path d="M50 30c-2-9 4-15 13-15h6c9 0 14 7 13 16l-2 14c-1 6-6 9-12 9h-6c-6 0-10-4-11-10z" {...S} />
      <path d="M56 15c2-4 10-4 12 0M48 30l-4 4" {...S} />
      <Recycle cx={65} cy={35} r={8} />
      {/* bottles and a can on the ground */}
      <path d="M86 84V70l2-3v-3h3v3l2 3v14zM98 84V72h6v12z" {...S} />
      <path d="M14 84c2-6 6-6 8 0" {...S} opacity={.5} />
    </g>
  ),
  aggregate: (
    <g>
      <path d="M6 84h108" {...S} strokeWidth={1} opacity={.35} />
      {/* yard shed with a pitched roof */}
      <path d="M14 84V44l34-18 34 18v40" {...S} />
      <path d="M10 46l38-22 38 22" {...S} />
      <path d="M30 84V60h36v24M30 66h36M30 72h36M30 78h36" {...S} opacity={.7} />
      <Recycle cx={48} cy={47} r={8} />
      {/* platform scale with bales */}
      <path d="M88 84v-4h22v4M90 80V64h18v16M93 64v16M99 64v16M105 64v16M90 70h18M90 76h18" {...S} />
      <path d="M92 58h14l-2-6h-10z" {...A} />
      <path d="M99 52v-4" {...A} />
    </g>
  ),
  move: (
    <g>
      <path d="M4 84h112" {...S} strokeWidth={1} opacity={.35} />
      <path d="M8 84h8M24 84h8M40 84h8M56 84h8" {...S} strokeWidth={1} opacity={.35} />
      {/* box truck, side view */}
      <path d="M10 70V38h62v32" {...S} />
      <path d="M72 46h18l12 12v12H72" {...S} />
      <path d="M78 50h10l7 8H78z" {...S} />
      <path d="M10 70h92" {...S} />
      <circle cx="28" cy="74" r="7" {...S} /><circle cx="28" cy="74" r="2.5" {...S} />
      <circle cx="88" cy="74" r="7" {...S} /><circle cx="88" cy="74" r="2.5" {...S} />
      <Recycle cx={41} cy={54} r={9} />
      {/* GPS pin */}
      <path d="M100 30c0-5 7-5 7 0 0 4-3.5 8-3.5 8S100 34 100 30z" {...A} />
      <circle cx="103.5" cy="30" r="1.2" {...A} />
    </g>
  ),
  recycle: (
    <g>
      <path d="M4 84h112" {...S} strokeWidth={1} opacity={.35} />
      {/* factory with saw-tooth roof and chimney */}
      <path d="M10 84V50l18 10V50l18 10V50l18 10v24" {...S} />
      <path d="M64 84V36h10v48" {...S} />
      <path d="M74 84V58h32v26z" {...S} />
      <path d="M16 70h8v6h-8zM34 70h8v6h-8zM52 70h8v6h-8z" {...S} opacity={.7} />
      <path d="M69 30c-4-3 0-7 4-6 2-5 10-4 10 1 4 0 5 5 1 6" {...S} opacity={.55} />
      <Recycle cx={90} cy={71} r={8} />
    </g>
  ),
  certify: (
    <g>
      <path d="M6 84h108" {...S} strokeWidth={1} opacity={.35} />
      {/* registry building with columns */}
      <path d="M14 40l34-16 34 16z" {...S} />
      <path d="M16 44h64M18 84V80h60v4M16 80h64" {...S} />
      <path d="M24 46v32M36 46v32M48 46v32M60 46v32M72 46v32" {...S} />
      {/* certificate with a seal */}
      <path d="M84 40h26v34H84z" {...S} />
      <path d="M88 47h18M88 52h18M88 57h11" {...S} opacity={.7} />
      <circle cx="102" cy="66" r="5" {...A} />
      <path d="M99 70l-2 8 5-3 5 3-2-8" {...A} />
    </g>
  ),
};

export type CustodyStep = { k: keyof typeof ART | string; title: string; value: string; detail: string };

export default function CustodyChain({ steps }: { steps: CustodyStep[] }) {
  return (
    <ol className="custody" aria-label="Chain of custody">
      {steps.map((s) => (
        <li key={s.k}>
          <svg viewBox="0 0 120 92" aria-hidden="true">{ART[s.k]}</svg>
          <span className="custody-t">{s.title}</span>
          <b>{s.value}</b>
          <span className="custody-d">{s.detail}</span>
        </li>
      ))}
    </ol>
  );
}
