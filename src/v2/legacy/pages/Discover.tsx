import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { CITIES, FEATURED, MATERIALS, PROJECTS, SCOPES } from "../data";
import { MY_SLUG, filterProjects, pageJobToProject } from "../logic";
import { useV2 } from "../state";
import { Photo, ProjectCard, SampleNote, companyName, path } from "../ui";

const GRID = ["v2-g-wide", "v2-g-tall", "v2-g-third", "v2-g-third", "v2-g-third", "v2-g-tall", "v2-g-wide"];

export default function Discover() {
  const [params, setParams] = useSearchParams();
  // Typed search text is kept in this tab's history entry, never in the address,
  // so it cannot end up in a copied link or a page address sent anywhere.
  const location = useLocation();
  const held = (location.state ?? null) as { q?: unknown } | null;
  const heldQ = typeof held?.q === "string" ? held.q : "";
  const hasUrlQ = params.has("q");
  useEffect(() => {
    if (!hasUrlQ) return;
    setParams((prev) => { const next = new URLSearchParams(prev); next.delete("q"); return next; }, { replace: true, state: location.state });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasUrlQ]);
  const filters = {
    q: heldQ,
    city: params.get("city") || "",
    material: params.get("material") || "",
    scope: params.get("scope") || "",
  };
  const active = !!(filters.q || filters.city || filters.material || filters.scope);
  // Work added to the visitor's own free page joins local browsing for this session.
  const { profile, jobs } = useV2();
  const mine = profile ? jobs.map((j) => pageJobToProject(j, profile.name)) : [];
  const all = [...mine, ...PROJECTS];
  const results = filterProjects(all, filters, (slug) => (slug === MY_SLUG ? profile?.name ?? "" : companyName(slug)));

  const [q, setQ] = useState(filters.q);
  const [city, setCity] = useState(filters.city);
  useEffect(() => { setQ(filters.q); setCity(filters.city); }, [filters.q, filters.city]);

  const setFilter = (key: string, value: string) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: true, preventScrollReset: true, state: location.state });
  };

  const search = (e: FormEvent) => {
    e.preventDefault();
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("q");
      if (city) next.set("city", city); else next.delete("city");
      return next;
    }, { state: q.trim() ? { q: q.trim() } : null });
    document.getElementById("projects")?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  };

  const reset = () => setParams({}, { replace: true });

  return (
    <>
      <section className="v2-hero">
        <div className="v2-wrap v2-hero-in">
          <div className="v2-hero-copy">
            <p className="v2-eyebrow">Phoenix metro roofing</p>
            <h1 className="v2-display">See who did the work.</h1>
            <p className="v2-lede">Browse finished roofs near you, find one like yours, and ask the contractor who did it.</p>
            <form className="v2-search" role="search" onSubmit={search}>
              <div className="v2-search-field">
                <label htmlFor="v2-q">Project</label>
                <input id="v2-q" type="search" placeholder="Tile, shingle, flat roof, leak" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              <div className="v2-search-field">
                <label htmlFor="v2-city">Area</label>
                <select id="v2-city" value={city} onChange={(e) => setCity(e.target.value)}>
                  <option value="">All of Phoenix metro</option>
                  {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <button type="submit" className="v2-btn">Search projects</button>
            </form>
          </div>
          <figure className="v2-hero-figure">
            <Link to={path(`/projects/${FEATURED.slug}`)} aria-label={`${FEATURED.title} ${FEATURED.city}`}>
              <Photo src={FEATURED.image} alt={FEATURED.alt} eager label={FEATURED.material} />
            </Link>
            <figcaption>
              <span><Link to={path(`/projects/${FEATURED.slug}`)}>{FEATURED.title}</Link></span>
              <span>{FEATURED.city}. <Link to={path(`/companies/${FEATURED.companySlug}`)}>{companyName(FEATURED.companySlug)}</Link></span>
            </figcaption>
          </figure>
        </div>
      </section>

      <section id="projects" className="v2-section v2-wrap" aria-labelledby="v2-projects-h">
        <div className="v2-section-head">
          <h2 id="v2-projects-h" className="v2-h2">Recent projects</h2>
          <p className="v2-count" role="status">
            {results.length} of {all.length} projects
            {active && <> <button type="button" className="v2-link" onClick={reset}>Reset filters</button></>}
          </p>
        </div>

        <div className="v2-filters">
          <FilterGroup label="City" value={filters.city} options={CITIES.map((c) => ({ key: c, label: c }))} onChange={(v) => setFilter("city", v)} />
          <FilterGroup label="Roof" value={filters.material} options={MATERIALS} onChange={(v) => setFilter("material", v)} />
          <FilterGroup label="Work" value={filters.scope} options={SCOPES} onChange={(v) => setFilter("scope", v)} />
        </div>

        {results.length === 0 ? (
          <div className="v2-empty">
            <h3 className="v2-h3">No projects match that yet.</h3>
            <p className="v2-body">This pilot covers roofing in Phoenix, Mesa and Scottsdale. Try a broader search or clear the filters.</p>
            <button type="button" className="v2-btn" onClick={reset}>Show all projects</button>
          </div>
        ) : (
          <div className="v2-grid">
            {results.map((p, i) => <ProjectCard key={p.slug} project={p} variant={GRID[i % GRID.length]} />)}
          </div>
        )}
        <SampleNote>{mine.length > 0 ? "Work you added to your page is listed first and shows in this browser tab only. The other projects are samples from fictional companies." : "These are sample projects from fictional companies, made for this demo."}</SampleNote>
      </section>

      <section className="v2-band">
        <div className="v2-wrap v2-band-in">
          <h2 className="v2-h2">Roofers: your last job is your best ad.</h2>
          <div>
            <p className="v2-body">Show finished work on a free business page. Promote one project locally when you want more calls.</p>
            <Link to={path("/promote")} className="v2-btn v2-btn-citron">See how it works for businesses</Link>
          </div>
        </div>
      </section>
    </>
  );
}

function FilterGroup({ label, value, options, onChange }: { label: string; value: string; options: { key: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <div className="v2-filter" role="group" aria-label={label}>
      <span className="v2-filter-label">{label}</span>
      <button type="button" aria-pressed={!value} onClick={() => onChange("")}>All</button>
      {options.map((o) => (
        <button key={o.key} type="button" aria-pressed={value === o.key} onClick={() => onChange(value === o.key ? "" : o.key)}>{o.label}</button>
      ))}
    </div>
  );
}
