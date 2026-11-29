"use client";
import { useState, useTransition } from "react";
import { deleteAccount } from "./actions";

/** Danger zone: the user types DELETE, we remove the account and sign them out. */
export default function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className="card danger-zone">
      <div>
        <h2>Delete your account</h2>
        <p>Your profile, sign-in, saved payment methods and notifications are removed straight away. Receipts and payments you were part of stay with the organization for 7 years, as the law requires, without your name on them.</p>
      </div>
      {!open ? (
        <button type="button" className="danger" onClick={() => setOpen(true)}>Delete account</button>
      ) : (
        <form className="dz-confirm" onSubmit={(e) => {
          e.preventDefault(); setErr(null);
          start(async () => { const r = await deleteAccount(text); if (r?.error) setErr(r.error); else window.location.href = "/?deleted=1"; });
        }}>
          <label>Type DELETE to confirm<input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoFocus /></label>
          <div className="dz-actions">
            <button type="button" className="secondary" onClick={() => { setOpen(false); setText(""); }}>Keep my account</button>
            <button className="danger" disabled={text.trim().toUpperCase() !== "DELETE" || pending}>{pending ? "Deleting…" : "Delete forever"}</button>
          </div>
          {err && <p className="msg err" role="alert">{err}</p>}
        </form>
      )}
    </section>
  );
}
