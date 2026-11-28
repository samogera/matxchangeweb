const TONE: Record<string, "good" | "warn" | "bad" | "copper" | ""> = {
  paid: "good", verified: "good", delivered: "good", accepted: "good", sold: "good", available: "good", posted: "good",
  arrived: "good", actioned: "good",
  queued: "warn", processing: "warn", pending_approval: "warn", listed: "warn", open: "warn", unpaid: "warn",
  dispatched: "copper", confirmed: "warn", loading: "warn", submitted: "warn",
  in_transit: "copper", on_trip: "copper", under_review: "copper",
  failed: "bad", cancelled: "bad", reversed: "bad", rejected: "bad", void: "bad",
};
const LABEL: Record<string, string> = {
  in_transit: "on the road", pending_approval: "needs approval", under_review: "under review", actioned: "action taken", on_trip: "on a trip",
};

export default function Status({ s }: { s: string | null | undefined }) {
  if (!s) return null;
  return <span className={`pill ${TONE[s] ?? ""}`}>{LABEL[s] ?? s.replace(/_/g, " ")}</span>;
}
