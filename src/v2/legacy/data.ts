import tilePhoenix from "./images/roof-tile-phoenix.jpg.asset.json";
import flatPhoenix from "./images/roof-flat-phoenix.jpg.asset.json";
import shingleScottsdale from "./images/roof-shingle-scottsdale.jpg.asset.json";
import clayScottsdale from "./images/roof-clay-scottsdale.jpg.asset.json";
import flatMesa from "./images/roof-flat-mesa.jpg.asset.json";
import shingleMesa from "./images/roof-shingle-mesa.jpg.asset.json";
import tileMesa from "./images/roof-tile-mesa.jpg.asset.json";

export type MaterialKey = "tile" | "shingle" | "flat";
export type ScopeKey = "replacement" | "repair" | "coating";

export interface Company {
  slug: string;
  name: string;
  city: string;
  area: string;
  about: string;
  services: string[];
}

export interface Project {
  slug: string;
  title: string;
  companySlug: string;
  city: string;
  area: string;
  materialKey: MaterialKey;
  material: string;
  scopeKey: ScopeKey;
  scope: string;
  duration: string;
  completed: string;
  completedISO: string;
  image: string;
  alt: string;
  summary: string;
  stayed: string;
  changed: string;
  why: string;
  /** Set only for work a business added to its own preview page this session. */
  ownerName?: string;
  samplePhoto?: boolean;
}

export const MATERIALS: { key: MaterialKey; label: string }[] = [
  { key: "tile", label: "Tile" },
  { key: "shingle", label: "Shingle" },
  { key: "flat", label: "Flat roof" },
];

export const SCOPES: { key: ScopeKey; label: string }[] = [
  { key: "replacement", label: "Replacement" },
  { key: "repair", label: "Repair" },
  { key: "coating", label: "Coating" },
];

export const CITIES = ["Phoenix", "Mesa", "Scottsdale"];

export const METRO_CITIES = [
  "Phoenix", "Mesa", "Scottsdale", "Tempe", "Chandler", "Gilbert", "Glendale", "Peoria",
];

/** Fictional companies, written for this demo only. */
export const COMPANIES: Company[] = [
  {
    slug: "arroyo-roofing",
    name: "Arroyo Roofing",
    city: "Phoenix",
    area: "Central and North Phoenix",
    about: "A small Phoenix crew that works mostly on tile and flat roofs, and reuses sound material where it can.",
    services: ["Tile underlayment replacement", "Flat roof coating", "Leak tracing and repair"],
  },
  {
    slug: "palo-brea-roofworks",
    name: "Palo Brea Roofworks",
    city: "Scottsdale",
    area: "Scottsdale and Paradise Valley",
    about: "Reroofing and restoration for Scottsdale homes, from shingle replacements to hand-laid clay tile.",
    services: ["Shingle roof replacement", "Clay tile restoration", "Roof inspections"],
  },
  {
    slug: "ocotillo-roof-co",
    name: "Ocotillo Roof Co.",
    city: "Mesa",
    area: "Mesa and the East Valley",
    about: "An East Valley roofer handling storm repairs, patio and carport roofs, and full tile reroofs.",
    services: ["Storm and monsoon repair", "Patio and carport roofs", "Concrete tile reroofing"],
  },
];

