import type { City, Market } from "../data/types";
import { plural } from "../lib/format";

/**
 * A schematic map: pins sit roughly where each city is within its market.
 * It shows areas only. No street, address or tile service is involved.
 */
export function AreaMap({ market, cities, counts, selected, onSelect }: { market: Market; cities: City[]; counts: Record<string, number>; selected?: string; onSelect: (citySlug: string) => void }) {
  const total = cities.reduce((n, c) => n + (counts[c.slug] ?? 0), 0);
  return (
    <figure className="r2-map">
      <div className="r2-map-canvas" role="group" aria-label={`${market.name} area map`}>
        {cities.map((c) => {
          const n = counts[c.slug] ?? 0;
          const style = { left: `${c.x}%`, top: `${c.y}%` };
          if (n === 0) return <span key={c.slug} className="r2-pin" data-empty="true" style={style}><span className="r2-pin-dot" /><span className="r2-pin-name">{c.name}</span></span>;
          return (
            <button key={c.slug} type="button" className="r2-pin" style={style} aria-pressed={selected === c.slug} onClick={() => onSelect(c.slug)}
              aria-label={`${c.name}: ${plural(n, "project")}`}>
              <span className="r2-pin-dot" aria-hidden="true">{n}</span>
              <span className="r2-pin-name" aria-hidden="true">{c.name}</span>
            </button>
          );
        })}
      </div>
      <figcaption><strong>{market.name}, {market.region}</strong><span>{plural(total, "project")}. Schematic map: pins mark cities, not addresses.</span></figcaption>
    </figure>
  );
}
