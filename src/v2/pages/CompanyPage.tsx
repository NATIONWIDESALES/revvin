import { useParams } from "react-router-dom";
import { useCatalog, useContractor, useProjects } from "../data/hooks";
import { useQuote } from "../features/quote";
import { listWords, plural } from "../lib/format";
import { usePageTitle } from "../Shell";
import { Button, EmptyState, Logo, ProjectCard, SampleBadge, VerifiedTag } from "../ui";
import NotFound, { Loading } from "./NotFound";

export default function CompanyPage() {
  const { slug } = useParams();
  const catalog = useCatalog();
  const { data: company, isLoading } = useContractor(slug);
  const { data: projects } = useProjects({ contractorId: company?.id, sort: "recent" }, Boolean(company));
  const quote = useQuote();
  usePageTitle(company?.name);

  if (!catalog || isLoading) return <Loading />;
  if (!company) return <NotFound title="Company not found">That company is not in this preview.</NotFound>;
  const trades = company.tradeSlugs.map((t) => catalog.trade(t)?.name ?? "").filter(Boolean);
  const cities = company.citySlugs.map((c) => catalog.city(c)?.name ?? "").filter(Boolean);
  const market = catalog.market(company.marketSlug);
  const cta = `Request a quote from ${company.name}`;
  const request = () => quote.request({ contractor: company });

  return (
    <div className="r2-wrap">
      <header className="r2-company-head">
        <div style={{ display: "grid", gap: 20 }}>
          <div className="r2-company-id">
            <Logo contractor={company} large />
            <div style={{ display: "grid", gap: 8 }}>
              <h1 className="r2-h1">{company.name}</h1>
              <div className="r2-tags">{company.verified && <VerifiedTag />}{company.sample && <SampleBadge>Sample company</SampleBadge>}</div>
            </div>
          </div>
          {company.about && <p className="r2-lede" style={{ color: "hsl(var(--r2-ink))" }}>{company.about}</p>}
        </div>
        <div style={{ display: "grid", gap: 16 }}>
          <dl className="r2-dl">
            <div><dt>Trades</dt><dd>{trades.join(", ")}</dd></div>
            <div><dt>Service area</dt><dd>{listWords(cities)}{market ? `, ${market.region}` : ""}</dd></div>
            <div><dt>Phone</dt><dd>{company.phone}{company.sample && <span className="r2-muted"> (sample number)</span>}</dd></div>
          </dl>
          <Button block onClick={request}>{cta}</Button>
          <p className="r2-band-only">Only {company.name} receives this request.</p>
        </div>
      </header>

      <section className="r2-section" aria-labelledby="r2-work" style={{ borderTop: "1px solid hsl(var(--r2-line))" }}>
        <div className="r2-head">
          <h2 className="r2-h2" id="r2-work">Finished work</h2>
          {projects && <p className="r2-muted">{plural(projects.length, "project")}</p>}
        </div>
        {projects && projects.length === 0
          ? <EmptyState as="h3" title="No projects yet">{company.name} has not added a finished job.</EmptyState>
          : <div className="r2-grid">{(projects ?? []).map((p) => <ProjectCard key={p.id} project={p} catalog={catalog} showCompany={false} />)}</div>}
      </section>

      <section className="r2-section" aria-labelledby="r2-reviews">
        <div className="r2-head"><h2 className="r2-h2" id="r2-reviews">Reviews</h2></div>
        <EmptyState as="h3" title="No reviews yet">Reviews come from verified REVVIN jobs. When a homeowner who hired {company.name} through REVVIN leaves one, it will show here.</EmptyState>
      </section>
    </div>
  );
}
