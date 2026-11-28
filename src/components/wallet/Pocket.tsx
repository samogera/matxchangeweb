import "./wallet.css";

/** A dark wallet pocket with cards peeking out and a frosted-glass balance front. */
export default function Pocket({ label, amountCents, caption, cards = ["card", "bank", "mpesa"] }: {
  label: string; amountCents: number; caption?: React.ReactNode; cards?: ("card" | "bank" | "mpesa")[];
}) {
  const neg = amountCents < 0;
  const abs = Math.abs(amountCents);
  const whole = Math.trunc(abs / 100).toLocaleString("en-KE");
  const cents = String(abs % 100).padStart(2, "0");
  return (
    <div className="pocket">
      <div className="pocket-back" aria-hidden="true">
        <span className="pocket-title">Wallet</span>
        {cards.slice(0, 3).map((k, i) => <span key={i} className={`pocket-card ${k} c${i}`} />)}
      </div>
      <div className="pocket-front">
        <span className="l">{label}</span>
        <span className="v">{neg ? "−" : ""}<small>KES</small> {whole}<em>.{cents}</em></span>
        {caption && <span className="cap">{caption}</span>}
      </div>
    </div>
  );
}
