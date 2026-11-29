// A Kenyan number plate drawn like the real thing: flag and QR strip on the left, the registration in
// condensed capitals, and the colours of each plate class (private, GK, county, diplomatic, NGO, EV, taxi,
// trade, motorcycle).
type Kind = "private" | "gk" | "county" | "diplomatic" | "ngo" | "ev" | "taxi" | "trade" | "moto";

export function plateKind(reg: string): Kind {
  const r = reg.toUpperCase().replace(/\s+/g, " ").trim();
  if (/^GK\b|^GK[A-Z0-9]/.test(r)) return "gk";
  if (/^\d+\s?CG\b/.test(r)) return "county";
  if (/^\d+\s?(CD|UN)\b/.test(r)) return "diplomatic";
  if (/^\d+\s?KX\b/.test(r)) return "ngo";
  if (/^EV\b|^EV\d/.test(r)) return "ev";
  if (/^KTW/.test(r)) return "taxi";
  if (/^K[GDT]\s?\d/.test(r)) return "trade";
  if (/^KM[A-Z]/.test(r)) return "moto";
  return "private";
}

/** "KDK 214M" → ["KDK", "214M"]; other formats split on the first space. */
function parts(reg: string): [string, string] {
  const r = reg.toUpperCase().replace(/\s+/g, " ").trim();
  const m = r.match(/^([A-Z]{3})\s?(\d{3}[A-Z]?)$/);
  if (m) return [m[1], m[2]];
  const i = r.indexOf(" ");
  return i > 0 ? [r.slice(0, i), r.slice(i + 1)] : [r, ""];
}

function Flag() {
  return (
    <svg className="kp-flag" viewBox="0 0 30 20" aria-hidden="true">
      <rect width="30" height="20" fill="#fff" />
      <rect width="30" height="5.6" fill="#111" /><rect y="7" width="30" height="6" fill="#bb0000" /><rect y="14.4" width="30" height="5.6" fill="#006600" />
      <ellipse cx="15" cy="10" rx="3.2" ry="6.4" fill="#bb0000" stroke="#111" strokeWidth=".8" />
      <path d="M15 4.2v11.6" stroke="#fff" strokeWidth=".7" />
    </svg>
  );
}
function Qr() {
  return (
    <svg className="kp-qr" viewBox="0 0 7 7" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M0 0h3v3H0zM4 0h3v3H4zM0 4h3v3H0zM4 4h1v1H4zM6 4h1v1H6zM5 5h1v1H5zM4 6h1v1H4zM6 6h1v1H6z" />
      <path d="M1 1h1v1H1zM5 1h1v1H5zM1 5h1v1H1z" fill="#fff" />
    </svg>
  );
}

export default function Plate({ reg, size = "md", href }: { reg: string; size?: "sm" | "md" | "lg"; href?: string }) {
  const kind = plateKind(reg);
  const [a, b] = parts(reg);
  const body = (
    <>
      <span className="kp-strip"><Flag /><Qr /></span>
      {kind === "moto"
        ? <span className="kp-text stack"><span>{a}</span><span>{b}</span></span>
        : <span className="kp-text">{a}{b && /^[A-Z]{3}$/.test(a) && <i aria-hidden="true" />}{b}</span>}
    </>
  );
  const cls = `kplate ${kind} ${size}`;
  return href
    ? <a className={cls} href={href} aria-label={`Number plate ${reg}`}>{body}</a>
    : <span className={cls} role="img" aria-label={`Number plate ${reg}`}>{body}</span>;
}
