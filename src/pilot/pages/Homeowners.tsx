import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { paths } from "../config";
import { useServer } from "../data/hooks";
import { ApprovedCard } from "./Work";
import { companyOf, HOME_GALLERY, HOME_HERO, MARKETS, placeOf, TRADES } from "../data/catalog";
import { Photo, SelectField, usePageTitle, WorkCard } from "../ui";

export default function Homeowners() {
  usePageTitle("See who did the work");
  const navigate = useNavigate();
  const server = useServer();
  const [trade, setTrade] = useState("");
  const [metro, setMetro] = useState("");
  // Approved projects, when there are any, lead the gallery: they are the ones that take requests.
  const approved = useQuery({ queryKey: ["pilot", "srv", "list", "", ""], queryFn: () => server.publicList("", ""), staleTime: 0 });
  const shown = (approved.data ?? []).slice(0, 3);
  const submit = (e: FormEvent) => { e.preventDefault(); navigate(paths.work({ trade, metro })); };
  return (
    <>
      <section className="pl-hero">
        <div className="pl-wrap pl-lead">
          <div className="pl-lead-copy">
            <h1 className="pl-lead-title">See who did the work.</h1>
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
              <button type="submit" className="pl-btn pl-btn-primary">Find projects</button>
            </form>
          </div>
          <figure className="pl-lead-fig">
            <Link to={paths.workDetail(HOME_HERO.slug)} aria-label={HOME_HERO.title} tabIndex={-1}>
              <Photo src={HOME_HERO.hero.src} small={HOME_HERO.hero.small} alt={HOME_HERO.hero.alt} ratio="4/3" focus="deck" eager badge="Sample" sizes="(min-width: 768px) 60vw, 100vw" />
            </Link>
            <figcaption className="pl-lead-cap">
              <Link to={paths.workDetail(HOME_HERO.slug)} className="pl-lead-job">{HOME_HERO.title}</Link>
              <span>{placeOf(HOME_HERO)}</span>
              <span>Work by {companyOf(HOME_HERO)?.name}</span>
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="pl-section">
        <div className="pl-wrap">
          <div className="pl-head">
            <h2 className="pl-h2">Recent work</h2>
            <Link to={paths.work()} className="pl-link">Browse all work</Link>
          </div>
          <div className="pl-grid">{shown.map((p) => <ApprovedCard key={p.slug} project={p} />)}{HOME_GALLERY.slice(0, 6 - shown.length).map((p) => <WorkCard key={p.id} project={p} />)}</div>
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
