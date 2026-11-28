export const kes = (cents: number | null | undefined) =>
  cents == null ? "—" : "KES " + (Number(cents) / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 });

export const kesPerKg = (cents: number | null | undefined) =>
  cents == null ? "—" : "KES " + (Number(cents) / 100).toLocaleString("en-KE", { maximumFractionDigits: 2 }) + "/kg";

export const kg = (v: number | string | null | undefined) =>
  v == null ? "—" : Number(v).toLocaleString("en-KE", { maximumFractionDigits: 1 }) + " kg";

export const when = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" }) : "—";

export const day = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-KE", { dateStyle: "medium", timeZone: "Africa/Nairobi" }) : "—";

/** 07XXXXXXXX / +2547… / 2547… → 2547XXXXXXXX, or null if not a Kenyan mobile number. */
export function normalisePhone(input: string): string | null {
  const d = input.replace(/\D/g, "");
  const m = d.match(/^(?:254|0)?([71]\d{8})$/);
  return m ? "254" + m[1] : null;
}

/** "12.5" KES → 1250 cents */
export const toCents = (kesText: string | FormDataEntryValue | null) => Math.round(Number(kesText ?? 0) * 100);
