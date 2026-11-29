"use client";
import { useState } from "react";
import { receiptText, type ReceiptData } from "./ReceiptSlip";

const ICON: Record<string, string> = {
  pdf: "M6 3h9l5 5v13H6zM14 3v6h6M9 14h6M9 17h4",
  doc: "M6 3h9l5 5v13H6zM14 3v6h6M8.5 13l1.2 5 1.3-4 1.3 4 1.2-5",
  txt: "M6 3h9l5 5v13H6zM14 3v6h6M9 13h6M9 16h6M9 19h3",
  wa: "M4 20l1.3-4A8 8 0 1 1 8 18.7zM9 9c0 3 3 6 6 6l1.2-1.4-2-1-1 .8a4 4 0 0 1-2.6-2.6l.8-1-1-2z",
  x: "M5 4l14 16M19 4L5 20",
  sms: "M4 5h16v11H9l-5 4z",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  copy: "M8 8h11v13H8zM5 16V3h11",
  share: "M12 3v12M7 8l5-5 5 5M5 13v8h14v-8",
};
// Icons live in /public/brands as PNG (x, sms, email, copy, and whatsapp, word, pdf, text when added);
// until a file is there, a plain glyph on the brand colour is shown instead.
const BRAND: Record<string, string> = { pdf: "pdf", doc: "word", wa: "whatsapp", x: "x", sms: "sms", mail: "email", copy: "copy", txt: "text" };
function I({ k }: { k: string }) {
  const [img, setImg] = useState(!!BRAND[k]);
  return (
    <span className={`rsh-ico ${k}${img ? " img" : ""}`} aria-hidden="true">
      {img
        ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/brands/${BRAND[k]}.png`} alt="" onError={() => setImg(false)} />
        : <svg viewBox="0 0 24 24"><path d={ICON[k]} /></svg>}
      {!img && (k === "pdf" || k === "doc") && <em>{k === "pdf" ? "PDF" : "DOC"}</em>}
    </span>
  );
}

/** Every way to keep or send a receipt: PDF, Word, text, WhatsApp, X, SMS, email, copy, or the phone's share sheet. */
export default function ShareReceipt({ r }: { r: ReceiptData }) {
  const [done, setDone] = useState<string | null>(null);
  const text = receiptText(r);
  const enc = encodeURIComponent(text);
  const phone = (r.phone ?? "").replace(/\D/g, "");
  const file = (name: string, type: string, body: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([body], { type })); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const word = () => {
    const html = document.getElementById("receipt-slip")?.outerHTML ?? `<pre>${text}</pre>`;
    const css = [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules].map((c) => c.cssText).filter((c) => c.includes(".rs")); } catch { return []; } }).join("\n");
    file(`${r.receipt_no}.doc`, "application/msword", `<html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif}${css}</style></head><body>${html}</body></html>`);
  };
  const native = async () => {
    try { await navigator.share({ title: `Receipt ${r.receipt_no}`, text }); } catch { /* closed */ }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(text); setDone("Copied"); setTimeout(() => setDone(null), 1800); } catch { setDone("Couldn't copy"); } };

  const items: [string, string, () => void][] = [
    ["pdf", "PDF", () => window.print()],
    ["doc", "Word", word],
    ["txt", "Text file", () => file(`${r.receipt_no}.txt`, "text/plain;charset=utf-8", text)],
    ["wa", "WhatsApp", () => window.open(`https://wa.me/${phone}?text=${enc}`, "_blank")],
    ["sms", "SMS", () => { window.location.href = `sms:${phone ? `+${phone}` : ""}?body=${enc}`; }],
    ["x", "X", () => window.open(`https://x.com/intent/post?text=${encodeURIComponent(`Recycled ${Number(r.total_kg).toFixed(1)} kg with ${r.org} on MatXchange. Receipt ${r.receipt_no}`)}`, "_blank")],
    ["mail", "Email", () => { window.location.href = `mailto:?subject=${encodeURIComponent(`Receipt ${r.receipt_no}`)}&body=${enc}`; }],
    ["copy", done ?? "Copy text", copy],
  ];
  return (
    <div className="rsh no-print">
      {typeof navigator !== "undefined" && "share" in navigator && <button type="button" className="rsh-main" onClick={native}><I k="share" />Share</button>}
      <div className="rsh-grid">
        {items.map(([k, label, fn]) => <button key={k} type="button" className={`rsh-b ${k}`} onClick={fn}><I k={k} /><span>{label}</span></button>)}
      </div>
    </div>
  );
}
