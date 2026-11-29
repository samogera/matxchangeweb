export type ReceiptLine = { material: string; weight_kg: number; unit_cents: number; amount_cents: number; manual?: boolean };
export type ReceiptData = {
  receipt_no: string; at: string; org: string; site?: string | null; collector: string; phone?: string | null;
  lines: ReceiptLine[]; total_kg: number; total_cents: number; payout?: string | null; mpesa?: string | null; reversed?: boolean;
};

const money = (c: number) => `KES ${(c / 100).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const PAYOUT: Record<string, string> = { paid: "Paid on M-Pesa", queued: "M-Pesa payment on the way", sending: "M-Pesa payment on the way", pending_approval: "Waiting for finance approval", failed: "Payment failed, the yard will retry", cancelled: "Cancelled" };

/** Code 128-looking bars from the receipt number: decorative but stable per receipt. */
function Bars({ text }: { text: string }) {
  let x = 0; const bars: [number, number][] = [];
  for (const ch of `*${text}*`) {
    const c = ch.charCodeAt(0);
    for (let i = 0; i < 6; i++) { const w = ((c >> i) & 1) + 1; if (i % 2 === 0) bars.push([x, w]); x += w + (i % 2 ? 1 : 0); }
    x += 2;
  }
  return (
    <svg className="rs-bars" viewBox={`0 0 ${x} 30`} preserveAspectRatio="none" aria-hidden="true">
      {bars.map(([bx, w], i) => <rect key={i} x={bx} width={w} height="30" />)}
    </svg>
  );
}

/** The paper receipt a collector gets for a weigh-in. */
export default function ReceiptSlip({ r, printing }: { r: ReceiptData; printing?: boolean }) {
  const d = new Date(r.at);
  return (
    <div className={`rs-wrap${printing ? " printing" : ""}`}>
      {printing && (
        <div className="lp3" aria-hidden="true">
          <div className="lp3-top"><span className="lp3-seam" /><span className="lp3-brand">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/brand/mx-logo.png" alt="" width={18} height={18} />Mat<b>X</b>change</span><span className="lp3-grille"><i /><i /><i /><i /></span><span className="lp3-led" /><span className="lp3-key" /></div>
          <div className="lp3-front"><span className="lp3-blade" /><span className="lp3-slot"><i /></span></div>
          <div className="lp3-base"><span /><span /></div>
          <div className="lp3-floor" />
        </div>
      )}
      <div className={printing ? "rs-feed" : undefined}><article className="rs" id="receipt-slip" aria-label={`Receipt ${r.receipt_no}`}>
        <header className="rs-head">
          <div className="rs-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/mx-logo.png" alt="MatXchange" width={28} height={28} />
            <div><b>{r.org}</b>{r.site && <span>{r.site}</span>}</div>
          </div>
          <time dateTime={r.at}>{d.toLocaleDateString("en-KE", { day: "2-digit", month: "short", year: "numeric" })}<br />{d.toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" })}</time>
        </header>
        <div className="rs-meta">
          <div><span>Receipt</span><b>{r.receipt_no}</b></div>
          <div><span>Collector</span><b>{r.collector}</b>{r.phone && <small>{r.phone}</small>}</div>
        </div>
        <table className="rs-lines">
          <thead><tr><th>Material</th><th>Weight</th><th>Amount</th></tr></thead>
          <tbody>
            {r.lines.map((l, i) => (
              <tr key={i}>
                <td>{l.material}<small>{(l.unit_cents / 100).toLocaleString("en-KE", { maximumFractionDigits: 2 })} per kg{l.manual ? " · typed" : ""}</small></td>
                <td>{Number(l.weight_kg).toLocaleString("en-KE", { maximumFractionDigits: 1 })} kg</td>
                <td>{money(l.amount_cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="rs-total"><span>Total paid to collector</span><b>{money(r.total_cents)}</b></div>
        <p className="rs-pay">{r.reversed ? "This receipt was reversed." : PAYOUT[r.payout ?? ""] ?? "Recorded"}{r.mpesa ? ` · ${r.mpesa}` : ""}</p>
        <div className="rs-tear" aria-hidden="true" />
        <footer className="rs-foot">
          <Bars text={r.receipt_no} />
          <span>{r.receipt_no} · {Number(r.total_kg).toLocaleString("en-KE", { maximumFractionDigits: 1 })} kg recovered · matxchange.co.ke</span>
        </footer>
      </article></div>
    </div>
  );
}

export function receiptText(r: ReceiptData) {
  const d = new Date(r.at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" });
  return [
    `MatXchange receipt ${r.receipt_no}`, `${r.org}${r.site ? `, ${r.site}` : ""}`, d, `Collector: ${r.collector}`, "",
    ...r.lines.map((l) => `${l.material}: ${Number(l.weight_kg).toFixed(1)} kg x KES ${(l.unit_cents / 100).toFixed(2)} = ${money(l.amount_cents)}`),
    "", `Total: ${Number(r.total_kg).toFixed(1)} kg, ${money(r.total_cents)}`,
    r.reversed ? "Reversed" : `${PAYOUT[r.payout ?? ""] ?? "Recorded"}${r.mpesa ? ` (${r.mpesa})` : ""}`,
  ].join("\n");
}
