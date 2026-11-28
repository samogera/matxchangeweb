"use client";
import { useState } from "react";

/** Labelled input; password fields get a show/hide toggle. */
export default function Field({ label, type = "text", value, onChange, aside, ...rest }: {
  label: string; type?: string; value: string; onChange: (v: string) => void; aside?: React.ReactNode;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type">) {
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <label className="authx-field">
      <span className="authx-labelrow"><span>{label}</span>{aside}</span>
      <div className="authx-input">
        <input type={isPw && show ? "text" : type} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
        {isPw && (
          <button type="button" className="authx-eye" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
            {show ? "Hide" : "Show"}
          </button>
        )}
      </div>
    </label>
  );
}
