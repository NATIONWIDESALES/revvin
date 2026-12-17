import { useEffect } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useCatalog, useProject, useProjects, useRepo, useReviews } from "../data/hooks";
import { useQuote } from "../features/quote";
import { capitalize, formatDays, formatMonth } from "../lib/format";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { BeforeAfter, Button, ContractorBand, Gallery, LoadError, Photo, ProjectCard, ReviewList, SampleBadge, Tag } from "../ui";
import NotFound, { Loading } from "./NotFound";

export default function ProjectPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const catalog = useCatalog();
  const repo = useRepo();
  const { data: project, isLoading, isError, refetch: retry } = useProject(slug);
  const { data: more } = useProjects({ contractorId: project?.contractorId, sort: "recent" }, Boolean(project));
  const quote = useQuote();
  const { data: reviews } = useReviews({ projectId: project?.id }, Boolean(project));
  const where = project && catalog ? catalog.cityLabel(project.citySlug) : "";
  usePageTitle(project?.title, project ? `${project.title} in ${where}. ${project.done}`.slice(0, 200) : undefined, project?.hero.src);
  const projectId = project?.id;
  useEffect(() => { if (projectId) void repo.recordView("project", projectId); }, [repo, projectId]);

  if (isError) return <LoadError onRetry={() => void retry()} />;
  if (!catalog || isLoading) return <Loading />;
  const company = project && catalog.contractor(project.contractorId);
  if (!project || !company) return <NotFound title="Project not found">That project is not in this preview. It may have been a mistyped link.</NotFound>;

  const service = catalog.service(project.serviceSlug);
  const cityLabel = catalog.cityLabel(project.citySlug);
  const sponsored = params.get("sponsored") === "1";
  const others = (more ?? []).filter((p) => p.id !== project.id).slice(0, 3);
  const request = () => quote.request({ contractor: company, project, cityLabel, source: sponsored ? "ad" : "project" });
  const cta = `Request a quote from ${company.name}`;

  return (
    <article>
      <div className="r2-wrap">
        <Link className="r2-back" to={paths.explore()} style={{ marginTop: 12 }}><ArrowLeft size={16} aria-hidden="true" />All projects</Link>
        <header className="r2-project-head">
          <div className="r2-tags">
            <p className="r2-kicker r2-kicker-clay">{capitalize(service?.singular ?? "")}</p>
            {sponsored && <Tag tone="featured">Featured by REVVIN</Tag>}
            {project.sample && <SampleBadge>Sample project</SampleBadge>}
          </div>
          <h1 className="r2-h1" style={{ maxWidth: "22ch" }}>{project.title}</h1>
          <p className="r2-lede" style={{ fontSize: 17, maxWidth: "none" }}>{project.neighbourhood ? `${project.neighbourhood}, ` : ""}{cityLabel}. Completed {formatMonth(project.completed)} by <Link className="r2-inline" to={paths.company(company.slug)} style={{ color: "hsl(var(--r2-ink))" }}>{company.name}</Link>.</p>
        </header>
        <div className="r2-project-hero"><Photo src={project.hero.src} small={project.hero.small} sizes="(min-width: 1320px) 1160px, 100vw" alt={project.hero.alt} eager sample={!project.hero.own} /></div>

        <div className="r2-project-grid">
          <div className="r2-main">
            <div className="r2-story">
              {project.wrong && <section><h2>What was wrong</h2><p>{project.wrong}</p></section>}
              <section><h2>What we did</h2><p>{project.done}</p></section>
              {project.stayed && <section><h2>What stayed</h2><p>{project.stayed}</p></section>}
            </div>

            {project.before && (
              <section className="r2-block" aria-labelledby="r2-ba">
                <h2 id="r2-ba">Before and after</h2>
                <BeforeAfter before={project.before} after={project.hero} />
                <p className="r2-small r2-muted">Drag the handle, or use the arrow keys, to compare.</p>
              </section>
            )}

            <section className="r2-block" aria-labelledby="r2-facts">
              <h2 id="r2-facts">The job in numbers</h2>
              <dl className="r2-facts">
                <div><dt>Time on site</dt><dd>{formatDays(project.durationDays)}</dd></div>
                {project.size && <div><dt>Size</dt><dd>{project.size}</dd></div>}
                <div><dt>Completed</dt><dd>{formatMonth(project.completed)}</dd></div>
              </dl>
              {project.materials.length > 0 && <>
                <h3 className="r2-kicker" style={{ marginTop: 12, fontFamily: "var(--r2-sans)" }}>Materials</h3>
                <ul className="r2-materials">{project.materials.map((m) => <li key={m}>{m}</li>)}</ul>
              </>}
            </section>

            {reviews && reviews.length > 0 && (
              <section className="r2-block" aria-labelledby="r2-job-reviews">
                <h2 id="r2-job-reviews">What the homeowner said</h2>
                <ReviewList reviews={reviews} />
              </section>
            )}

            {project.details.length > 0 && (
              <section className="r2-block" aria-labelledby="r2-gallery">
                <h2 id="r2-gallery">Details</h2>
                <Gallery photos={project.details} title={project.title} />
              </section>
            )}
          </div>

          <aside className="r2-aside">
            <ContractorBand contractor={company} catalog={catalog}>
              <div className="r2-band-cta">
                <Button block onClick={request}>{cta}</Button>
                <p className="r2-band-only">Only {company.name} receives this request.</p>
              </div>
            </ContractorBand>
          </aside>
        </div>

        {others.length > 0 && (
          <section className="r2-section" aria-labelledby="r2-more" style={{ borderTop: "1px solid hsl(var(--r2-line))" }}>
            <div className="r2-head">
              <h2 className="r2-h2" id="r2-more">More work by {company.name}</h2>
              <Link className="r2-link" to={paths.company(company.slug)}>See the company page</Link>
            </div>
            <div className="r2-grid">{others.map((p) => <ProjectCard key={p.id} project={p} catalog={catalog} showCompany={false} />)}</div>
          </section>
        )}
      </div>
      <div className="r2-sticky-cta"><div className="r2-wrap"><Button block onClick={request}>{cta}</Button></div></div>
    </article>
  );
}
