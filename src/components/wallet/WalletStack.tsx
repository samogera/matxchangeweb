"use client";
import { useState } from "react";
import PayCard, { type Method } from "../PayCard";

/** Overlapping cards; tap one behind to bring it to the front. */
export default function WalletStack({ methods, onPick }: { methods: Method[]; onPick?: (id: string) => void }) {
  const start = Math.max(0, methods.findIndex((m) => m.is_default));
  const [front, setFront] = useState(start);
  if (!methods.length) return null;
  const order = methods.map((_, i) => (i - front + methods.length) % methods.length);
  return (
    <div className="wstack" style={{ "--n": Math.min(methods.length, 4) } as React.CSSProperties}>
      {methods.map((m, i) => {
        const pos = order[i];
        if (pos > 3) return null;
        return (
          <button key={m.id} type="button" className="wstack-item" style={{ "--p": pos, zIndex: 10 - pos } as React.CSSProperties}
            onClick={() => { setFront(i); onPick?.(m.id); }} aria-label={pos === 0 ? `${m.label}, shown` : `Show ${m.label}`} aria-pressed={pos === 0}>
            <PayCard m={m} selected={false} />
          </button>
        );
      })}
    </div>
  );
}
