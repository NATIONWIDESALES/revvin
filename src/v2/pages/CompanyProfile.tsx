import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { companyBySlug, projectsByCompany } from "../data";
import { useV2 } from "../state";
import { EstimateRequest, Photo, ProjectCard, SampleNote, path } from "../ui";
import NotFound from "./NotFound";

export default function CompanyProfile() {
  const { slug } = useParams();
  const { profile, draft, saveProfile } = useV2();
  const [open, setOpen] = useState(false);
  const mine = slug === "your-preview";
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
  const projects = mine ? [] : projectsByCompany(fixture!.slug);
  const showDraft = mine && draft && draft.company.trim().toLowerCase() === c.name.trim().toLowerCase();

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
              <button type="button" className="v2-link" onClick={() => saveProfile(null)}>Reset</button>
              <Link to={path("/promote?step=job")} className="v2-link">Promote a job</Link>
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

        <section className="v2-section" aria-labelledby="v2-work">
          <h2 id="v2-work" className="v2-h2">Completed projects</h2>
          {projects.length > 0 && <div className="v2-grid v2-grid-even">{projects.map((p) => <ProjectCard key={p.slug} project={p} />)}</div>}
          {showDraft && draft && (
            <div className="v2-grid v2-grid-even">
              <article className="v2-card">
                <Link to={path("/promote/landing")} className="v2-card-photo" aria-label={draft.work}><Photo src={draft.photoUrl} alt={`Photo for ${draft.work}`} label="Your photo" /></Link>
                <div className="v2-card-body">
                  <p className="v2-meta">{draft.city}</p>
                  <h3 className="v2-card-title"><Link to={path("/promote/landing")}>{draft.work}</Link></h3>
                  <p className="v2-card-sub">{draft.scope}</p>
                </div>
              </article>
            </div>
          )}
          {projects.length === 0 && !showDraft && (
            <div className="v2-empty">
              <h3 className="v2-h3">No projects yet.</h3>
              <p className="v2-body">Add your last finished job and it appears here.</p>
              <Link to={path("/promote?step=job")} className="v2-btn">Add a job</Link>
            </div>
          )}
        </section>
        {!mine && <SampleNote>{c.name} is a fictional company with sample projects, made for this demo.</SampleNote>}
      </div>
      <EstimateRequest company={c.name} scope="Roof estimate" area={c.city} open={open} onClose={() => setOpen(false)} />
    </article>
  );
}
