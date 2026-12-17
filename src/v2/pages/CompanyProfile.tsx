import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { companyBySlug, projectsByCompany } from "../data";
import { MY_SLUG, type PageJob, pageJobSlug, pageJobToProject } from "../logic";
import { useV2 } from "../state";
import { ADD_JOB, EstimateRequest, ProjectCard, SampleNote, path } from "../ui";
import NotFound from "./NotFound";

export default function CompanyProfile() {
  const { slug } = useParams();
  const { profile, jobs, justAdded, clearJustAdded, saveProfile, removeJob, promoteJob } = useV2();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const mine = slug === MY_SLUG;
  const arrival = justAdded;
  const added = mine ? jobs.find((j) => j.id === arrival?.id) : undefined;
  // The confirmation shows until the visitor leaves this page.
  useEffect(() => clearJustAdded, [clearJustAdded]);
  // Coming back from adding a job lands on the work, not the top of the page.
  useEffect(() => { if (added) document.getElementById("v2-work")?.scrollIntoView?.({ block: "start" }); }, [added]);

  const promote = (job: PageJob) => { promoteJob(job); navigate(path("/promote?step=preview")); };
  const fixture = companyBySlug(slug);

  if (mine && !profile) {
    return (
      <section className="v2-wrap v2-section v2-narrow">
        <p className="v2-eyebrow">Free business page</p>
        <h1 className="v2-display v2-display-sm">No preview page yet.</h1>
        <p className="v2-lede">Preview pages live in this browser tab only, so a reload clears them. It takes about a minute to make one.</p>
        <p><Link to={path("/promote/profile")} className="v2-btn">Create a free business page</Link></p>
      </section>
    );
  }
  if (!mine && !fixture) return <NotFound />;

  const c = mine
    ? { name: profile!.name, city: profile!.city, area: profile!.city, about: profile!.about, services: profile!.services }
    : fixture!;
  // A preview page shows only the work its owner added here. Sample projects
  // and ad drafts belong elsewhere and never appear on it.
  const projects = mine ? [] : projectsByCompany(fixture!.slug);

  return (
    <article className="v2-profile">
      <div className="v2-wrap">
        <header className="v2-profile-head">
          <div>
            <p className="v2-eyebrow">Roofing / {c.city}</p>
            <h1 className="v2-display v2-display-sm">{c.name}</h1>
            <p className="v2-lede">{c.about}</p>
          </div>
          <div className="v2-profile-cta">
            <button type="button" className="v2-btn" onClick={() => setOpen(true)}>Ask {c.name} for an estimate</button>
            <p className="v2-small v2-muted">Your request goes to {c.name} only.</p>
          </div>
        </header>

        {mine && (
          <div className="v2-notice" role="status">
            <p><strong>Preview of your free business page.</strong> It exists only in this browser tab and is not public.</p>
            <p className="v2-actions">
              <Link to={path("/promote/profile")} className="v2-link">Edit page</Link>
              <Link to={path(ADD_JOB)} className="v2-link">Add a job</Link>
              <button type="button" className="v2-link" onClick={() => saveProfile(null)}>Reset page</button>
            </p>
          </div>
        )}

        <div className="v2-profile-grid">
          <section aria-labelledby="v2-area">
            <h2 id="v2-area" className="v2-label">Service area</h2>
            <p className="v2-body">{c.area}, Arizona</p>
          </section>
          <section aria-labelledby="v2-services">
            <h2 id="v2-services" className="v2-label">Services</h2>
            <ul className="v2-list">{c.services.map((s) => <li key={s}>{s}</li>)}</ul>
          </section>
        </div>

        <section className="v2-section" id="v2-work-section" aria-labelledby="v2-work">
          <div className="v2-work-head">
            <h2 id="v2-work" className="v2-h2">Completed projects</h2>
            {mine && jobs.length > 0 && <Link to={path(ADD_JOB)} className="v2-btn v2-btn-ghost">Add another job</Link>}
          </div>
          {added && (
            <div className="v2-notice" role="status">
              <p><strong>{arrival?.duplicate ? "That job is already on your page." : "Added to your page."}</strong> {arrival?.duplicate ? "A second copy was not created." : `"${added.title}" now shows here and in local browsing for this session. It was free and no ad was created.`}</p>
              <p className="v2-actions"><Link to={path(`/projects/${pageJobSlug(added)}`)} className="v2-link">View the project page</Link></p>
            </div>
          )}
          {projects.length > 0 && <div className="v2-grid v2-grid-even">{projects.map((p) => <ProjectCard key={p.slug} project={p} />)}</div>}
          {mine && jobs.length > 0 && (
            <div className="v2-grid v2-grid-even">
              {jobs.map((job) => (
                <ProjectCard key={job.id} project={pageJobToProject(job, c.name)}>
                  <p className="v2-card-own">
                    <button type="button" className="v2-link" onClick={() => promote(job)}>Promote this job</button>
                    <button type="button" className="v2-link" aria-label={`Remove ${job.title}`} onClick={() => removeJob(job.id)}>Remove</button>
                  </p>
                </ProjectCard>
              ))}
            </div>
          )}
          {mine && jobs.length > 0 && <p className="v2-small v2-muted v2-photo-note">Promoting a job is optional. It opens a separate Project Boost ad preview and changes nothing on this page.</p>}
          {projects.length === 0 && !(mine && jobs.length > 0) && (
            <div className="v2-empty">
              <h3 className="v2-h3">No projects yet.</h3>
              <p className="v2-body">{mine ? "Add your last finished job and it appears here. It is free and needs no ad." : "This company has not added any projects."}</p>
              {mine && <Link to={path(ADD_JOB)} className="v2-btn">Add a job</Link>}
            </div>
          )}
        </section>
        {!mine && <SampleNote>{c.name} is a fictional company with sample projects, made for this demo.</SampleNote>}
      </div>
      <EstimateRequest company={c.name} scope="Roof estimate" area={c.city} open={open} onClose={() => setOpen(false)} />
    </article>
  );
}
