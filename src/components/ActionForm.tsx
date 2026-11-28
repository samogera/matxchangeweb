"use client";
import { useActionState } from "react";
import type { ActionState } from "@/lib/actions";

/** A form bound to a server action that returns { error } or { ok }; shows the result under the button. */
export default function ActionForm({
  action,
  children,
  submit,
  variant,
  className = "inline",
  confirm,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  children?: React.ReactNode;
  submit: string;
  variant?: "secondary" | "danger";
  className?: string;
  confirm?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      <button type="submit" className={variant} disabled={pending}>
        {pending ? "Working…" : submit}
      </button>
      {state?.error && <div className="msg err">{state.error}</div>}
      {state?.ok && <div className="msg ok">{state.ok}</div>}
    </form>
  );
}
