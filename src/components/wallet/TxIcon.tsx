/** Small coloured tile for a transaction row. */
export default function TxIcon({ kind: k }: { kind: "mpesa" | "airtel" | "bank" | "card" | "in" | "out" }) {
  const kind = k === "airtel" ? "mpesa" : k;
  return (
    <span className={`tx-ic ${kind}`} aria-hidden="true">
      {kind === "mpesa" ? <svg viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M10 18h4M9 8l3 3 3-3" /></svg>
        : kind === "bank" ? <svg viewBox="0 0 24 24"><path d="M3 9l9-5 9 5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" /></svg>
        : kind === "card" ? <svg viewBox="0 0 24 24"><rect x="2.5" y="5.5" width="19" height="13" rx="2.5" /><path d="M2.5 10h19M6 15h4" /></svg>
        : kind === "in" ? <svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
        : <svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6" /></svg>}
    </span>
  );
}
