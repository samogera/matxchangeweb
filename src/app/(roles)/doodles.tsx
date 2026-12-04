// Chalk doodles for the role-page blackboards. Hand-drawn on purpose: lines wobble, ends overshoot
// and nothing is perfectly round, so they read as chalk rather than icons.
import type { ReactElement } from "react";

const D: Record<string, ReactElement> = {
  // A collector carrying a sack over the shoulder
  collector: (
    <>
      <path d="M39.4 12.3c0 3-2.3 5.4-5.3 5.3-3-.1-5.4-2.5-5.2-5.5.2-2.9 2.6-5.2 5.5-5 2.8.2 5 2.3 5 5.4" />
      <path d="M33.5 18.2c-.6 6-1 12.1-.4 18.4M33.3 36.4l-4.6 19.8M33.4 36.8l4.9 19.1M28.6 56.3l-2.6.1M38.3 56l2.6.3" />
      <path d="M33.6 22c-2.3-.8-4.3-2.6-5.2-5.1M33.4 23.4c2.7 1.5 4.6 4.6 5.1 8.2" />
      <path d="M28.2 16.6c-6.5-2.8-15.4 1.8-17 10.4-1.5 8 3.6 14.7 10.6 15 6.9.3 11.3-5.2 11.6-11.8" />
      <path d="M27.4 17l2.4-2.9M15.6 30.2c1.2 2.6 3.3 4.4 5.9 5" />
    </>
  ),
  // A wheelie bin with recycling arrows and a full bag beside it
  yard: (
    <>
      <path d="M12.8 24.8l3.4 29.6c.2 1.6 1.3 2.4 2.9 2.4h17.6c1.6 0 2.6-.9 2.8-2.5l3.1-29.5" />
      <path d="M10.6 24.7c11-.7 22.4-.5 34.2.2M11.4 24.4l1.2-5.2c8.9-.7 18.4-.6 30.5.3l1.3 5.1M23.2 19.1l.6-3.3c2.7-.4 5.6-.4 8.3.1l.6 3" />
      <path d="M19.4 55.4c-.1 2.3-1.9 4-4.2 3.9-2.2-.1-3.9-2-3.7-4.2.2-2.1 2-3.7 4.1-3.6 2.2.1 3.9 1.8 3.8 4.1" />
      <path d="M22.6 42.3a5.4 5.4 0 0 1 9.5-3.5M33 41.2a5.4 5.4 0 0 1-9.5 3.7M30.3 37.4l1.9 1.6.4-2.6M25.2 46.4l-1.9-1.7-.5 2.6" />
      <path d="M48.3 34.3c-4 2.3-6.8 7.7-6.6 12.9.2 5.8 4.4 9.7 10.1 9.8 6 .1 10.3-3.8 10.4-9.6.2-5.3-2.6-10.7-6.6-13" />
      <path d="M48.4 34.3c2.2-.6 4.4-.6 7.1 0M49.8 33.8l-3.6-4.7M53.4 33.9l3.5-4.5M46.6 45.8c.4 2.6 1.6 4.6 3.6 5.8" />
    </>
  ),
  // Three chasing recycling arrows
  recycler: (
    <>
      <path d="M24.6 22.3l5.1-8.6c1-1.6 3.4-1.7 4.4 0l6.5 10.9M36.4 24.8l4.4.4 1.5-4.1" />
      <path d="M45.3 31.5l5.6 9.4c1 1.7-.2 3.8-2.2 3.8H36.1M39.5 40.6l-3.7 4 3.9 3.5" />
      <path d="M27.4 44.8H15.6c-2-.1-3.2-2.2-2.2-3.9l6.2-10.7M15.2 32.5l4.4-2.4 2.1 4.2" />
      <path d="M26.3 22.9l-1.5-.4M47.2 34.7l.7-1.4M24.7 46.2l1.6.3" opacity=".55" />
    </>
  ),
  // The EPR loop: products made, sold, collected and recycled back into products
  producer: (
    <>
      <path d="M32 10.5c7.6.1 14.4 4.4 18.1 10.9M47 20.4l3.6 1.8.9-4" />
      <path d="M53.6 30.4c.5 7.9-3.2 15.3-9.7 19.5M46.6 46.2l-2.8 3.9 4 1.2" />
      <path d="M35.4 53.5c-7.9 1-15.5-2.4-20.3-8.4M17.8 46.2l-3.2-1.5.3 4" />
      <path d="M11.2 36.4c-1.4-7.6 1.5-15.3 7.5-20.3M15.6 18.4l3.6-2.6-3.6-1.8" />
      <text x="32.4" y="37.6" textAnchor="middle" className="rp-doodle-t">EPR</text>
    </>
  ),
  // A county office: columns, a pediment and a flag on top
  regulator: (
    <>
      <path d="M10.4 55.7c14.5-.3 28.9-.2 43.4.1M13 51.6h38.5" />
      <path d="M16.8 51.2l.3-19.5h6l-.2 19.7M28.9 51.4l.2-19.7h6.1l-.1 19.6M41 51.3l.1-19.6h6.1l.1 19.5" />
      <path d="M13.3 31.7c12.5-.3 25-.2 37.6.1M12.6 31.4c6.6-4.3 13-8.4 19.5-12.4 6.6 3.9 12.9 8 19.5 12.3" />
      <path d="M32.1 19.2l.1-12.9M32.3 6.6c3.2-1 5.6 1.3 8.8.3l-.2 6.2c-3 .9-5.7-1.3-8.6-.4" />
    </>
  ),
};

export default function Doodle({ icon }: { icon: string }) {
  const art = D[icon];
  if (!art) return null;
  return <svg className="rp-doodle" viewBox="0 0 64 64" aria-hidden="true">{art}</svg>;
}
