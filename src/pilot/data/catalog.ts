/** Sample work for the pilot's homeowner pages. It reuses the 2.0 sample fixtures: invented jobs and companies, generated photos. */
import { CONTRACTORS } from "@/v2/data/fixtures/contractors";
import { CITIES, MARKETS, TRADES } from "@/v2/data/fixtures/places";
import { PROJECTS } from "@/v2/data/fixtures/projects";
import type { MarketSlug, Project, TradeSlug } from "@/v2/data/types";
import { formatDays, formatMonth } from "@/v2/lib/format";
import type { ProjectDraft } from "./types";

export { MARKETS, TRADES };

/** The pilot leads with these three trades. */
const LEAD_TRADES: TradeSlug[] = ["hardscaping-paving", "painting", "roofing"];
const rank = (p: Project) => { const i = LEAD_TRADES.indexOf(p.tradeSlug); return i < 0 ? LEAD_TRADES.length : 0; };

export const SAMPLE_WORK: Project[] = [...PROJECTS].sort((a, b) => rank(a) - rank(b) || b.completed.localeCompare(a.completed));

export const tradeName = (slug: string) => TRADES.find((t) => t.slug === slug)?.name ?? "";
export const metroName = (slug: string) => MARKETS.find((m) => m.slug === slug)?.name ?? "";
export const isTrade = (v: string | null): v is TradeSlug => TRADES.some((t) => t.slug === v);
export const isMetro = (v: string | null): v is MarketSlug => MARKETS.some((m) => m.slug === v);

export const cityOf = (p: Project) => CITIES.find((c) => c.slug === p.citySlug);
export const metroOf = (p: Project) => cityOf(p)?.marketSlug;
export const companyOf = (p: Project) => CONTRACTORS.find((c) => c.id === p.contractorId);
export const placeOf = (p: Project) => { const c = cityOf(p); const m = MARKETS.find((x) => x.slug === c?.marketSlug); return c ? `${p.neighbourhood}, ${c.name}${m ? `, ${m.region}` : ""}` : p.neighbourhood; };

export function filterWork(filter: { trade?: TradeSlug | null; metro?: MarketSlug | null }): Project[] {
  return SAMPLE_WORK.filter((p) => (!filter.trade || p.tradeSlug === filter.trade) && (!filter.metro || metroOf(p) === filter.metro));
}

export const findWork = (slug: string | undefined) => PROJECTS.find((p) => p.slug === slug);

const bySlug = (slug: string) => PROJECTS.find((p) => p.slug === slug) as Project;
export const HOME_HERO = bySlug("travertine-pool-deck-mccormick-ranch-scottsdale");
export const PAVING_SAMPLE = bySlug("paver-driveway-agritopia-gilbert");
export const TILE_SAMPLE = bySlug("tile-roof-underlayment-ahwatukee-phoenix");
/** A varied first screen: hardscaping, painting and roofing across the three regions. */
export const HOME_GALLERY: Project[] = [
  "tile-roof-underlayment-ahwatukee-phoenix", "paver-patio-ridglea-hills-fort-worth", "exterior-painting-deer-lake-burnaby",
  "paver-patio-albion-maple-ridge", "exterior-painting-lakewood-dallas", "shingle-roof-lynn-valley-north-vancouver",
].map(bySlug);

/** What a project page shows. Built from sample fixtures or from a contractor's own entries. */
export interface PageModel {
  title: string; business: string; place: string;
  photo: { src: string; alt: string; small?: string } | null;
  before?: { src: string; alt: string } | null;
  problem?: string; work: string; kept?: string;
  facts: [string, string][]; materials: string[];
  /** "Sample" for fixtures, "Illustration" for the private example, none for a contractor's own work. */
  badge?: string;
}

export function pageFromSample(p: Project): PageModel {
  return {
    title: p.title, business: companyOf(p)?.name ?? "", place: placeOf(p), photo: p.hero, before: p.before,
    problem: p.wrong, work: p.done, kept: p.stayed,
    facts: [["Trade", tradeName(p.tradeSlug)], ["Completed", formatMonth(p.completed)], ["Time on site", formatDays(p.durationDays)], ...(p.size ? [["Size", p.size] as [string, string]] : [])],
    materials: p.materials, badge: "Sample",
  };
}

/** The labelled illustration for the roofer page. Wording follows the pilot brief; the photo is the existing tile roof sample. */
export const ILLUSTRATION: Omit<ProjectDraft, "id" | "updatedAt"> = {
  businessName: "Example Roofing Co.", trade: "roofing", metro: "greater-phoenix", area: "North Phoenix",
  projectType: "Tile roof underlayment replacement",
  problem: "Rain got in under the tile. The clay tiles were sound, but the underlayment beneath them was worn out.",
  work: "We lifted the original clay tiles, replaced the worn underlayment and reset the same tiles.",
  kept: "The original clay tiles.", durationDays: "3", completed: "", materials: "",
  photoId: null, beforeId: null,
  sample: { photoSrc: TILE_SAMPLE.hero.src, photoAlt: TILE_SAMPLE.hero.alt },
};
