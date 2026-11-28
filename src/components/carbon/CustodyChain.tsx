// Chain of custody for carbon evidence: each stage a kilo passes through, with its number.
export type CustodyStep = { k: string; title: string; value: string; detail: string };

export default function CustodyChain({ steps }: { steps: CustodyStep[] }) {
  return (
    <ol className="custody" aria-label="Chain of custody">
      {steps.map((s, i) => (
        <li key={s.k}>
          <span className="custody-n">{String(i + 1).padStart(2, "0")}</span>
          <span className="custody-t">{s.title}</span>
          <b>{s.value}</b>
          <span className="custody-d">{s.detail}</span>
        </li>
      ))}
    </ol>
  );
}
