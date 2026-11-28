"use client";
import { useState } from "react";

/** Labelled input; password fields get an eye toggle. */
export default function Field({ label, type = "text", value, onChange, aside, ...rest }: {
  label: string; type?: string; value: string; onChange: (v: string) => void; aside?: React.ReactNode;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type">) {
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <label className="authx-field">
      <span className="authx-labelrow"><span>{label}</span>{aside}</span>
      <div className={`authx-input${isPw ? " pw" : ""}`}>
        <input type={isPw && show ? "text" : type} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
        {isPw && (
          <button type="button" className="authx-eye" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
            {show
              ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3.2 4.1M6.1 6.6A17 17 0 0 0 2.5 12s3.5 7 9.5 7a9.6 9.6 0 0 0 4.7-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>
              : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" /><circle cx="12" cy="12" r="3" /></svg>}
          </button>
        )}
      </div>
    </label>
  );
}
