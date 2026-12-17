import { Link, useParams } from "react-router-dom";
import { DRAFT_NOTICE, findLegal, HOW_IT_WORKS, LEGAL_DOCS, type LegalDoc } from "../content/legal";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button } from "../ui";
import NotFound from "./NotFound";

function Doc({ doc, kicker }: { doc: LegalDoc; kicker: string }) {
  usePageTitle(doc.title, doc.description);
  return (
    <article className="r2-wrap r2-narrow r2-doc-page">
      <header style={{ display: "grid", gap: 12 }}>
        <p className="r2-kicker r2-kicker-clay">{kicker}</p>
        <h1 className="r2-h1">{doc.title}</h1>
        <p className="r2-lede">{doc.summary}</p>
        <p className="r2-notice r2-notice-error">{DRAFT_NOTICE}</p>
      </header>
      {doc.sections.map((s) => (
        <section key={s.heading}>
          <h2 className="r2-h3">{s.heading}</h2>
          {s.body.map((p) => <p key={p}>{p}</p>)}
        </section>
      ))}
      <nav aria-label="Related pages" className="r2-doc-nav">
        <h2 className="r2-kicker">Related</h2>
        <ul>
          {[HOW_IT_WORKS, ...LEGAL_DOCS].filter((d) => d.slug !== doc.slug).map((d) => <li key={d.slug}><Link className="r2-link" to={d.slug === HOW_IT_WORKS.slug ? paths.howItWorks() : paths.legal(d.slug)}>{d.title}</Link></li>)}
        </ul>
      </nav>
    </article>
  );
}

export function HowItWorks() {
  return (
    <>
      <Doc doc={HOW_IT_WORKS} kicker="For homeowners" />
      <div className="r2-wrap r2-narrow" style={{ paddingBottom: 56 }}><Button asChild><Link to={paths.explore()}>See finished projects</Link></Button></div>
    </>
  );
}

export default function LegalPage() {
  const { slug } = useParams();
  const doc = findLegal(slug);
  if (!doc) return <NotFound title="Page not found">That page is not part of this preview.</NotFound>;
  return <Doc key={doc.slug} doc={doc} kicker="Terms, in draft" />;
}
