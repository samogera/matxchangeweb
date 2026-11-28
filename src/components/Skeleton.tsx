// Shimmering placeholder shown instantly while a page's data loads.
export default function Skeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="sk sk-title" />
      <div className="sk sk-sub" />
      <div className="grid">{[0, 1, 2, 3].map((i) => <div key={i} className="sk sk-kpi" />)}</div>
      <div className="split"><div className="sk sk-card" /><div className="sk sk-card" /></div>
    </div>
  );
}
