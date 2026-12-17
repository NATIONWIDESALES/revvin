import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { useCatalog, useContractor, useProjects, useRepo, useReviews } from "../data/hooks";
import { useQuote } from "../features/quote";
import { listWords, plural } from "../lib/format";
import { JsonLd, usePageTitle } from "../Shell";
import { Button, EmptyState, LoadError, Logo, ProjectCard, Rating, ReviewList, SampleBadge, VerifiedTag } from "../ui";
import NotFound, { Loading } from "./NotFound";

export default function CompanyPage() {
  const { slug } = useParams();
  const catalog = useCatalog();
  const repo = useRepo();
  const { data: company, isLoading, isError, refetch: retry } = useContractor(slug);
  const { data: projects } = useProjects({ contractorId: company?.id, sort: "recent" }, Boolean(company));
  const quote = useQuote();
  const { data: reviews } = useReviews({ contractorId: company?.id }, Boolean(company));
  const about = company && catalog ? `${company.name}: ${company.tradeSlugs.map((t) => catalog.trade(t)?.name.toLowerCase()).filter(Boolean).join(", ")} in ${company.citySlugs.map((c) => catalog.city(c)?.name).filter(Boolean).join(", ")}. See finished jobs and ask for a quote.` : undefined;
  usePageTitle(company?.name, about, projects?.[0]?.hero.src);
  const companyId = company?.id;
  useEffect(() => { if (companyId) void repo.recordView("profile", companyId); }, [repo, companyId]);

  if (isError) return <LoadError onRetry={() => void retry()} />;
  if (!catalog || isLoading) return <Loading />;
  if (!company) return <NotFound title="Company not found">That company is not in this preview.</NotFound>;
  const trades = company.tradeSlugs.map((t) => catalog.trade(t)?.name ?? "").filter(Boolean);
  const cities = company.citySlugs.map((c) => catalog.city(c)?.name ?? "").filter(Boolean);
  const market = catalog.market(company.marketSlug);
  const cta = `Request a quote from ${company.name}`;
  const request = () => quote.request({ contractor: company });

  const rated = reviews ?? [];
  // Sample reviews are shown with their tag but never counted in the rating search engines read.
  const real = rated.filter((r) => !r.sample);
  const average = rated.length ? Math.round((rated.reduce((n, r) => n + (r.rating ?? 0), 0) / rated.length) * 10) / 10 : 0;
  // LocalBusiness data from what the page shows. A rating is included only when verified reviews exist.
  const ld = {
    "@context": "https://schema.org", "@type": "LocalBusiness", name: company.name, telephone: company.phone, description: company.about || undefined,
    url: new URL(window.location.pathname, window.location.origin).href,
    areaServed: cities.map((name) => ({ "@type": "City", name: market ? `${name}, ${market.region}` : name })),
    knowsAbout: trades,
    ...(real.length ? { aggregateRating: { "@type": "AggregateRating", ratingValue: Math.round((real.reduce((n, r) => n + (r.rating ?? 0), 0) / real.length) * 10) / 10, reviewCount: real.length, bestRating: 5, worstRating: 1 } } : {}),
  };

  return (
    <div className="r2-wrap">
      <JsonLd data={ld} />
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
        <div className="r2-head">
          <h2 className="r2-h2" id="r2-reviews">Reviews</h2>
          {rated.length > 0 && <p className="r2-tags"><Rating value={Math.round(average)} /><span className="r2-muted">{average} average from {plural(rated.length, "verified review")}</span></p>}
        </div>
        {rated.length > 0
          ? <ReviewList reviews={rated} projects={projects ?? []} />
          : <EmptyState as="h3" title="No reviews yet">Reviews come from verified REVVIN jobs. When a homeowner who hired {company.name} through REVVIN leaves one, it will show here.</EmptyState>}
      </section>
    </div>
  );
}
