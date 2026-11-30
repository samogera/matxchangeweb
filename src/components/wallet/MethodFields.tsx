"use client";
import { useState } from "react";
import PayCard from "../PayCard";
import { detectNetwork, formatCardNumber, maxCardLength, networkName, validCard } from "@/lib/cards";

/**
 * Fields for a new payout method with a live preview. For cards the full number is typed into an input
 * with no name, so it never leaves the browser: only the network and the last 4 digits are submitted.
 */
export default function MethodFields({ holder, allowFloat }: { holder?: string | null; allowFloat?: boolean }) {
  const [kind, setKind] = useState<"mpesa" | "airtel" | "bank" | "card">("mpesa");
  const [num, setNum] = useState("");
  const [name, setName] = useState(holder ?? "");
  const [issuer, setIssuer] = useState("");
  const [expiry, setExpiry] = useState("");
  const [phone, setPhone] = useState("");
  const digits = num.replace(/\D/g, "");
  const net = detectNetwork(digits);
  const brand = net ? networkName[net] : "";
  const check = validCard(digits);
  const cardOk = check.ok;
  const typedEnough = digits.length >= 12;
  const hint = !digits ? "Visa, Mastercard, Amex, UnionPay, JCB, Discover, Diners, Maestro, Verve, RuPay, Elo and Mir are detected as you type"
    : !brand ? (digits.length >= 6 ? "We don't recognise this card network. Check the first digits" : "Keep typing…")
    : !typedEnough ? `${brand} card`
    : cardOk ? `${brand} card · number looks right`
    : check.reason === "length" ? `${brand} card · keep typing or check the number of digits`
    : `${brand} card · check the number, one digit looks wrong`;

  return (
    <div className="mf">
      <div className="mf-preview">
        <PayCard m={{
          id: "preview", kind, label: name || "Account name", holder_name: name || "Your name",
          provider: kind === "card" ? brand || null : kind === "bank" ? issuer || "Bank" : null, issuer: issuer || null,
          last4: kind === "card" ? (digits.length >= 4 ? digits.slice(-4) : null) : digits.slice(-4) || null,
          shortcode: kind === "mpesa" || kind === "airtel" ? phone.replace(/\D/g, "") || null : null,
          branch: null, expiry: expiry || null, is_default: false,
        }} />
      </div>
      <div className="grid-form">
        <input type="hidden" name="kind" value={kind} />
        <fieldset className="mf-kinds">
          <legend>Paid through</legend>
          {([["mpesa", "M-Pesa"], ["airtel", "Airtel Money"], ["bank", "Bank account"], ["card", "Debit card"]] as const).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>
          ))}
        </fieldset>
        <label>{kind === "bank" ? "Account name" : kind === "card" ? "Name on card" : "Registered name"}
          <input name="holder_name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="cc-name" />
        </label>
        {(kind === "mpesa" || kind === "airtel") && (
          <label>{allowFloat && kind === "mpesa" ? "Phone number or paybill / till" : "Phone number"}
            <input name="number" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder={kind === "mpesa" ? "0712 345 678" : "0733 345 678"} required />
          </label>
        )}
        {kind === "bank" && (
          <>
            <label>Bank<input name="provider" value={issuer} onChange={(e) => setIssuer(e.target.value)} placeholder="Equity Bank" required /></label>
            <label>Account number<input value={num} onChange={(e) => setNum(e.target.value)} inputMode="numeric" placeholder="Only the last 4 are kept" required /></label>
            <input type="hidden" name="number" value={digits.slice(-4)} />
            <label>Branch<input name="branch" /></label>
          </>
        )}
        {kind === "card" && (
          <>
            <label>Card number
              <input value={formatCardNumber(num)} onChange={(e) => setNum(e.target.value.replace(/\D/g, "").slice(0, maxCardLength(net)))}
                inputMode="numeric" autoComplete="cc-number" maxLength={maxCardLength(net) + 4} placeholder="4000 0000 0000 0000" required
                aria-invalid={typedEnough && !cardOk} aria-describedby="card-hint" />
              <span id="card-hint" role="status" className={`mf-hint ${typedEnough || (digits.length >= 6 && !brand) ? (cardOk ? "ok" : "bad") : ""}`}>{hint}</span>
            </label>
            <input type="hidden" name="number" value={digits.slice(-4)} />
            <input type="hidden" name="provider" value={cardOk ? brand : ""} />
            <label>Issuing bank<input name="issuer" value={issuer} onChange={(e) => setIssuer(e.target.value)} placeholder="KCB" /></label>
            <label>Valid thru<input name="expiry" value={expiry} autoComplete="cc-exp" inputMode="numeric" placeholder="08/28" maxLength={5}
              onChange={(e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 4); setExpiry(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d); }} /></label>
          </>
        )}
        <p className="cell-sub" style={{ gridColumn: "1 / -1", margin: 0 }}>MatXchange keeps only the last 4 digits. Full card and account numbers never leave this page.</p>
      </div>
    </div>
  );
}
