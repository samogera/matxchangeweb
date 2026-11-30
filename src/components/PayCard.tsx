import "./wallet/wallet.css";
import { maskPhone, networkFrom, networkName, type Network } from "@/lib/cards";

// A payment method drawn as the real thing: a Visa or Mastercard debit card, a bank account,
// or an M-Pesa / Airtel Money line. Only masked digits are ever shown or stored.
export type Method = {
  id: string; kind: "mpesa" | "airtel" | "bank" | "card"; label: string; provider: string | null; holder_name: string | null;
  last4: string | null; shortcode: string | null; branch: string | null; expiry: string | null; is_default: boolean;
  /** Issuing bank of a card, e.g. "Equity Bank". */
  issuer?: string | null;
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
const WORD: Partial<Record<Exclude<Network, null>, string>> = { discover: "DISCOVER", unionpay: "UnionPay", jcb: "JCB", diners: "DINERS", maestro: "maestro", verve: "Verve", rupay: "RuPay", elo: "elo", mir: "МИР" };
export function NetworkMark({ kind }: { kind: Network }) {
  if (kind === "mastercard") return (
    <span className="xc-net mcw" aria-label="Mastercard">
      <svg viewBox="0 0 48 30" aria-hidden="true"><circle cx="17" cy="15" r="13" fill="#eb001b" /><circle cx="31" cy="15" r="13" fill="#f79e1b" /><path d="M24 4.2a13 13 0 0 1 0 21.6 13 13 0 0 1 0-21.6z" fill="#ff5f00" /></svg>
      <i>mastercard</i>
    </span>
  );
  if (kind === "visa") return <span className="xc-net visa" aria-label="Visa">VISA</span>;
  if (kind === "amex") return <span className="xc-net plain" aria-label="American Express">AMEX</span>;
  if (kind) return <span className={`xc-net plain n-${kind}`} aria-label={networkName[kind]}>{WORD[kind] ?? networkName[kind]}</span>;
  return null;
}

const label = (m: Method) => m.kind === "mpesa" ? "M-Pesa" : m.kind === "airtel" ? "Airtel Money" : m.kind === "bank" ? m.provider ?? "Bank" : m.provider ?? "Card";

export default function PayCard({ m, selected, compact }: { m: Method; selected?: boolean; compact?: boolean }) {
  const cls = `xcard ${m.kind}${selected ? " selected" : ""}${compact ? " compact" : ""}`;
  const aria = `${m.label}: ${label(m)}${m.last4 ? ` ending ${m.last4}` : ""}${m.is_default ? ", default" : ""}`;
  const holder = (m.holder_name ?? m.label).toUpperCase();

  if (m.kind === "mpesa" || m.kind === "airtel") {
    return (
      <div className={cls} role="img" aria-label={aria}>
        <span className="xc-sheen" aria-hidden="true" />
        <div className="xc-top">
          <span className="xc-logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.kind === "mpesa" ? "/brand/pay/mpesa.png" : "/brand/pay/airtel-money.png"} alt={m.kind === "mpesa" ? "M-Pesa" : "Airtel Money"} />
          </span>
          {m.is_default ? <span className="xc-default">Default</span> : <span className="xc-kind">Mobile money</span>}
        </div>
        <div className="xc-number">{m.shortcode && m.shortcode.length <= 7 ? `Paybill ${m.shortcode}` : maskPhone(m.shortcode)}</div>
        <div className="xc-bottom">
          <div><span>Account name</span><b>{holder}</b></div>
          <span className="xc-op">{m.kind === "mpesa" ? "Safaricom" : "Airtel Kenya"}</span>
        </div>
      </div>
    );
  }

  if (m.kind === "bank") {
    return (
      <div className={cls} role="img" aria-label={aria}>
        <span className="xc-sheen" aria-hidden="true" />
        <div className="xc-top">
          <span className="xc-bank">{m.provider ?? "Bank account"}</span>
          {m.is_default ? <span className="xc-default">Default</span> : <span className="xc-kind">Bank account</span>}
        </div>
        <div className="xc-number">Account •••• {m.last4 ?? "••••"}</div>
        <div className="xc-bottom">
          <div><span>Account name</span><b>{holder}</b></div>
          {m.branch && <div><span>Branch</span><b>{m.branch}</b></div>}
        </div>
      </div>
    );
  }

  const net = networkFrom(m.provider);
  return (
    <div className={`${cls} ${net ?? "plain"}`} role="img" aria-label={aria}>
      <span className="xc-stripes" aria-hidden="true" />
      <span className="xc-slant" aria-hidden="true" />
      <span className="xc-sheen" aria-hidden="true" />
      <div className="xc-top">
        <span className="xc-bank">{m.issuer ?? "MatXchange"}<em>Debit</em></span>
        {m.is_default && <span className="xc-default">Default</span>}
      </div>
      <div className="xc-mid"><Chip /><Contactless /></div>
      <div className="xc-number">•••• •••• •••• {m.last4 ?? "••••"}</div>
      <div className="xc-bottom">
        <div><span>Card holder</span><b>{holder}</b></div>
        <div><span>Valid thru</span><b>{m.expiry ?? "••/••"}</b></div>
        <NetworkMark kind={net} />
      </div>
    </div>
  );
}
