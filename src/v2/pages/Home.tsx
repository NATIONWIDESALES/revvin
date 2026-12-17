import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCatalog, useCityTradePages, useProjects } from "../data/hooks";
import { formatMonth, plural } from "../lib/format";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button, Photo, ProjectCard, SelectField } from "../ui";
import { Loading } from "./NotFound";

const LEAD = "travertine-pool-deck-mccormick-ranch-scottsdale";

export default function Home() {
  usePageTitle("See who did the work");
  const catalog = useCatalog();
  const { data: projects } = useProjects({ sort: "recent" });
  const { data: cityPages } = useCityTradePages();
  const navigate = useNavigate();
  const [trade, setTrade] = useState("");
  const [area, setArea] = useState("");

  const counts = useMemo(() => {
    const byTrade: Record<string, number> = {}, byCity: Record<string, number> = {};
    for (const p of projects ?? []) { byTrade[p.tradeSlug] = (byTrade[p.tradeSlug] ?? 0) + 1; byCity[p.citySlug] = (byCity[p.citySlug] ?? 0) + 1; }
    return { byTrade, byCity };
  }, [projects]);

  if (!catalog || !projects) return <Loading />;
  const lead = projects.find((p) => p.slug === LEAD) ?? projects[0];
  const recent = projects.filter((p) => p.id !== lead?.id).slice(0, 6);
  const leadCompany = lead && catalog.contractor(lead.contractorId);

  const search = (event: FormEvent) => {
    event.preventDefault();
    const [kind, slug] = area.split(":");
    navigate(paths.explore({ trade, market: kind === "market" ? slug : undefined, city: kind === "city" ? slug : undefined }));
  };

  return (
    <>
      <section className="r2-hero">
        <div className="r2-wrap r2-hero-grid">
          <div className="r2-hero-copy">
            <h1 className="r2-display">See who did the work.</h1>
            <p className="r2-lede">Look through finished patios, roofs, fences and kitchens near you. When you find one you like, ask the company that built it for a quote.</p>
            <form className="r2-search" onSubmit={search} role="search" aria-label="Find projects">
              <SelectField label="What are you planning?" value={trade} onChange={setTrade}>
                <option value="">Any kind of project</option>
                {catalog.trades.map((t) => <option key={t.slug} value={t.slug}>{t.planning}</option>)}
              </SelectField>
              <SelectField label="City or area" value={area} onChange={setArea}>
                <option value="">All areas</option>
                {catalog.markets.map((m) => (
                  <optgroup key={m.slug} label={`${m.name}, ${m.region}`}>
                    <option value={`market:${m.slug}`}>All of {m.name}</option>
                    {catalog.cities.filter((c) => c.marketSlug === m.slug).map((c) => <option key={c.slug} value={`city:${c.slug}`}>{c.name}</option>)}
                  </optgroup>
                ))}
              </SelectField>
              <Button type="submit">Show projects</Button>
            </form>
          </div>
          {lead && (
            <figure className="r2-hero-figure">
              <Link to={paths.project(lead.slug)} aria-label={`${lead.title}, ${catalog.cityLabel(lead.citySlug)}`}>
                <Photo src={lead.hero.src} small={lead.hero.small} sizes="(min-width: 960px) 42vw, 100vw" alt={lead.hero.alt} ratio="4/3" eager />
              </Link>
              <figcaption>
                <strong>{lead.title}</strong>
                <span className="r2-muted">{catalog.cityLabel(lead.citySlug)}. {leadCompany?.name}. {formatMonth(lead.completed)}.</span>
              </figcaption>
            </figure>
          )}
        </div>
      </section>

      <section className="r2-section" aria-labelledby="r2-recent">
        <div className="r2-wrap">
          <div className="r2-head">
            <div>
              <h2 className="r2-h2" id="r2-recent">Recently finished</h2>
              <p className="r2-muted">Every project names the company that did it.</p>
            </div>
            <Link className="r2-link" to={paths.explore()}>See all {projects.length} projects</Link>
          </div>
          <div className="r2-grid r2-grid-feature">
            {recent.map((p) => <ProjectCard key={p.id} project={p} catalog={catalog} />)}
          </div>
        </div>
      </section>

      <section className="r2-section" aria-labelledby="r2-trades">
        <div className="r2-wrap">
          <div className="r2-head"><h2 className="r2-h2" id="r2-trades">Browse by trade</h2></div>
          <div className="r2-tiles">
            {catalog.trades.map((t) => {
              const sample = projects.find((p) => p.tradeSlug === t.slug);
              return (
                <Link key={t.slug} className="r2-tile" to={paths.explore({ trade: t.slug })}>
                  <Photo src={sample?.hero.src ?? ""} small={sample?.hero.small} sizes="(min-width: 960px) 16vw, (min-width: 640px) 33vw, 50vw" alt="" ratio="4/3" />
                  <span className="r2-tile-body">
                    <span className="r2-tile-name">{t.name}</span>
                    <span className="r2-small r2-muted">{plural(counts.byTrade[t.slug] ?? 0, "project")}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="r2-section" aria-labelledby="r2-cities">
        <div className="r2-wrap">
          <div className="r2-head">
            <div>
              <h2 className="r2-h2" id="r2-cities">Browse by city</h2>
              <p className="r2-muted">Three launch areas. Projects show the neighbourhood, never a street address.</p>
            </div>
          </div>
          <div className="r2-index">
            {catalog.markets.map((m) => (
              <div key={m.slug}>
                <h3>{m.name}, {m.region}</h3>
                <ul>
                  {catalog.cities.filter((c) => c.marketSlug === m.slug && counts.byCity[c.slug]).map((c) => (
                    <li key={c.slug}><Link to={paths.explore({ city: c.slug })}>{c.name}<span>{plural(counts.byCity[c.slug], "project")}</span></Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {cityPages && cityPages.length > 0 && (
            <div style={{ marginTop: 32, display: "grid", gap: 12 }}>
              <p className="r2-kicker">Local pages</p>
              <ul className="r2-chips">
                {cityPages.slice(0, 8).map((p) => <li key={`${p.city.slug}/${p.slug}`}><Link to={paths.cityTrade(p.city.slug, p.slug)}>{p.label} in {p.city.name}</Link></li>)}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section className="r2-section" aria-labelledby="r2-how">
        <div className="r2-wrap r2-split">
          <div className="r2-head" style={{ display: "block" }}>
            <p className="r2-kicker r2-kicker-clay">For homeowners</p>
            <h2 className="r2-h2" id="r2-how" style={{ marginTop: 10 }}>How REVVIN works</h2>
          </div>
          <ol className="r2-steps">
            <li><h3>See real local work</h3><p>Each page is one finished job: what was wrong, what was done and what it looks like now.</p></li>
            <li><h3>Request a quote from that company</h3><p>Like the job? Ask the company that did it. One short form, no account.</p></li>
            <li><h3>Only they get it</h3><p>Your request goes to that one company. It is never shared and never resold.</p></li>
          </ol>
        </div>
      </section>

      <section className="r2-section" aria-labelledby="r2-pros">
        <div className="r2-wrap">
          <div className="r2-proband">
            <div>
              <p className="r2-kicker">For contractors</p>
              <h2 id="r2-pros" style={{ marginTop: 10 }}>Your best job, in front of the whole neighbourhood.</h2>
            </div>
            <Button asChild variant="secondary"><Link to={paths.pros()}>How it works for contractors</Link></Button>
          </div>
        </div>
      </section>
    </>
  );
}
