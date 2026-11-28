export const KIND_LABEL: Record<string, string> = {
  illegal_dumping: "Illegal dumping", collection_request: "Pickup request", overflowing_point: "Overflowing point",
  contamination: "Contamination", spill: "Spill or leak", other: "Other",
};
export const REPORT_STEPS: [string, string, string][] = [
  ["submitted", "Submitted", "Report received"],
  ["under_review", "Under review", "A regulator or the MatXchange team is looking at it"],
  ["actioned", "Action taken", "Crew sent, pickup booked or offender notified"],
  ["closed", "Closed", "Resolved and checked"],
];
