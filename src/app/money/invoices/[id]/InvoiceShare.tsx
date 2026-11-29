"use client";
import { useState } from "react";

/** Download as PDF (print), send by email, WhatsApp or SMS, or copy. */
export default function InvoiceShare({ number, text, email, phone }: { number: string; text: string; email: string | null; phone: string | null }) {
  const [copied, setCopied] = useState(false);
  const enc = encodeURIComponent(`${text}\n\n${typeof location !== "undefined" ? location.href : ""}`);
  const p = (phone ?? "").replace(/\D/g, "");
  return (
    <div className="iv-share">
      <button type="button" onClick={() => window.print()}>Download PDF</button>
      <a className="btn secondary" href={`mailto:${email ?? ""}?subject=${encodeURIComponent(`Invoice ${number}`)}&body=${enc}`}>Email</a>
      <a className="btn secondary" href={`https://wa.me/${p}?text=${enc}`} target="_blank" rel="noreferrer">WhatsApp</a>
      <a className="btn secondary" href={`sms:${p ? `+${p}` : ""}?body=${enc}`}>SMS</a>
      <button type="button" className="secondary" onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* blocked */ } }}>{copied ? "Copied" : "Copy text"}</button>
    </div>
  );
}
