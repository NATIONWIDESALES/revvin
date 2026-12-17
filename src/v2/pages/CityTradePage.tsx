import { Link, useParams } from "react-router-dom";
import { useCatalog, useCityTradePage, useCityTradePages } from "../data/hooks";
import { useQuote } from "../features/quote";
import { formatDays, formatMonth, plural } from "../lib/format";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button, ContractorBand, Photo, SampleBadge } from "../ui";
import NotFound, { Loading } from "./NotFound";

export default function CityTradePage() {
  const { city, trade } = useParams();
  const catalog = useCatalog();
  const { data: page, isLoading } = useCityTradePage(city, trade);
  const { data: all } = useCityTradePages();
  const quote = useQuote();
  usePageTitle(page ? `${page.label} in ${page.city.name}` : undefined, page ? `Finished ${page.label.toLowerCase()} in ${page.city.name}, ${page.market.region}, and the local companies that did the work. Ask any of them for a quote.` : undefined, page?.projects[0]?.hero.src);

  if (!catalog || isLoading) return <Loading />;
  // A page exists only where there is finished work to show.
  if (!page) return <NotFound title="No page for that city and trade">There are no finished projects for that combination in this preview, so there is nothing to show.</NotFound>;

  const cityLabel = `${page.city.name}, ${page.market.region}`;
  const others = (all ?? []).filter((p) => p.city.slug === page.city.slug && p.slug !== page.slug);

  return (
    <div className="r2-wrap" style={{ paddingBottom: 48 }}>
      <header className="r2-page-head" style={{ display: "grid", gap: 12 }}>
        <div className="r2-tags"><p className="r2-kicker r2-kicker-clay">{page.market.name}</p><SampleBadge>Sample projects</SampleBadge></div>
        <h1 className="r2-h1">{page.label} in {page.city.name}</h1>
        <p className="r2-lede">{plural(page.projects.length, `finished ${page.singular}`)} in {cityLabel}, by {plural(page.contractors.length, "local company", "local companies")}. See the work, then ask the company that did it for a quote.</p>
      </header>

      <div className="r2-rows">
        {page.projects.map((p) => {
          const company = catalog.contractor(p.contractorId)!;
          return (
            <article className="r2-row" key={p.id}>
              <Link to={paths.project(p.slug)} tabIndex={-1} aria-hidden="true"><Photo src={p.hero.src} small={p.hero.small} alt="" /></Link>
              <div className="r2-row-body">
                <p className="r2-kicker">{p.neighbourhood && <>{p.neighbourhood}<span aria-hidden="true"> · </span></>}{formatMonth(p.completed)}</p>
                <h2 className="r2-h3" style={{ fontSize: 26, lineHeight: "32px" }}><Link to={paths.project(p.slug)} style={{ textDecoration: "none" }}>{p.title}</Link></h2>
                <p>{p.done}</p>
                <p className="r2-small r2-muted">{formatDays(p.durationDays)} on site{p.size ? `. ${p.size}` : ""}. By <Link className="r2-inline" to={paths.company(company.slug)}>{company.name}</Link>.</p>
                <div className="r2-row-actions">
                  <Button size="sm" onClick={() => quote.request({ contractor: company, project: p, cityLabel })}>Request a quote from {company.name}</Button>
                  <Link className="r2-link" to={paths.project(p.slug)}>See the project</Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <section className="r2-section" aria-labelledby="r2-who" style={{ marginTop: 56, borderTop: "1px solid hsl(var(--r2-line))" }}>
        <div className="r2-head"><h2 className="r2-h2" id="r2-who">Who did this work</h2></div>
        <div className="r2-grid">
          {page.contractors.map((c) => (
            <ContractorBand key={c.id} contractor={c} catalog={catalog} heading="h3">
              <Button variant="secondary" block onClick={() => quote.request({ contractor: c })}>Request a quote from {c.name}</Button>
              <p className="r2-band-only">Only {c.name} receives this request.</p>
            </ContractorBand>
          ))}
        </div>
      </section>

      {others.length > 0 && (
        <section style={{ display: "grid", gap: 12 }}>
          <p className="r2-kicker">More in {page.city.name}</p>
          <ul className="r2-chips">{others.map((p) => <li key={p.slug}><Link to={paths.cityTrade(p.city.slug, p.slug)}>{p.label}</Link></li>)}</ul>
        </section>
      )}
    </div>
  );
}
