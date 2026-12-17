import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { paths } from "../config";
import { filterWork, isMetro, isTrade, MARKETS, metroName, tradeName, TRADES } from "../data/catalog";
import { usePublicImage, useServer } from "../data/hooks";
import type { PublicProject } from "../data/server";
import { Photo, SelectField, usePageTitle, WorkCard } from "../ui";

export function ApprovedCard({ project, heading: Heading = "h3" }: { project: PublicProject; heading?: "h2" | "h3" }) {
  const url = usePublicImage(project.assets.find((a) => a.kind === "after")?.id);
  const place = [project.area_label === "Region only" ? "" : project.area_label, metroName(project.metro)].filter(Boolean).join(", ");
  return (
    <article>
      <Link to={paths.workDetail(project.slug)} aria-label={project.project_type} tabIndex={-1}>
        <Photo src={url} alt={`${project.project_type}, finished`} badge={project.business.fixture ? "Fictional example" : undefined} />
      </Link>
      <Heading className="pl-card-title"><Link to={paths.workDetail(project.slug)}>{project.project_type}</Link></Heading>
      <p className="pl-card-meta">{[tradeName(project.trade), place].filter(Boolean).join(". ")}</p>
      <p className="pl-card-meta">By {project.business.name}</p>
    </article>
  );
}

/** Filters live in the address as fixed values only. Anything else is ignored. */
export default function Work() {
  usePageTitle("Browse finished work");
  const [params, setParams] = useSearchParams();
  const server = useServer();
  const trade = isTrade(params.get("trade")) ? params.get("trade") : null;
  const metro = isMetro(params.get("metro")) ? params.get("metro") : null;
  const approved = useQuery({ queryKey: ["pilot", "srv", "list", metro ?? "", trade ?? ""], queryFn: () => server.publicList(metro ?? "", trade ?? ""), staleTime: 0 });
  const samples = filterWork({ trade: trade as never, metro: metro as never });
  const set = (key: "trade" | "metro", value: string) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true, preventScrollReset: true });
  const list = approved.data ?? [];
  return (
    <section className="pl-section">
      <div className="pl-wrap">
        <div className="pl-stack" style={{ marginBottom: 28 }}>
          <h1 className="pl-h1">Finished work</h1>
          <p className="pl-lede">Approved projects come first. Each one was approved by the property owner before it was shown.</p>
        </div>
        <div className="pl-row" style={{ maxWidth: 560, marginBottom: 32 }}>
          <SelectField label="Project type" value={trade ?? ""} onChange={(v) => set("trade", v)}>
            <option value="">Any project</option>
            {TRADES.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
          </SelectField>
          <SelectField label="Area" value={metro ?? ""} onChange={(v) => set("metro", v)}>
            <option value="">Any area</option>
            {MARKETS.map((m) => <option key={m.slug} value={m.slug}>{m.name}</option>)}
          </SelectField>
        </div>
        <h2 className="pl-h2" style={{ marginBottom: 6 }}>Approved projects</h2>
        <p className="pl-small pl-muted" aria-live="polite" style={{ marginBottom: 20 }}>{approved.isLoading ? "Loading..." : approved.error ? "" : list.length === 1 ? "1 project" : `${list.length} projects`}</p>
        {approved.error
          ? <p className="pl-error" role="alert">Approved projects could not be loaded. Reload the page to try again.</p>
          : !approved.isLoading && list.length === 0
            ? <div className="pl-empty"><h3 className="pl-h3">No approved projects here yet.</h3><p className="pl-muted">Nothing has been approved for this {trade || metro ? "choice" : "pilot"} so far. Business listings alone are never shown as proof of work.</p>{(trade || metro) && <Link to={paths.work()} className="pl-link">Show all work</Link>}</div>
            : <div className="pl-grid">{list.map((p) => <ApprovedCard key={p.slug} project={p} />)}</div>}
        <h2 className="pl-h2" style={{ margin: "56px 0 6px" }}>Sample work</h2>
        <p className="pl-small pl-muted" style={{ marginBottom: 20 }}>Samples made for the pilot. The companies are invented and these are not real jobs.</p>
        {samples.length === 0 ? (
          <div className="pl-empty">
            <h3 className="pl-h3">No sample work matches yet.</h3>
            <p className="pl-muted">Try a different project type or area.</p>
            <Link to={paths.work()} className="pl-link">Show all work</Link>
          </div>
        ) : <div className="pl-grid">{samples.map((p) => <WorkCard key={p.id} project={p} heading="h3" />)}</div>}
      </div>
    </section>
  );
}
