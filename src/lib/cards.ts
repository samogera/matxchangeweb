// Card network from the first digits (IIN/BIN, ISO/IEC 7812), and masking helpers. Full numbers are never stored.
export type Network =
  | "visa" | "mastercard" | "amex" | "discover" | "unionpay" | "jcb" | "diners"
  | "maestro" | "verve" | "rupay" | "elo" | "mir" | null;

type Rule = { net: Exclude<Network, null>; re: RegExp; lengths: number[] };

// Most specific prefixes first: Verve, Elo, RuPay and Mir share leading digits with the big networks.
const RULES: Rule[] = [
  { net: "verve", re: /^(50(6[01]\d\d|7[89]\d\d)|6500(0[2-9]|1\d|2[0-7]))/, lengths: [16, 18, 19] },
  { net: "elo", re: /^(4011(78|79)|43(1274|8935)|45(1416|7393|763[12])|504175|627780|636(297|368)|650(4|5|7|9)|6516|6550)/, lengths: [16] },
  { net: "mir", re: /^220[0-4]/, lengths: [16, 17, 18, 19] },
  { net: "rupay", re: /^(60(?!11)|65(2[12])|82|508)/, lengths: [16] },
  { net: "visa", re: /^4/, lengths: [13, 16, 19] },
  { net: "mastercard", re: /^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)/, lengths: [16] },
  { net: "amex", re: /^3[47]/, lengths: [15] },
  { net: "jcb", re: /^35(2[89]|[3-8]\d)/, lengths: [16, 17, 18, 19] },
  { net: "diners", re: /^(30[0-5]|309|36|3[89])/, lengths: [14, 15, 16, 17, 18, 19] },
  { net: "discover", re: /^(6011|64[4-9]|65)/, lengths: [16, 17, 18, 19] },
  { net: "unionpay", re: /^(62|81)/, lengths: [16, 17, 18, 19] },
  { net: "maestro", re: /^(5[06-8]|6\d)/, lengths: [12, 13, 14, 15, 16, 17, 18, 19] },
];

export function detectNetwork(input: string): Network {
  const n = input.replace(/\D/g, "");
  if (!n) return null;
  return RULES.find((r) => r.re.test(n))?.net ?? null;
}

export const networkName: Record<Exclude<Network, null>, string> = {
  visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover", unionpay: "UnionPay",
  jcb: "JCB", diners: "Diners Club", maestro: "Maestro", verve: "Verve", rupay: "RuPay", elo: "Elo", mir: "Mir",
};

/** Allowed number lengths for a network (12–19 when the network is unknown). */
export function cardLengths(net: Network): number[] {
  return RULES.find((r) => r.net === net)?.lengths ?? [12, 13, 14, 15, 16, 17, 18, 19];
}

/** Longest number the network allows, for the input's maximum. */
export const maxCardLength = (net: Network) => Math.max(...cardLengths(net));

/** Groups digits the way they are printed on the card: Amex 4-6-5, Diners 4-6-4, others in fours. */
export function formatCardNumber(input: string): string {
  const d = input.replace(/\D/g, "");
  const net = detectNetwork(d);
  const d2 = d.slice(0, maxCardLength(net));
  if (net === "amex" || (net === "diners" && d2.length <= 14)) {
    return [d2.slice(0, 4), d2.slice(4, 10), d2.slice(10, 15)].filter(Boolean).join(" ");
  }
  return d2.replace(/(\d{4})(?=\d)/g, "$1 ");
}

/** Security code length: 4 for American Express, 3 for the rest. */
export const cvcLength = (net: Network) => (net === "amex" ? 4 : 3);

/** Card number check: right length for its network and a valid Luhn check digit. */
export function validCard(input: string): { ok: boolean; reason?: "length" | "luhn" } {
  const d = input.replace(/\D/g, "");
  const net = detectNetwork(d);
  if (!cardLengths(net).includes(d.length)) return { ok: false, reason: "length" };
  if (!luhn(d)) return { ok: false, reason: "luhn" };
  return { ok: true };
}

export function networkFrom(provider: string | null): Network {
  const s = (provider ?? "").toLowerCase();
  if (s.includes("visa")) return "visa";
  if (s.includes("master")) return "mastercard";
  if (s.includes("amex") || s.includes("american")) return "amex";
  if (s.includes("union")) return "unionpay";
  if (s.includes("discover")) return "discover";
  if (s.includes("jcb")) return "jcb";
  if (s.includes("diners")) return "diners";
  if (s.includes("maestro")) return "maestro";
  if (s.includes("verve")) return "verve";
  if (s.includes("rupay")) return "rupay";
  if (s.includes("elo")) return "elo";
  if (s.includes("mir")) return "mir";
  return null;
}

/** Luhn check, so a mistyped card number is caught before saving. */
export function luhn(input: string): boolean {
  const d = input.replace(/\D/g, "");
  if (d.length < 12) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let x = Number(d[d.length - 1 - i]);
    if (i % 2) { x *= 2; if (x > 9) x -= 9; }
    sum += x;
  }
  return sum % 10 === 0;
}

/** 254712345678 → +254 712 ••• 678 */
export function maskPhone(p: string | null): string {
  const d = (p ?? "").replace(/\D/g, "");
  if (d.length < 9) return "Number not set";
  const local = d.startsWith("254") ? d.slice(3) : d.replace(/^0/, "");
  return `+254 ${local.slice(0, 3)} ••• ${local.slice(-3)}`;
}
