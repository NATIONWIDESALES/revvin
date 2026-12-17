import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCatalog, useCityTradePages, useProjects } from "../data/hooks";
import type { ProjectFilter } from "../data/types";
import { plural } from "../lib/format";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { AreaMap, Button, EmptyState, ProjectCard, SelectField } from "../ui";
import { Loading } from "./NotFound";

const WITHIN = [{ value: "3", label: "Last 3 months" }, { value: "6", label: "Last 6 months" }, { value: "12", label: "Last 12 months" }];

export default function Explore() {
  usePageTitle("Explore projects", "Browse finished patios, driveways, fences, decks, roofs, paint jobs, kitchens and bathrooms by trade and city, and see which local company did each one.");
  const catalog = useCatalog();
  const [params, setParams] = useSearchParams();
  const { data: cityPages } = useCityTradePages();

  // Only known values are read from the address; anything else is ignored.
  const trade = catalog?.trade(params.get("trade") ?? "")?.slug ?? "";
  const city = catalog?.city(params.get("city") ?? "")?.slug ?? "";
  const market = city ? "" : catalog?.market(params.get("market") ?? "")?.slug ?? "";
  const within = WITHIN.some((w) => w.value === params.get("within")) ? params.get("within")! : "";
  const sort = params.get("sort") === "oldest" ? "oldest" : "recent";
  const view = params.get("view") === "map" ? "map" : "list";

  const filter: ProjectFilter = useMemo(() => ({
    trade: trade || undefined, city: city || undefined, market: market || undefined,
    withinMonths: within ? Number(within) : undefined, sort,
  }), [trade, city, market, within, sort]);
  const { data: projects } = useProjects(filter, Boolean(catalog));
  // Pins count matches for the other filters, so picking a city never hides its neighbours.
  const { data: areaProjects } = useProjects({ ...filter, city: undefined, market: undefined }, Boolean(catalog) && view === "map");

  const set = (key: string, value: string) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true, preventScrollReset: true });
  const setArea = (value: string) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    next.delete("city"); next.delete("market");
    const [kind, slug] = value.split(":");
    if (slug) next.set(kind, slug);
    return next;
  }, { replace: true, preventScrollReset: true });

  if (!catalog || !projects) return <Loading />;
  const filtered = Boolean(trade || city || market || within);
  const cityMarket = city ? catalog.city(city)!.marketSlug : market;
  const markets = catalog.markets.filter((m) => !cityMarket || m.slug === cityMarket);
  const pinCounts: Record<string, number> = {};
  for (const p of areaProjects ?? []) pinCounts[p.citySlug] = (pinCounts[p.citySlug] ?? 0) + 1;
  const local = city ? (cityPages ?? []).filter((p) => p.city.slug === city && (!trade || p.tradeSlug === trade)) : [];
  const place = city ? ` in ${catalog.cityLabel(city)}` : market ? ` in ${catalog.market(market)!.name}` : "";

  return (
    <div className="r2-wrap" style={{ paddingBottom: 64 }}>
      <div className="r2-page-head">
        <h1 className="r2-h1">Explore projects</h1>
        <p className="r2-lede" style={{ marginTop: 10 }}>Finished jobs in Metro Vancouver, Greater Phoenix and Dallas-Fort Worth, each with the company that did it.</p>
      </div>

      <form className="r2-filters" aria-label="Filter projects" onSubmit={(e) => e.preventDefault()}>
        <SelectField label="Trade" value={trade} onChange={(v) => set("trade", v)}>
          <option value="">All trades</option>
          {catalog.trades.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
        </SelectField>
        <SelectField label="City or area" value={city ? `city:${city}` : market ? `market:${market}` : ""} onChange={setArea}>
          <option value="">All areas</option>
          {catalog.markets.map((m) => (
            <optgroup key={m.slug} label={`${m.name}, ${m.region}`}>
              <option value={`market:${m.slug}`}>All of {m.name}</option>
              {catalog.cities.filter((c) => c.marketSlug === m.slug).map((c) => <option key={c.slug} value={`city:${c.slug}`}>{c.name}</option>)}
            </optgroup>
          ))}
        </SelectField>
        <SelectField label="Completed within" value={within} onChange={(v) => set("within", v)}>
          <option value="">Any time</option>
          {WITHIN.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
        </SelectField>
        <SelectField label="Sort by" value={sort} onChange={(v) => set("sort", v === "recent" ? "" : v)}>
          <option value="recent">Most recent</option>
          <option value="oldest">Oldest first</option>
        </SelectField>
      </form>

      <div className="r2-toolbar">
        <p aria-live="polite"><strong>{plural(projects.length, "project")}</strong>{place}{filtered && <> <button type="button" className="r2-inline" style={{ background: "none", border: 0, padding: "10px 6px", font: "inherit", color: "inherit", cursor: "pointer" }} onClick={() => setParams(view === "map" ? { view } : {}, { replace: true, preventScrollReset: true })}>Clear filters</button></>}</p>
        <div className="r2-seg" role="group" aria-label="View">
          <button type="button" aria-pressed={view === "list"} onClick={() => set("view", "")}>List</button>
          <button type="button" aria-pressed={view === "map"} onClick={() => set("view", "map")}>Map</button>
        </div>
      </div>

      {view === "map" && (
        <div className="r2-maps" data-count={markets.length}>
          {markets.map((m) => (
            <AreaMap key={m.slug} market={m} cities={catalog.cities.filter((c) => c.marketSlug === m.slug)} counts={pinCounts} selected={city}
              onSelect={(slug) => setArea(slug === city ? `market:${m.slug}` : `city:${slug}`)} />
          ))}
        </div>
      )}

      {projects.length === 0 ? (
        <EmptyState title="No projects match these filters yet"
          action={<Button variant="secondary" onClick={() => setParams(view === "map" ? { view } : {}, { replace: true, preventScrollReset: true })}>Clear filters</Button>}>
          REVVIN is new in these areas, so some trades and cities have no finished jobs to show. Try a wider area or a longer time span.
        </EmptyState>
      ) : (
        <div className="r2-grid">
          {projects.map((p) => <ProjectCard key={p.id} project={p} catalog={catalog} heading="h2" />)}
        </div>
      )}

      {local.length > 0 && (
        <div style={{ marginTop: 40, display: "grid", gap: 12 }}>
          <p className="r2-kicker">Local pages for {catalog.city(city)!.name}</p>
          <ul className="r2-chips">
            {local.map((p) => <li key={p.slug}><Link to={paths.cityTrade(p.city.slug, p.slug)}>{p.label} in {p.city.name}</Link></li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
