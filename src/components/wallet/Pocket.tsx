import "./wallet.css";
import PayCard, { type Method } from "../PayCard";

/** A dark wallet with the real payment cards peeking out and a frosted-glass balance front. */
export default function Pocket({ label, amountCents, caption, methods = [] }: {
  label: string; amountCents: number; caption?: React.ReactNode; methods?: Method[];
}) {
  const neg = amountCents < 0;
  const abs = Math.abs(amountCents);
  const whole = Math.trunc(abs / 100).toLocaleString("en-KE");
  const cents = String(abs % 100).padStart(2, "0");
  return (
    <div className="pocket">
      <div className="pocket-back" aria-hidden="true">
        <span className="pocket-title">Wallet</span>
        {methods.slice(0, 3).map((m, i) => <div key={m.id} className={`pocket-card c${i}`}><PayCard m={m} compact /></div>)}
      </div>
      <div className="pocket-front">
        <span className="l">{label}</span>
        <span className="v">{neg ? "−" : ""}<small>KES</small> {whole}<em>.{cents}</em></span>
        {caption && <span className="cap">{caption}</span>}
      </div>
    </div>
  );
}
