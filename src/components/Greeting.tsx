// "Good morning, Samuel" in Nairobi time, with today's date.
export default function Greeting({ name, title, description, children }: {
  name: string | null; title?: string; description?: React.ReactNode; children?: React.ReactNode;
}) {
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Nairobi" }).format(now));
  const part = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const first = (name ?? "").trim().split(/\s+/)[0];
  const date = new Intl.DateTimeFormat("en-KE", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Nairobi" }).format(now);
  return (
    <header className="page-head greeting">
      <div className="titles">
        <div className="date">{date}</div>
        <h1>{part}{first ? `, ${first}` : ""}</h1>
        <p>{description ?? title}</p>
      </div>
      {children && <div className="actions">{children}</div>}
    </header>
  );
}
