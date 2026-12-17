import type { Contractor } from "../types";

type Seed = Omit<Contractor, "sample">;

/** Twelve invented companies. None is a real business. Phone numbers use the reserved 555-01xx range. */
const SEED: Seed[] = [
  { id: "c01", slug: "alouette-stoneworks", name: "Alouette Stoneworks", initials: "AS", tradeSlugs: ["hardscaping-paving", "concrete"], marketSlug: "metro-vancouver", citySlugs: ["maple-ridge", "langley", "coquitlam"], phone: "604-555-0112", verified: true,
    about: "A four person crew that builds paver patios, driveways and concrete flatwork east of the Pitt River. Most of the work is base preparation, because that is what keeps a patio flat through wet winters." },
  { id: "c02", slug: "fraserview-fence-and-deck", name: "Fraserview Fence and Deck", initials: "FF", tradeSlugs: ["fencing-decks"], marketSlug: "metro-vancouver", citySlugs: ["langley", "surrey"], phone: "604-555-0127", verified: true,
    about: "Cedar fences and backyard decks in Langley and Surrey. Posts are set in concrete below the frost line and every deck is permitted where the city requires it." },
  { id: "c03", slug: "seymour-ridge-roofing", name: "Seymour Ridge Roofing", initials: "SR", tradeSlugs: ["roofing"], marketSlug: "metro-vancouver", citySlugs: ["north-vancouver", "burnaby", "coquitlam"], phone: "604-555-0139", verified: false,
    about: "Re-roofing for houses on the North Shore and the Tri-Cities, with a focus on ventilation and moss prone slopes." },
  { id: "c04", slug: "brunette-kitchen-and-bath", name: "Brunette Kitchen and Bath", initials: "BK", tradeSlugs: ["kitchen-bath", "painting"], marketSlug: "metro-vancouver", citySlugs: ["burnaby", "coquitlam"], phone: "604-555-0146", verified: true,
    about: "Kitchen and bathroom renovations in older Burnaby and Coquitlam houses, plus the painting that finishes them. One project lead stays on the job from demolition to the last coat." },
  { id: "c05", slug: "saguaro-line-pavers", name: "Saguaro Line Pavers", initials: "SL", tradeSlugs: ["hardscaping-paving", "concrete"], marketSlug: "greater-phoenix", citySlugs: ["scottsdale", "phoenix", "gilbert"], phone: "480-555-0118", verified: true,
    about: "Pool decks, patios and driveways in pavers and decorative concrete across the East Valley. Work is scheduled for early mornings in summer so the base and the crew both hold up." },
  { id: "c06", slug: "camelback-crest-roofing", name: "Camelback Crest Roofing", initials: "CC", tradeSlugs: ["roofing"], marketSlug: "greater-phoenix", citySlugs: ["phoenix", "mesa"], phone: "602-555-0124", verified: true,
    about: "Tile, shingle and flat roofs in Phoenix and Mesa. Tile jobs reuse sound tile and replace the underlayment beneath it, which is the part that actually wears out." },
  { id: "c07", slug: "desert-lark-painting", name: "Desert Lark Painting", initials: "DL", tradeSlugs: ["painting"], marketSlug: "greater-phoenix", citySlugs: ["chandler", "gilbert", "mesa"], phone: "480-555-0133", verified: false,
    about: "Exterior stucco repaints and interior painting in Chandler, Gilbert and Mesa. Cracks are patched and primed before any colour goes on." },
  { id: "c08", slug: "ocotillo-bath-and-kitchen", name: "Ocotillo Bath and Kitchen", initials: "OB", tradeSlugs: ["kitchen-bath"], marketSlug: "greater-phoenix", citySlugs: ["scottsdale", "phoenix"], phone: "602-555-0141", verified: true,
    about: "Kitchen and bathroom remodels in Scottsdale and central Phoenix, from walk-in showers to full kitchens with a new island." },
  { id: "c09", slug: "trinity-fork-concrete", name: "Trinity Fork Concrete", initials: "TF", tradeSlugs: ["concrete", "hardscaping-paving"], marketSlug: "dallas-fort-worth", citySlugs: ["fort-worth", "arlington"], phone: "817-555-0115", verified: true,
    about: "Driveways, patios and paver work on the west side of the Metroplex. Slabs are poured over prepared, compacted base with steel, because North Texas clay moves." },
  { id: "c10", slug: "blackland-fence-co", name: "Blackland Fence Co.", initials: "BF", tradeSlugs: ["fencing-decks"], marketSlug: "dallas-fort-worth", citySlugs: ["plano", "frisco"], phone: "972-555-0122", verified: true,
    about: "Cedar fences and decks in Plano and Frisco, built on steel posts and checked against HOA rules before the first post goes in." },
  { id: "c11", slug: "red-oak-roof-and-exterior", name: "Red Oak Roof and Exterior", initials: "RO", tradeSlugs: ["roofing", "painting"], marketSlug: "dallas-fort-worth", citySlugs: ["dallas", "plano"], phone: "214-555-0136", verified: false,
    about: "Roof replacements and exterior painting in Dallas and Plano, including hail claims work with impact rated shingles." },
  { id: "c12", slug: "bluebonnet-remodel-studio", name: "Bluebonnet Remodel Studio", initials: "BR", tradeSlugs: ["kitchen-bath"], marketSlug: "dallas-fort-worth", citySlugs: ["dallas", "frisco"], phone: "214-555-0149", verified: true,
    about: "Kitchens and bathrooms in Dallas and Frisco. Many jobs keep the room's footprint and put the budget into cabinets, surfaces and lighting." },
];

export const CONTRACTORS: Contractor[] = SEED.map((c) => ({ ...c, sample: true }));
