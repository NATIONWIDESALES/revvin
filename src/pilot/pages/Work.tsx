import { Link, useSearchParams } from "react-router-dom";
import { paths } from "../config";
import { filterWork, isMetro, isTrade, MARKETS, TRADES } from "../data/catalog";
import { SelectField, usePageTitle, WorkCard } from "../ui";

/** Filters live in the address as fixed values only. Anything else is ignored. */
export default function Work() {
  usePageTitle("Browse finished work");
  const [params, setParams] = useSearchParams();
  const trade = isTrade(params.get("trade")) ? params.get("trade") : null;
  const metro = isMetro(params.get("metro")) ? params.get("metro") : null;
  const list = filterWork({ trade: trade as never, metro: metro as never });
  const set = (key: "trade" | "metro", value: string) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true, preventScrollReset: true });
  return (
    <section className="pl-section">
      <div className="pl-wrap">
        <div className="pl-stack" style={{ marginBottom: 28 }}>
          <h1 className="pl-h1">Finished work</h1>
          <p className="pl-lede">Every job here is a sample for the pilot. The companies are invented.</p>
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
        <p className="pl-small pl-muted" aria-live="polite" style={{ marginBottom: 20 }}>{list.length === 1 ? "1 project" : `${list.length} projects`}</p>
        {list.length === 0 ? (
          <div className="pl-empty">
            <h2 className="pl-h3">No sample work matches yet.</h2>
            <p className="pl-muted">Try a different project type or area.</p>
            <Link to={paths.work()} className="pl-link">Show all work</Link>
          </div>
        ) : <div className="pl-grid">{list.map((p) => <WorkCard key={p.id} project={p} heading="h2" />)}</div>}
      </div>
    </section>
  );
}
