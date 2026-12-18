/** Trade setups, places, looks and sample photos for the business app demo. Every company, person and price here is invented and labelled as a sample on screen. */
import { PROJECTS } from "@/v2/data/fixtures/projects";
import type { MarketSlug, TradeSlug } from "@/v2/data/types";
import cleaning from "../images/desk-cleaning.jpg.asset.json";
import hvac from "../images/desk-hvac.jpg.asset.json";
import landscaping from "../images/desk-landscaping.jpg.asset.json";
import paintAfter from "../images/desk-paint-after.jpg.asset.json";
import paintBefore from "../images/desk-paint-before.jpg.asset.json";
import plumbing from "../images/desk-plumbing.jpg.asset.json";

export type TradeKey = "painting" | "landscaping" | "plumbing" | "hvac" | "cleaning" | "roofing" | "paving" | "decks";
export type RegionKey = "bc" | "az" | "tx";
export type ThemeKey = "pine" | "slate" | "brick" | "charcoal";

export interface Region { key: RegionKey; name: string; short: string; metro: MarketSlug; /** An example rate only. The owner sets their own on every estimate. */ taxBps: number; taxName: string }
export const REGIONS: Region[] = [
  { key: "bc", name: "Vancouver area, BC", short: "BC", metro: "metro-vancouver", taxBps: 500, taxName: "GST" },
  { key: "az", name: "Phoenix area, AZ", short: "AZ", metro: "greater-phoenix", taxBps: 860, taxName: "Sales tax" },
  { key: "tx", name: "Dallas area, TX", short: "TX", metro: "dallas-fort-worth", taxBps: 825, taxName: "Sales tax" },
];
export interface City { key: string; name: string; region: RegionKey }
export const CITIES: City[] = [
  ...["Vancouver", "Burnaby", "North Vancouver", "Surrey", "Langley"].map((name) => ({ key: name.toLowerCase().replace(/ /g, "-"), name, region: "bc" as const })),
  ...["Phoenix", "Scottsdale", "Mesa", "Gilbert", "Chandler"].map((name) => ({ key: name.toLowerCase(), name, region: "az" as const })),
  ...["Dallas", "Plano", "Fort Worth", "Arlington", "Frisco"].map((name) => ({ key: name.toLowerCase().replace(/ /g, "-"), name, region: "tx" as const })),
];
export const cityOf = (key: string) => CITIES.find((c) => c.key === key);
export const regionOf = (cityKey: string) => REGIONS.find((r) => r.key === cityOf(cityKey)?.region) ?? REGIONS[0];
export const placeName = (cityKey: string) => { const c = cityOf(cityKey); return c ? `${c.name}, ${regionOf(cityKey).short}` : ""; };

export interface Theme { key: ThemeKey; name: string; accent: string; deep: string; soft: string }
export const THEMES: Theme[] = [
  { key: "pine", name: "Pine", accent: "#11613B", deep: "#0C4A2D", soft: "#E9F1EB" },
  { key: "slate", name: "Slate", accent: "#2C4A5E", deep: "#1F3646", soft: "#E8EEF1" },
  { key: "brick", name: "Brick", accent: "#8A3B22", deep: "#6B2C18", soft: "#F4E8E2" },
  { key: "charcoal", name: "Charcoal", accent: "#26292B", deep: "#141617", soft: "#ECEBE7" },
];
export const themeOf = (key: string) => THEMES.find((t) => t.key === key) ?? THEMES[0];

export interface SamplePhoto { key: string; src: string; alt: string; region: RegionKey }
const made = (key: string, asset: { url: string }, alt: string, region: RegionKey): SamplePhoto => ({ key, src: asset.url, alt, region });
const fixture = (key: string, slug: string, region: RegionKey): SamplePhoto => {
  const p = PROJECTS.find((x) => x.slug === slug);
  return { key, src: p?.hero.small ?? p?.hero.src ?? "", alt: p?.hero.alt ?? "", region };
};
export const PHOTO_BEFORE = made("paint-before", paintBefore, "A scuffed beige living room wall with patched spots, before painting", "bc");

export interface PriceLine { label: string; unitCents: number }
export interface Kit {
  key: TradeKey; name: string; services: string[];
  question: { label: string; options: string[] };
  /** A starting price list. Sample figures, every line editable. */
  prices: PriceLine[];
  photos: SamplePhoto[];
  /** The sample business used by "Fill with a sample". */
  sample: { name: string; city: string; about: string; job: string };
  /** The matching trade in the Project Boost pilot, when it has one. */
  pilotTrade?: TradeSlug;
}
const price = (label: string, dollars: number): PriceLine => ({ label, unitCents: Math.round(dollars * 100) });

