/** Shared frame for policy pages: title, dates and an on-page contents list. */
export default function LegalDoc({ title, updated, summary, sections }: {
  title: string; updated: string; summary: React.ReactNode; sections: { id: string; h: string; body: React.ReactNode }[];
}) {
  return (
    <article className="legal-doc">
      <h1>{title}</h1>
      <p className="legal-date">Last updated {updated}</p>
      <div className="legal-summary">{summary}</div>
      <nav className="legal-toc" aria-label="On this page">
        <ol>{sections.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.h}</a></li>)}</ol>
      </nav>
      {sections.map((s, i) => (
        <section key={s.id} id={s.id}>
          <h2>{i + 1}. {s.h}</h2>
          {s.body}
        </section>
      ))}
    </article>
  );
}
