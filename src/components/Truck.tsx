// Vehicle photo with the cargo area filled to show how full the load is.
// Box positions are percentages of each cut-out photo (measured on the images in /public/vehicles).
const ART = {
  truck: { src: "/vehicles/truck-side.webp", w: 666, h: 233, box: { l: 25.4, t: 8.2, w: 72.4, h: 58.5 } },
  pickup: { src: "/vehicles/pickup-side.webp", w: 458, h: 155, box: { l: 60.5, t: 27, w: 36.5, h: 38 } },
};

export default function Truck({ pct, kind = "truck", label, bare }: { pct: number; kind?: string; label?: string; bare?: boolean }) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  const art = kind === "pickup" || kind === "van" || kind === "tuktuk" || kind === "handcart" ? ART.pickup : ART.truck;
  const b = art.box;
  return (
    <figure className="vehicle" role="img" aria-label={label ?? `${p}% loaded`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={art.src} alt="" width={art.w} height={art.h} />
      {!bare && <div className="load" style={{ left: `${b.l}%`, top: `${b.t}%`, width: `${b.w}%`, height: `${b.h}%` }}>
        <span className="fill" style={{ width: `${p}%` }} />
        <span className={p >= 50 ? "pct" : "pct dark"}>{p}%</span>
      </div>}
    </figure>
  );
}
