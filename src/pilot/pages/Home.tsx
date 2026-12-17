import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { paths } from "../config";
import { companyOf, HOME_GALLERY, HOME_HERO, MARKETS, placeOf, TRADES } from "../data/catalog";
import { Photo, SelectField, usePageTitle, WorkCard } from "../ui";

export default function Home() {
  usePageTitle("See who did the work");
  const navigate = useNavigate();
  const [trade, setTrade] = useState("");
  const [metro, setMetro] = useState("");
  const submit = (e: FormEvent) => { e.preventDefault(); navigate(paths.work({ trade, metro })); };
  return (
    <>
      <section className="pl-hero">
        <div className="pl-wrap">
          <div className="pl-hero-copy">
            <h1 className="pl-display">See who did the work.</h1>
            <div>
              <p className="pl-lede">Finished jobs, shown by the business that did them. Find one like yours.</p>
              <form className="pl-search" onSubmit={submit} role="search" aria-label="Find finished work">
                <SelectField label="Project type" value={trade} onChange={setTrade}>
                  <option value="">Any project</option>
                  {TRADES.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
                </SelectField>
                <SelectField label="Area" value={metro} onChange={setMetro}>
                  <option value="">Any area</option>
                  {MARKETS.map((m) => <option key={m.slug} value={m.slug}>{m.name}</option>)}
                </SelectField>
                <button type="submit" className="pl-btn pl-btn-primary">Show work</button>
              </form>
            </div>
          </div>
          <figure>
            <Link to={paths.workDetail(HOME_HERO.slug)} aria-label={HOME_HERO.title} tabIndex={-1}>
              <Photo src={HOME_HERO.hero.src} small={HOME_HERO.hero.small} alt={HOME_HERO.hero.alt} ratio="16/9" eager badge="Sample" sizes="(min-width: 1180px) 1116px, 100vw" />
            </Link>
            <figcaption className="pl-caption"><Link to={paths.workDetail(HOME_HERO.slug)}>{HOME_HERO.title}</Link>. {placeOf(HOME_HERO)}. By {companyOf(HOME_HERO)?.name}.</figcaption>
          </figure>
        </div>
      </section>

      <section className="pl-section">
        <div className="pl-wrap">
          <div className="pl-head">
            <h2 className="pl-h2">Recent work</h2>
            <Link to={paths.work()} className="pl-link">Browse all work</Link>
          </div>
          <div className="pl-grid">{HOME_GALLERY.map((p) => <WorkCard key={p.id} project={p} />)}</div>
        </div>
      </section>

      <section className="pl-section pl-band">
        <div className="pl-wrap pl-stack">
          <h2 className="pl-h2">Did the work? Show it.</h2>
          <p className="pl-lede">A project page for your finished job is free. See yours before you sign in.</p>
          <p className="pl-actions"><Link to={paths.pros()} className="pl-btn pl-btn-primary">For businesses</Link></p>
        </div>
      </section>
    </>
  );
}
