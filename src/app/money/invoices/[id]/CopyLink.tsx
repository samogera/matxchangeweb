"use client";
import { useState } from "react";

export default function CopyLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="iv-paylink-row">
      <a href={url} target="_blank" rel="noreferrer">Open</a>
      <button type="button" className="secondary" onClick={async () => { try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* blocked */ } }}>{done ? "Copied" : "Copy link"}</button>
    </div>
  );
}
