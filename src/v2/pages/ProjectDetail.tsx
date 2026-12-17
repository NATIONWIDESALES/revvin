import { useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { COMPANIES, PROJECTS, companyBySlug, projectBySlug, projectsByCompany } from "../data";
import { pageJobSlug, pageJobToProject } from "../logic";
import { useV2 } from "../state";
import { ADD_JOB, EstimateRequest, MY_PAGE, Photo, ProjectCard, SampleNote, path } from "../ui";
import NotFound from "./NotFound";

interface View {
  title: string; company: string; companyTo: string; city: string; area: string; material?: string; duration?: string; completed?: string;
  scope: string; image: string; alt: string; summary: string; stayed?: string; changed?: string; why?: string; photoNote?: string;
}

function DetailBody({ v, sponsored, children, backTo, backLabel }: { v: View; sponsored: boolean; children?: React.ReactNode; backTo: string; backLabel: string }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="v2-detail">
      <div className="v2-wrap">
        <p className="v2-back"><Link to={backTo}><span aria-hidden="true">←</span> {backLabel}</Link></p>
        {sponsored && (
          <p className="v2-sponsor-bar"><strong>REVVIN Sponsored</strong><span>Paid for by {v.company}</span></p>
        )}
        <header className="v2-detail-head">
          <p className="v2-eyebrow">{[v.material, v.city].filter(Boolean).join(" / ")}</p>
          <h1 className="v2-display v2-display-sm">{v.title}</h1>
          <p className="v2-lede">{v.summary}</p>
        </header>
      </div>
      <div className="v2-wrap v2-detail-photo">
        <Photo src={v.image} alt={v.alt} eager label={v.material || "Job photo"} />
        {v.photoNote && <p className="v2-photo-note">{v.photoNote}</p>}
      </div>
      <div className="v2-wrap v2-detail-grid">
        <dl className="v2-facts">
          <div><dt>Contractor</dt><dd><Link to={v.companyTo}>{v.company}</Link></dd></div>
          <div><dt>Area</dt><dd>{v.area}</dd></div>
          {v.duration && <div><dt>Duration</dt><dd>{v.duration}</dd></div>}
          {v.material && <div><dt>Material</dt><dd>{v.material}</dd></div>}
          <div><dt>Scope</dt><dd>{v.scope}</dd></div>
          {v.completed && <div><dt>Completed</dt><dd>{v.completed}</dd></div>}
          <div className="v2-facts-cta">
            <button type="button" className="v2-btn" onClick={() => setOpen(true)}>Ask {v.company} for an estimate</button>
            <p className="v2-small v2-muted">Goes to {v.company} only. Exact addresses are never shown.</p>
          </div>
        </dl>
        {(v.stayed || v.changed || v.why) && (
          <div className="v2-story">
            {v.stayed && <section><h2 className="v2-label">What stayed</h2><p>{v.stayed}</p></section>}
            {v.changed && <section><h2 className="v2-label">What changed</h2><p>{v.changed}</p></section>}
            {v.why && <section><h2 className="v2-label">Why</h2><p>{v.why}</p></section>}
          </div>
        )}
      </div>
      {children}
      <EstimateRequest company={v.company} scope={`${v.scope}, similar to "${v.title}"`} area={v.city} open={open} onClose={() => setOpen(false)} />
    </article>
  );
}

export default function ProjectDetail() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const project = projectBySlug(slug);
  if (!project && slug?.startsWith("my-")) return <MyProject slug={slug} />;
  if (!project) return <NotFound />;
  const company = companyBySlug(project.companySlug)!;
  const sponsored = params.get("sponsored") === "1";
  const idx = PROJECTS.indexOf(project);
  const prev = PROJECTS[(idx - 1 + PROJECTS.length) % PROJECTS.length];
  const next = PROJECTS[(idx + 1) % PROJECTS.length];
  const same = projectsByCompany(company.slug).filter((p) => p.slug !== project.slug);

  return (
    <DetailBody
      key={project.slug}
      sponsored={sponsored}
      backTo={path()}
      backLabel="All projects"
      v={{ ...project, company: company.name, companyTo: path(`/companies/${company.slug}`) }}
    >
      <div className="v2-wrap">
        <SampleNote>Sample project from a fictional company, made for this demo.</SampleNote>
        {same.length > 0 && (
          <section className="v2-section" aria-labelledby="v2-more">
            <h2 id="v2-more" className="v2-h2">More from {company.name}</h2>
            <div className="v2-grid v2-grid-even">{same.map((p) => <ProjectCard key={p.slug} project={p} />)}</div>
          </section>
        )}
        {!sponsored && (
          <nav className="v2-pager" aria-label="Projects">
            <Link to={path(`/projects/${prev.slug}`)} rel="prev"><span className="v2-label">Previous project</span><span className="v2-pager-title">{prev.title}</span></Link>
            <Link to={path(`/projects/${next.slug}`)} rel="next"><span className="v2-label">Next project</span><span className="v2-pager-title">{next.title}</span></Link>
          </nav>
        )}
      </div>
    </DetailBody>
  );
}

