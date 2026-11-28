// Card network from the first digits (IIN), and masking helpers. Full numbers are never stored.
export type Network = "visa" | "mastercard" | "amex" | "unionpay" | "discover" | null;

export function detectNetwork(input: string): Network {
  const n = input.replace(/\D/g, "");
  if (/^4/.test(n)) return "visa";
  if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)/.test(n)) return "mastercard";
  if (/^3[47]/.test(n)) return "amex";
  if (/^62/.test(n)) return "unionpay";
  if (/^(6011|65|64[4-9])/.test(n)) return "discover";
  return null;
}

export const networkName: Record<Exclude<Network, null>, string> = {
  visa: "Visa", mastercard: "Mastercard", amex: "American Express", unionpay: "UnionPay", discover: "Discover",
};

export function networkFrom(provider: string | null): Network {
  const s = (provider ?? "").toLowerCase();
  if (s.includes("visa")) return "visa";
  if (s.includes("master")) return "mastercard";
  if (s.includes("amex") || s.includes("american")) return "amex";
  if (s.includes("union")) return "unionpay";
  if (s.includes("discover")) return "discover";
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
