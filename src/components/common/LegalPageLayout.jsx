import { Link } from "react-router-dom";

export default function LegalPageLayout({ title, intro, sections, relatedPath, relatedTitle }) {
  return (
    <main className="bg-brand-bg">
      <header className="bg-brand-primary px-6 py-14 md:py-20">
        <div className="mx-auto max-w-7xl text-brand-inverse">
          <p className="mb-3 text-sm uppercase tracking-widest">Legal &amp; Compliance</p>
          <h1 className="ils-type-hero font-bold">{title}</h1>
          <p className="mt-4 ils-type-body">{intro}</p>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-6 py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="mb-8 text-sm text-brand-muted">
          <Link to="/" className="underline">Home</Link> / <span aria-current="page">{title}</span>
        </nav>
        <div className="grid gap-10 lg:grid-cols-[260px_minmax(0,1fr)]">
          <nav aria-label="Table of contents" className="self-start bg-brand-surface-tint p-6">
            <h2 className="text-title mb-4">Contents</h2>
            <ol className="space-y-3 text-sm text-brand-primary">
              {sections.map(({ id, heading }, index) => <li key={id}><a className="hover:underline focus-visible:underline" href={`#${id}`}>{index + 1}. {heading}</a></li>)}
            </ol>
          </nav>
          <article className="min-w-0">
            {sections.map(({ id, heading, paragraphs, table }, index) => (
              <section key={id} id={id} className="scroll-mt-6 border-b border-brand-border pb-7 mb-7" aria-labelledby={`${id}-heading`}>
                <h2 id={`${id}-heading`} className="text-header mb-4">{index + 1}. {heading}</h2>
                <div className="mb-5 h-1 w-12 bg-brand-accent" />
                {paragraphs.map((paragraph, i) => <p key={i} className="ils-type-body leading-relaxed text-brand-muted mb-3">{paragraph}</p>)}
                {table && <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-sm"><thead><tr>{table[0].map((cell, i) => <th scope="col" key={i} className="border border-brand-border bg-brand-surface-tint p-3">{cell}</th>)}</tr></thead><tbody>{table.slice(1).map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} className="border border-brand-border p-3 align-top">{cell}</td>)}</tr>)}</tbody></table></div>}
              </section>
            ))}
            <Link className="text-brand-primary underline" to={relatedPath}>{relatedTitle}</Link>
          </article>
        </div>
      </div>
    </main>
  );
}