/** Work a business added to its own free page: unsponsored, and requests go to that business only. */
function MyProject({ slug }: { slug: string }) {
  const { profile, jobs, promoteJob } = useV2();
  const navigate = useNavigate();
  const job = jobs.find((j) => pageJobSlug(j) === slug);
  if (!profile || !job) {
    return (
      <section className="v2-wrap v2-section v2-narrow">
        <p className="v2-eyebrow">Free business page</p>
        <h1 className="v2-display v2-display-sm">That project is gone.</h1>
        <p className="v2-lede">Work added in this demo lives in one browser tab, so a reload or reset clears it.</p>
        <p><Link to={path(profile ? MY_PAGE : "/promote/profile")} className="v2-btn">{profile ? "Back to my page" : "Create a free business page"}</Link></p>
      </section>
    );
  }
  const project = pageJobToProject(job, profile.name);
  const others = jobs.filter((j) => j.id !== job.id).map((j) => pageJobToProject(j, profile.name));
  return (
    <DetailBody
      key={slug}
      sponsored={false}
      backTo={path(MY_PAGE)}
      backLabel="My page"
      v={{
        ...project, duration: undefined, completed: undefined, stayed: undefined, changed: undefined, why: undefined,
        company: profile.name, companyTo: path(MY_PAGE),
        photoNote: job.samplePhoto ? "Sample photo chosen for this demo. It is not a photo of this job." : undefined,
      }}
    >
      <div className="v2-wrap">
        <div className="v2-notice" role="note">
          <p><strong>This is your project page, as a homeowner would see it.</strong> It is on your free page, not sponsored, and exists only in this browser tab.</p>
          <p className="v2-actions">
            <Link to={path(MY_PAGE)} className="v2-link">Back to my page</Link>
            <Link to={path(ADD_JOB)} className="v2-link">Add another job</Link>
            <button type="button" className="v2-link" onClick={() => { promoteJob(job); navigate(path("/promote?step=preview")); }}>Promote this job (optional)</button>
          </p>
        </div>
        {others.length > 0 && (
          <section className="v2-section" aria-labelledby="v2-more">
            <h2 id="v2-more" className="v2-h2">More from {profile.name}</h2>
            <div className="v2-grid v2-grid-even">{others.map((p) => <ProjectCard key={p.slug} project={p} />)}</div>
          </section>
        )}
      </div>
    </DetailBody>
  );
}

/** The landing page behind "Learn more" on the ad built in this session. */
export function AdLanding() {
  const { draft } = useV2();
  if (!draft) return <Navigate to={path("/promote?step=job")} replace />;
  // An ad for a sample company links to that company, never to the visitor's own page.
  const fixture = COMPANIES.find((c) => c.name === draft.company);
  return (
    <DetailBody
      sponsored
      backTo={path("/promote?step=preview")}
      backLabel="Back to my ad preview"
      v={{
        title: draft.work, company: draft.company, companyTo: path(fixture ? `/companies/${fixture.slug}` : MY_PAGE), city: draft.city, area: draft.city,
        scope: draft.work, image: draft.photoUrl, alt: `Photo for ${draft.work}`, summary: draft.scope,
      }}
    >
      <div className="v2-wrap">
        <SampleNote>Preview of your landing page, built from what you entered. It exists only in this browser tab.</SampleNote>
      </div>
    </DetailBody>
  );
}
