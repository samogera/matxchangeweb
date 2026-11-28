// Origin ──●──▶ destination line with the truck placed by trip status.
const POS: Record<string, number> = { planned: 0, loading: 6, in_transit: 55, arrived: 100, delivered: 100, cancelled: 0 };

export default function TripProgress({ status, from, to }: { status: string; from: string; to: string }) {
  const pos = POS[status] ?? 0;
  return (
    <div className="trip-progress" aria-label={`${from} to ${to}, ${status.replace("_", " ")}`}>
      <div className="tp-track">
        <span className="tp-done" style={{ width: `${pos}%` }} />
        <span className="tp-dot start" />
        <span className="tp-truck" style={{ left: `${pos}%` }} aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M2 6h11v9H2zM13 9h5l4 4v2h-9zM6 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4M17 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4" /></svg>
        </span>
        <span className="tp-dot end" />
      </div>
      <div className="tp-ends"><span>{from}</span><span>{to}</span></div>
    </div>
  );
}