export const KITS: Kit[] = [
  { key: "painting", name: "Painting", pilotTrade: "painting",
    services: ["Interior painting", "Exterior painting", "Cabinet refinishing", "Trim and doors", "Deck and fence staining"],
    question: { label: "Inside or outside?", options: ["Interior", "Exterior", "Both"] },
    prices: [price("Walls, two coats (per room)", 420), price("Trim and doors (per room)", 140), price("Patch and prep (per hour)", 65), price("Paint and supplies", 190), price("Ceilings (per room)", 160)],
    photos: [made("paint-after", paintAfter, "A painter rolling warm white paint onto a living room wall", "bc"), fixture("paint-burnaby", "exterior-painting-deer-lake-burnaby", "bc"), fixture("paint-chandler", "stucco-repaint-ocotillo-chandler", "az"), fixture("paint-dallas", "exterior-painting-lakewood-dallas", "tx")],
    sample: { name: "Heron Lane Painting", city: "vancouver", about: "Interior and exterior repaints for houses and townhomes.", job: "Living room, hallway and one bedroom. The walls are scuffed and there are a few patched spots. Ceilings are fine." } },
  { key: "landscaping", name: "Landscaping",
    services: ["Garden beds and planting", "Lawn installation", "Seasonal cleanup", "Hedge and shrub trimming", "Mulch and edging"],
    question: { label: "How big is the area?", options: ["A bed or a strip", "Front yard", "Back yard", "Whole property"] },
    prices: [price("Bed preparation (per hour)", 60), price("Bark mulch (per yard)", 75), price("Plants allowance", 350), price("Sod, supplied and laid (per sq ft)", 1.8), price("Green waste load", 95)],
    photos: [made("landscaping", landscaping, "A landscaper setting a plant into a fresh mulched garden bed", "bc")],
    sample: { name: "Fern and Cedar Landscaping", city: "surrey", about: "Planting, lawns and seasonal cleanups for family homes.", job: "The front bed is overgrown. We want it cleared, edged and replanted with low upkeep plants, plus fresh mulch." } },
  { key: "plumbing", name: "Plumbing",
    services: ["Leak repair", "Water heater replacement", "Drain clearing", "Fixture installation", "Shutoff valve replacement"],
    question: { label: "How soon do you need us?", options: ["Water is leaking now", "This week", "Planning ahead"] },
    prices: [price("Service call", 89), price("Labour (per hour)", 115), price("50 gallon tank water heater", 780), price("Water heater install labour", 650), price("Shutoff valve replacement", 120)],
    photos: [made("plumbing", plumbing, "A plumber tightening a fitting on a new water heater in a garage", "tx")],
    sample: { name: "Bluebonnet Plumbing", city: "plano", about: "Repairs and water heaters, with the price agreed before work starts.", job: "The water heater in the garage is leaking from the bottom and is about twelve years old. We would like it replaced." } },
  { key: "hvac", name: "Heating and cooling",
    services: ["AC repair", "Seasonal tune-up", "System replacement", "Heat pump service", "Thermostat installation"],
    question: { label: "What is the system doing?", options: ["Not cooling", "Not heating", "Making a noise", "Due for a tune-up", "I want a replacement price"] },
    prices: [price("Diagnostic visit", 95), price("Labour (per hour)", 110), price("Capacitor replacement", 185), price("Refrigerant (per pound)", 85), price("Seasonal tune-up", 149)],
    photos: [made("hvac", hvac, "A technician connecting gauges to a new outdoor air conditioning unit", "az")],
    sample: { name: "Copper Mesa Air", city: "phoenix", about: "AC repair and replacement, quoted in writing before we start.", job: "The outdoor unit runs but the house is not cooling. The filter was changed last month." } },
  { key: "cleaning", name: "House cleaning",
    services: ["Standard clean", "Deep clean", "Move in or move out", "Recurring service", "Post-renovation clean"],
    question: { label: "How often?", options: ["One time", "Every week", "Every two weeks", "Move in or move out"] },
    prices: [price("Standard clean (per visit)", 160), price("Deep clean add-on", 90), price("Inside oven", 35), price("Inside fridge", 35), price("Interior windows (per hour)", 45)],
    photos: [made("cleaning", cleaning, "A gloved hand wiping a bright kitchen counter beside a caddy of supplies", "tx")],
    sample: { name: "Tidy Porch Cleaning", city: "dallas", about: "Regular and one-time cleans for busy households.", job: "Three bedroom house, two bathrooms. We would like a deep clean first, then a visit every two weeks." } },
  { key: "roofing", name: "Roofing", pilotTrade: "roofing",
    services: ["Roof repair", "Roof replacement", "Inspection", "Flashing and vents", "Gutter repair"],
    question: { label: "What kind of roof?", options: ["Shingle", "Tile", "Flat", "Not sure"] },
    prices: [price("Roof inspection", 150), price("Shingle repair (per square)", 425), price("Flashing repair", 280), price("Underlayment (per square)", 310), price("Tear-off disposal", 180)],
    photos: [fixture("roof-mesa", "shingle-roof-las-sendas-mesa", "az"), fixture("roof-phoenix", "tile-roof-underlayment-ahwatukee-phoenix", "az"), fixture("roof-northvan", "shingle-roof-lynn-valley-north-vancouver", "bc"), fixture("roof-dallas", "impact-shingle-roof-lake-highlands-dallas", "tx")],
    sample: { name: "Ridgeback Roofing", city: "mesa", about: "Repairs and re-roofs on shingle, tile and flat roofs.", job: "A few shingles came off the back slope in the last storm and there is a stain on the bedroom ceiling below." } },
  { key: "paving", name: "Patios and paving", pilotTrade: "hardscaping-paving",
    services: ["Paver patios", "Paver driveways", "Walkways", "Retaining walls", "Repairs and relevelling"],
    question: { label: "What are we building?", options: ["Patio", "Driveway", "Walkway", "Retaining wall"] },
    prices: [price("Excavation and base (per sq ft)", 6.5), price("Pavers, supplied and laid (per sq ft)", 14), price("Edge restraint (per linear ft)", 4), price("Polymeric sand and compaction", 240), price("Spoil disposal", 180)],
    photos: [fixture("pave-fort-worth", "paver-patio-ridglea-hills-fort-worth", "tx"), fixture("pave-gilbert", "paver-driveway-agritopia-gilbert", "az"), fixture("pave-maple-ridge", "paver-patio-albion-maple-ridge", "bc")],
    sample: { name: "Stone Path Paving", city: "fort-worth", about: "Patios, driveways and walkways in pavers.", job: "We want a paver patio off the back door, roughly 14 by 18 feet, with room for a table and a grill." } },
  { key: "decks", name: "Decks and fences", pilotTrade: "fencing-decks",
    services: ["New decks", "Deck repair", "Cedar fences", "Gates", "Stairs and railings"],
    question: { label: "New or repair?", options: ["New build", "Repair", "Replace what is there"] },
    prices: [price("Framing and footings (per sq ft)", 18), price("Decking, supplied and laid (per sq ft)", 16), price("Stairs (per step)", 95), price("Railing (per linear ft)", 48), price("Permit drawings", 350)],
    photos: [fixture("deck-langley", "composite-deck-murrayville-langley", "bc"), fixture("fence-surrey", "cedar-fence-cloverdale-surrey", "bc"), fixture("deck-plano", "cedar-deck-deerfield-plano", "tx"), fixture("fence-frisco", "horizontal-fence-stonebriar-frisco", "tx")],
    sample: { name: "Tall Cedar Decks", city: "langley", about: "Decks, stairs and cedar fences, built to permit.", job: "The old deck boards are soft in a few places. We would like a price to replace the boards and the stairs." } },
];
export const kitOf = (key: string) => KITS.find((k) => k.key === key) ?? KITS[0];
export const isTradeKey = (v: unknown): v is TradeKey => KITS.some((k) => k.key === v);
const ALL_PHOTOS = [...KITS.flatMap((k) => k.photos), PHOTO_BEFORE];
export const photoOf = (key: string | null | undefined) => ALL_PHOTOS.find((p) => p.key === key);
/** A trade's sample photos, the ones from the chosen area first. */
export const photosFor = (trade: string, cityKey: string) => { const r = regionOf(cityKey).key; return [...kitOf(trade).photos].sort((a, b) => Number(b.region === r) - Number(a.region === r)); };