/** Sample projects. Ordered newest first; the first one is the featured job. */
export const PROJECTS: Project[] = [
  {
    slug: "original-tile-new-underlayment",
    title: "Original tile. New underlayment.",
    companySlug: "arroyo-roofing",
    city: "Phoenix",
    area: "North Central Phoenix",
    materialKey: "tile",
    material: "Concrete tile",
    scopeKey: "replacement",
    scope: "Underlayment replacement",
    duration: "4 days",
    completed: "October 2026",
    completedISO: "2026-10-12",
    image: tilePhoenix.url,
    alt: "Single-story Phoenix home with a terracotta concrete tile hip roof in late afternoon light",
    summary: "The tiles were fine. The water barrier under them was not. The crew lifted the reusable concrete tiles, replaced the failing underlayment, and reset the same tiles.",
    stayed: "The original concrete tiles. They were lifted by hand, stacked on the roof, and reset in their courses. A small number of cracked pieces were swapped for matching salvage.",
    changed: "The water barrier. The brittle felt underlayment came off down to the deck and was replaced with a new two-layer underlayment, along with new flashing at the valleys and pipes.",
    why: "On a tile roof the tile sheds sun and most rain, but the underlayment is what keeps water out. Here it had dried out and was letting water through at the valleys, while the tile still had decades left.",
  },
  {
    slug: "clay-tile-relaid-by-hand",
    title: "Clay tile, relaid by hand.",
    companySlug: "palo-brea-roofworks",
    city: "Scottsdale",
    area: "Central Scottsdale",
    materialKey: "tile",
    material: "Two-piece clay tile",
    scopeKey: "repair",
    scope: "Entry and front slope restoration",
    duration: "6 days",
    completed: "November 2026",
    completedISO: "2026-11-06",
    image: clayScottsdale.url,
    alt: "Spanish revival home in Scottsdale with red clay barrel tile over a white stucco arched entry",
    summary: "Slipped and broken barrel tiles over the entry were taken up, the deck was repaired, and the clay was relaid by hand in its original irregular pattern.",
    stayed: "Most of the original clay tile and the exposed rafter tails.",
    changed: "Underlayment on the front slope, the mortar at the ridge, and about one in ten tiles, replaced with reclaimed clay to match.",
    why: "Tiles had slipped out of place over the entry and were exposing the underlayment to direct sun.",
  },
  {
    slug: "a-flat-roof-that-drains",
    title: "A flat roof that drains.",
    companySlug: "arroyo-roofing",
    city: "Phoenix",
    area: "Central Phoenix",
    materialKey: "flat",
    material: "Foam with elastomeric coating",
    scopeKey: "coating",
    scope: "Repair and recoat",
    duration: "3 days",
    completed: "September 2026",
    completedISO: "2026-09-18",
    image: flatPhoenix.url,
    alt: "Mid-century Phoenix ranch home seen from above with a bright white coated flat roof",
    summary: "Low spots that held water after every storm were built back up, the scuppers were cleared and reset, and the whole roof received a new white coating.",
    stayed: "The existing foam roof, which was sound across most of the surface.",
    changed: "Three ponding areas, both scuppers, and the full top coat.",
    why: "Standing water was breaking down the old coating and had started to reach the foam beneath it.",
  },
  {
    slug: "new-shingles-old-ranch",
    title: "New shingles on a 1980s ranch.",
    companySlug: "palo-brea-roofworks",
    city: "Scottsdale",
    area: "North Scottsdale",
    materialKey: "shingle",
    material: "Architectural asphalt shingle",
    scopeKey: "replacement",
    scope: "Full roof replacement",
    duration: "3 days",
    completed: "October 2026",
    completedISO: "2026-10-27",
    image: shingleScottsdale.url,
    alt: "Ranch-style Scottsdale home with a new tan architectural shingle roof and a saguaro in the front yard",
    summary: "Two worn layers of shingle came off. The deck was checked and patched, then a single new layer went on with new ridge vents and drip edge.",
    stayed: "The roof deck, apart from four sheets of sun-damaged plywood.",
    changed: "Everything above the deck: underlayment, shingles, ridge vents, drip edge and pipe boots.",
    why: "The old shingles had lost most of their granules and were curling along the south-facing slopes.",
  },
  {
    slug: "one-slope-after-the-monsoon",
    title: "One slope, after the monsoon.",
    companySlug: "ocotillo-roof-co",
    city: "Mesa",
    area: "East Mesa",
    materialKey: "shingle",
    material: "Asphalt shingle",
    scopeKey: "repair",
    scope: "Storm repair, front slope",
    duration: "1 day",
    completed: "August 2026",
    completedISO: "2026-08-21",
    image: shingleMesa.url,
    alt: "Gabled Mesa home with a charcoal shingle roof under tall monsoon clouds",
    summary: "Wind lifted shingles along the front slope. That slope was stripped and reshingled to match, and the rest of the roof was left alone.",
    stayed: "The back slope and both side gables, which were inspected and found sound.",
    changed: "The front slope shingles, its underlayment, and one pipe boot.",
    why: "A monsoon storm tore shingles loose on the windward side and left the deck exposed in two places.",
  },
  {
    slug: "patio-roof-rebuilt-flat",
    title: "Patio roof, rebuilt flat.",
    companySlug: "ocotillo-roof-co",
    city: "Mesa",
    area: "West Mesa",
    materialKey: "flat",
    material: "Single-ply membrane",
    scopeKey: "replacement",
    scope: "Patio and carport reroof",
    duration: "2 days",
    completed: "November 2026",
    completedISO: "2026-11-19",
    image: flatMesa.url,
    alt: "Block home in Mesa with a flat patio and carport roof covered in light gray membrane",
    summary: "A leaking rolled roof over the patio and carport was removed and replaced with a single-ply membrane, new edge metal and a proper drain.",
    stayed: "The patio framing and posts.",
    changed: "Roof sheathing in one corner, the full roof surface, the edge metal and the drain.",
    why: "The old rolled roofing had split at the seams and water was tracking back toward the house wall.",
  },
  {
    slug: "flat-concrete-tile-full-reroof",
    title: "Flat concrete tile, start to finish.",
    companySlug: "ocotillo-roof-co",
    city: "Mesa",
    area: "Northeast Mesa",
    materialKey: "tile",
    material: "Flat concrete tile",
    scopeKey: "replacement",
    scope: "Full tile reroof",
    duration: "7 days",
    completed: "July 2026",
    completedISO: "2026-07-30",
    image: tileMesa.url,
    alt: "Two-story stucco home in Mesa with a new gray-brown flat concrete tile roof at dusk",
    summary: "A full reroof on a two-story home: old tile and underlayment removed, new underlayment installed, and new flat-profile concrete tile set across every slope.",
    stayed: "The roof deck and fascia.",
    changed: "Underlayment, battens, tile, and all hip and ridge pieces.",
    why: "The original tile had become brittle and too many pieces were breaking to reuse it.",
  },
];

export const FEATURED = PROJECTS[0];

export function companyBySlug(slug: string | undefined): Company | undefined {
  return COMPANIES.find((c) => c.slug === slug);
}
export function projectBySlug(slug: string | undefined): Project | undefined {
  return PROJECTS.find((p) => p.slug === slug);
}
export function projectsByCompany(slug: string): Project[] {
  return PROJECTS.filter((p) => p.companySlug === slug);
}
