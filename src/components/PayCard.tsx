import "./wallet/wallet.css";

// Realistic payment-method card (M-Pesa float, bank account or payment card). Only masked digits are ever shown or stored.
export type Method = {
  id: string; kind: "mpesa" | "bank" | "card"; label: string; provider: string | null; holder_name: string | null;
  last4: string | null; shortcode: string | null; branch: string | null; expiry: string | null; is_default: boolean;
};

const network = (p: string | null) => {
  const s = (p ?? "").toLowerCase();
  if (s.includes("visa")) return "visa";
  if (s.includes("master")) return "mastercard";
  if (s.includes("amex") || s.includes("american")) return "amex";
  return null;
};

export function Chip() {
  return (
    <svg className="xc-chip" viewBox="0 0 50 38" aria-hidden="true">
      <defs>
        <linearGradient id="chipg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6e3b4" /><stop offset=".45" stopColor="#d7b46a" /><stop offset="1" stopColor="#a5813d" /></linearGradient>
      </defs>
      <rect x=".5" y=".5" width="49" height="37" rx="7" fill="url(#chipg)" stroke="#8a6a2c" strokeOpacity=".5" />
      <path d="M0 13h15M0 25h15M35 13h15M35 25h15M15 0v38M35 0v38M15 19h20M25 0v8M25 30v8" stroke="#7d5f26" strokeOpacity=".55" strokeWidth="1.1" fill="none" />
      <rect x="15" y="8" width="20" height="22" rx="4" fill="none" stroke="#7d5f26" strokeOpacity=".55" strokeWidth="1.1" />
    </svg>
  );
}
export function Contactless() {
  return <svg className="xc-nfc" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 8a6 6 0 0 1 0 8M11 5.5a10 10 0 0 1 0 13M14.5 3a14 14 0 0 1 0 18" /></svg>;
}
export function NetworkMark({ kind }: { kind: string | null }) {
  if (kind === "mastercard") return <svg className="xc-net mc" viewBox="0 0 48 30" aria-label="Mastercard"><circle cx="17" cy="15" r="13" fill="#eb001b" /><circle cx="31" cy="15" r="13" fill="#f79e1b" fillOpacity=".92" /><path d="M24 4.2a13 13 0 0 1 0 21.6 13 13 0 0 1 0-21.6z" fill="#ff5f00" /></svg>;
  if (kind === "visa") return <span className="xc-net visa" aria-label="Visa">VISA</span>;
  if (kind === "amex") return <span className="xc-net amex" aria-label="American Express">AMEX</span>;
  return null;
}

function Art({ kind }: { kind: Method["kind"] }) {
  if (kind === "card") return (
    <svg className="xc-art" viewBox="0 0 340 214" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="url(#swirl)" strokeLinecap="round">
        {Array.from({ length: 16 }, (_, i) => (
          <ellipse key={i} cx="250" cy="120" rx={30 + i * 13} ry={14 + i * 7} transform={`rotate(${-28 + i * 7} 250 120)`} strokeWidth={0.6 + (i % 3) * 0.35} strokeDasharray={i % 2 ? "2 7" : "18 9"} opacity={0.18 + i * 0.035} />
        ))}
      </g>
      <defs><linearGradient id="swirl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0a556" /><stop offset="1" stopColor="#9a5418" /></linearGradient></defs>
    </svg>
  );
  if (kind === "bank") return (
    <svg className="xc-art" viewBox="0 0 340 214" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="#fff" strokeOpacity=".09">
        {Array.from({ length: 22 }, (_, i) => <path key={i} d={`M-20 ${40 + i * 9} C 80 ${-10 + i * 9}, 200 ${120 + i * 9}, 360 ${30 + i * 9}`} />)}
      </g>
    </svg>
  );
  return (
    <svg className="xc-art" viewBox="0 0 340 214" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M0 150 C 90 110, 160 200, 340 120 L340 214 L0 214Z" fill="#8FC79A" fillOpacity=".18" />
      <path d="M0 175 C 110 140, 190 214, 340 160 L340 214 L0 214Z" fill="#8FC79A" fillOpacity=".16" />
      <circle cx="300" cy="30" r="90" fill="#C7E6CE" fillOpacity=".08" />
    </svg>
  );
}

export default function PayCard({ m, selected, compact }: { m: Method; selected?: boolean; compact?: boolean }) {
  const net = m.kind === "card" ? network(m.provider) : null;
  const number = m.kind === "mpesa" ? (m.shortcode ? m.shortcode.replace(/(\d{3})(?=\d)/g, "$1 ") : "Shortcode —") : `•••• •••• •••• ${m.last4 ?? "••••"}`;
  return (
    <div className={`xcard ${m.kind}${selected ? " selected" : ""}${compact ? " compact" : ""}`} role="img"
      aria-label={`${m.label}: ${m.kind === "mpesa" ? "M-Pesa" : m.provider ?? m.kind}${m.last4 ? ` ending ${m.last4}` : ""}${m.is_default ? ", default" : ""}`}>
      <Art kind={m.kind} />
      <span className="xc-sheen" aria-hidden="true" />
      <div className="xc-top">
        <span className="xc-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mx-logo.webp" alt="" />
          <span>{m.kind === "mpesa" ? "M-PESA" : m.kind === "bank" ? (m.provider ?? "Bank") : "MatXchange"}</span>
        </span>
        {m.is_default ? <span className="xc-default">Default</span> : <span className="xc-kind">{m.kind === "mpesa" ? "B2C float" : m.kind === "bank" ? "Account" : "Debit"}</span>}
      </div>
      {m.kind !== "mpesa" ? <div className="xc-mid"><Chip />{m.kind === "card" && <Contactless />}</div> : <div className="xc-mid"><span className="xc-mpesa">M<b>·</b>PESA</span></div>}
      <div className="xc-number">{number}</div>
      <div className="xc-bottom">
        <div><span>{m.kind === "card" ? "Card holder" : "Account"}</span><b>{(m.holder_name ?? m.label).toUpperCase()}</b></div>
        {m.kind === "card" && <div><span>Valid thru</span><b>{m.expiry ?? "••/••"}</b></div>}
        {m.kind === "bank" && m.branch && <div><span>Branch</span><b>{m.branch}</b></div>}
        {net ? <NetworkMark kind={net} /> : m.kind === "card" && m.provider ? <span className="xc-net plain">{m.provider}</span> : null}
      </div>
    </div>
  );
}
