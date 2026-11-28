const TONE: Record<string, "good" | "warn" | "bad" | ""> = {
  paid: "good", verified: "good", delivered: "good", accepted: "good", sold: "good", available: "good", posted: "good",
  queued: "warn", processing: "warn", pending_approval: "warn", listed: "warn", open: "warn", unpaid: "warn",
  dispatched: "warn", confirmed: "warn",
  failed: "bad", cancelled: "bad", reversed: "bad", rejected: "bad", void: "bad",
};

export default function Status({ s }: { s: string | null | undefined }) {
  if (!s) return null;
  return <span className={`pill ${TONE[s] ?? ""}`}>{s.replace(/_/g, " ")}</span>;
}
