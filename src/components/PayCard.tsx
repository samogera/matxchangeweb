// Visual payment-method card (M-Pesa float, bank account or payment card). Only masked digits are ever shown or stored.
export type Method = {
  id: string; kind: "mpesa" | "bank" | "card"; label: string; provider: string | null; holder_name: string | null;
  last4: string | null; shortcode: string | null; branch: string | null; expiry: string | null; is_default: boolean;
};

export default function PayCard({ m, selected }: { m: Method; selected?: boolean }) {
  return (
    <div className={`paycard ${m.kind}${selected ? " selected" : ""}`}>
      <div className="pc-top">
        <span className="pc-provider">{m.kind === "mpesa" ? "M-PESA" : (m.provider ?? (m.kind === "bank" ? "Bank" : "Card"))}</span>
        {m.is_default && <span className="pc-default">Default</span>}
      </div>
      {m.kind === "card" && (
        <>
          <span className="pc-chip" aria-hidden="true" />
          <svg className="pc-wave" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7a7 7 0 0 1 0 10M12 4.5a11 11 0 0 1 0 15M16 2a15 15 0 0 1 0 20" /></svg>
        </>
      )}
      <div className="pc-number">
        {m.kind === "mpesa" ? `Shortcode ${m.shortcode ?? "—"}` : `•••• •••• •••• ${m.last4 ?? "••••"}`}
      </div>
      <div className="pc-bottom">
        <div><span>{m.kind === "card" ? "Card holder" : "Account"}</span><b>{m.holder_name ?? m.label}</b></div>
        {m.kind === "card" && <div><span>Expires</span><b>{m.expiry ?? "—"}</b></div>}
        {m.kind === "bank" && m.branch && <div><span>Branch</span><b>{m.branch}</b></div>}
      </div>
      {m.kind === "card" && m.provider && <span className="pc-brand" aria-hidden="true">{m.provider.toUpperCase()}</span>}
    </div>
  );
}
