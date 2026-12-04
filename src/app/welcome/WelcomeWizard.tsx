"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import Field from "@/components/auth/Field";
import { ROLE_CHOICES } from "@/lib/roles";

export default function WelcomeWizard({ name: initial, preset }: { name: string; preset?: string }) {
  const valid = ROLE_CHOICES.some((r) => r.key === preset);
  const router = useRouter();
  const [step, setStep] = useState(valid ? 1 : 0);
  const [who, setWho] = useState<string | null>(valid ? preset! : null);
  const [name, setName] = useState(initial);
  const [org, setOrg] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const choice = ROLE_CHOICES.find((r) => r.key === who);

  async function finish() {
    setBusy(true); setMsg(null);
    const { error } = await supabaseBrowser().rpc("request_access", { p_role: who, p_org: org || null, p_name: name || null });
    setBusy(false);
    if (error) return setMsg(error.message);
    router.replace("/"); router.refresh();
  }

  return (
    <div className="stack">
      <ol className="wsteps" aria-label="Progress">
        <li aria-current={step === 0 ? "step" : undefined} className={step > 0 ? "done" : ""}>Your role</li>
        <li aria-current={step === 1 ? "step" : undefined}>Your details</li>
      </ol>
      {step === 0 ? (
        <>
          <div className="rolegrid" role="radiogroup" aria-label="What best describes you?">
            {ROLE_CHOICES.map((r) => (
              <button key={r.key} type="button" role="radio" aria-checked={who === r.key} className="rolecard" onClick={() => setWho(r.key)}>
                <b>{r.label}</b><span className="rc-ck" aria-hidden="true" />
              </button>
            ))}
          </div>
          {(() => { const c = ROLE_CHOICES.find((x) => x.key === who); return c ? <p className="role-desc" aria-live="polite" key={c.key}><b>{c.label}:</b> {c.blurb}</p> : null; })()}
          <button className="big" disabled={!who} onClick={() => setStep(1)}>Continue</button>
        </>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); finish(); }}>
          <Field label="Your name" value={name} onChange={setName} autoComplete="name" required />
          {choice?.needsOrg && <Field label={choice.orgLabel ?? "Organization name"} value={org} onChange={setOrg} autoComplete="organization" required placeholder={choice.orgPlaceholder} />}
          <p className="authx-hint" style={{ textAlign: "left" }}>{choice?.after}</p>
          <div className="authx-row">
            <button type="button" className="linklike" onClick={() => setStep(0)}>Back</button>
            <span />
          </div>
          <button className="big" disabled={busy}>{busy ? "Saving…" : choice?.key === "collector" ? "Start collecting" : "Send request"}</button>
        </form>
      )}
      {msg && <div className="msg err" role="alert">{msg}</div>}
    </div>
  );
}
