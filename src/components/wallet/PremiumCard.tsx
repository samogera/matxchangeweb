import "./wallet.css";

/** Black card with a copper gradient panel, like a premium banking card. */
export default function PremiumCard({ amount, label, title, subtitle, on = true }: { amount: string; label: string; title: string; subtitle?: string; on?: boolean }) {
  return (
    <div className="premium">
      <svg className="premium-panel" viewBox="0 0 400 150" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5a2c05" /><stop offset=".35" stopColor="#c87a32" /><stop offset=".55" stopColor="#f0a556" /><stop offset="1" stopColor="#7a3d0b" /></linearGradient>
          <linearGradient id="ps" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".35" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        </defs>
        <path d="M18 0H382a18 18 0 0 1 18 18V110a22 22 0 0 1-22 22H232c-26 0-34-28-60-28H22A22 22 0 0 1 0 82V18A18 18 0 0 1 18 0z" fill="url(#pg)" />
        <path d="M60 0 L140 0 L60 104 L-20 104Z" fill="url(#ps)" opacity=".55" />
      </svg>
      <span className="premium-rings" aria-hidden="true"><i /><i /></span>
      <div className="premium-amount"><b>{amount}</b><span>{label}</span></div>
      <div className="premium-text"><b>{title}</b>{subtitle && <span>{subtitle}</span>}</div>
      <span className={`premium-toggle ${on ? "on" : ""}`} aria-hidden="true"><i /></span>
      <span className="premium-edge" aria-hidden="true" />
    </div>
  );
}
