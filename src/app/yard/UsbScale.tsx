"use client";
import { useEffect, useRef, useState } from "react";
import { kes } from "@/lib/format";

// A digital scale plugged into this computer by USB or serial cable, read straight in the browser
// (Chrome or Edge). Settings are kept on this device, because the scale is attached to it.
type Settings = { baud: number; auto: boolean; minKg: number };
const KEY = "mx-usb-scale";
const DEFAULTS: Settings = { baud: 9600, auto: true, minKg: 0.5 };
type SerialPortLike = { open: (o: { baudRate: number }) => Promise<void>; close: () => Promise<void>; readable: ReadableStream<Uint8Array> | null };

export default function UsbScale({ onWeight, ready, unitCents }: { onWeight: (kg: number) => boolean; ready: boolean; unitCents: number }) {
  const [supported, setSupported] = useState(false);
  const [cfg, setCfg] = useState<Settings>(DEFAULTS);
  const [port, setPort] = useState<SerialPortLike | null>(null);
  const [kg, setKg] = useState<number | null>(null);
  const [stable, setStable] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const reader = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);
  const hist = useRef<number[]>([]);
  const lastAdded = useRef<number | null>(null);
  const cfgRef = useRef(cfg); cfgRef.current = cfg;
  const readyRef = useRef(ready); readyRef.current = ready;
  const addRef = useRef(onWeight); addRef.current = onWeight;

  useEffect(() => {
    setSupported(typeof navigator !== "undefined" && "serial" in navigator);
    try { const s = localStorage.getItem(KEY); if (s) setCfg({ ...DEFAULTS, ...JSON.parse(s) }); } catch { /* defaults */ }
  }, []);
  const save = (c: Settings) => { setCfg(c); try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* private mode */ } };

  // Most scales print lines like "ST,GS,+  0012.45kg" or "   12.4 kg". Take the number, and treat
  // three equal readings in a row as stable.
  const handle = (line: string) => {
    const m = line.replace(/,/g, " ").match(/([-+]?\s*\d+(?:\.\d+)?)\s*(kg|g|lb)?/i);
    if (!m) return;
    let v = Number(m[1].replace(/\s/g, ""));
    if (m[2]?.toLowerCase() === "g") v /= 1000;
    if (m[2]?.toLowerCase() === "lb") v *= 0.4536;
    v = Math.round(v * 10) / 10;
    setKg(v);
    const h = [...hist.current, v].slice(-3); hist.current = h;
    const st = h.length === 3 && h.every((x) => Math.abs(x - h[0]) < 0.05) && !/US|unstable/i.test(line);
    setStable(st);
    if (st && v < cfgRef.current.minKg) lastAdded.current = null; // load taken off: ready for the next one
    if (st && cfgRef.current.auto && readyRef.current && v >= cfgRef.current.minKg && lastAdded.current !== v) {
      if (addRef.current(v)) { lastAdded.current = v; setMsg(`Added ${v} kg automatically. Take the load off for the next one.`); }
    }
  };

  async function connect() {
    setMsg(null);
    try {
      const serial = (navigator as unknown as { serial: { requestPort: () => Promise<SerialPortLike> } }).serial;
      const p = await serial.requestPort();
      await p.open({ baudRate: cfg.baud });
      setPort(p);
      const dec = new TextDecoder();
      let buf = "";
      reader.current = p.readable!.getReader();
      (async () => {
        try {
          for (;;) {
            const { value, done } = await reader.current!.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            const parts = buf.split(/\r?\n|\r/); buf = parts.pop() ?? "";
            parts.forEach((l) => l.trim() && handle(l));
          }
        } catch { setMsg("The scale disconnected."); }
      })();
    } catch (e) {
      setMsg(e instanceof Error && /No port selected/i.test(e.message) ? null : "Couldn't open the scale. Check the cable and the speed (baud rate) in settings.");
    }
  }
  async function disconnect() {
    try { await reader.current?.cancel(); await port?.close(); } catch { /* already closed */ }
    setPort(null); setKg(null); setStable(false);
  }

  if (!supported) {
    return <p className="usb-note">To read a USB or serial scale automatically, open this page in Chrome or Edge on the computer the scale is plugged into.</p>;
  }
  return (
    <div className={`usb${port ? " on" : ""}`}>
      <div className="usb-top">
        <span className={`usb-dot${port ? (stable ? " stable" : " live") : ""}`} aria-hidden="true" />
        <b>{port ? (stable ? "Scale steady" : "Reading the scale…") : "Digital scale"}</b>
        <span className="spacer" />
        {port ? <button type="button" className="secondary sm" onClick={disconnect}>Disconnect</button> : <button type="button" className="sm" onClick={connect}>Connect scale</button>}
      </div>
      {port && (
        <div className="usb-read">
          <span className="usb-kg">{kg != null ? kg.toFixed(1) : "0.0"}<small>kg</small></span>
          <span className="usb-pay">{kg && unitCents ? `≈ ${kes(Math.round(kg * unitCents))}` : ""}</span>
          {!cfg.auto && <button type="button" disabled={!stable || !kg} onClick={() => kg && onWeight(kg)}>Add {kg ?? 0} kg</button>}
        </div>
      )}
      <details className="usb-set">
        <summary>Scale settings</summary>
        <label className="ck-inline"><input type="checkbox" checked={cfg.auto} onChange={(e) => save({ ...cfg, auto: e.target.checked })} /> Add the weight automatically when the scale is steady</label>
        <div className="usb-row">
          <label>Speed (baud)<select value={cfg.baud} onChange={(e) => save({ ...cfg, baud: Number(e.target.value) })}>{[1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200].map((b) => <option key={b}>{b}</option>)}</select></label>
          <label>Ignore loads under (kg)<input inputMode="decimal" value={cfg.minKg} onChange={(e) => save({ ...cfg, minKg: Number(e.target.value) || 0 })} /></label>
        </div>
        <p className="cell-sub">Works with platform and bench scales that send their reading over USB or RS-232 (most indicators do, at 9600 baud). Saved on this computer only.</p>
      </details>
      {msg && <p className="usb-msg" role="status">{msg}</p>}
    </div>
  );
}
