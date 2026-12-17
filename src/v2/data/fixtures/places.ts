import type { City, Market, Service, Trade } from "../types";

export const TRADES: Trade[] = [
  { slug: "hardscaping-paving", name: "Hardscaping and paving", planning: "A patio, driveway or walkway in pavers", blurb: "Paver patios, driveways and walls" },
  { slug: "concrete", name: "Concrete", planning: "A concrete driveway or patio", blurb: "Driveways, patios and slabs" },
  { slug: "fencing-decks", name: "Fencing and decks", planning: "A fence or a deck", blurb: "Cedar fences and backyard decks" },
  { slug: "roofing", name: "Roofing", planning: "A new roof", blurb: "Shingle, tile and flat roofs" },
  { slug: "painting", name: "Painting", planning: "Exterior or interior painting", blurb: "Exterior and interior repaints" },
  { slug: "kitchen-bath", name: "Kitchen and bath remodeling", planning: "A kitchen or bathroom remodel", blurb: "Kitchens and bathrooms" },
];

export const SERVICES: Service[] = [
  { slug: "paver-patios", tradeSlug: "hardscaping-paving", name: "Paver patios", singular: "paver patio" },
  { slug: "paver-driveways", tradeSlug: "hardscaping-paving", name: "Paver driveways", singular: "paver driveway" },
  { slug: "concrete-driveways", tradeSlug: "concrete", name: "Concrete driveways", singular: "concrete driveway" },
  { slug: "concrete-patios", tradeSlug: "concrete", name: "Concrete patios", singular: "concrete patio" },
  { slug: "fences", tradeSlug: "fencing-decks", name: "Fences", singular: "fence" },
  { slug: "decks", tradeSlug: "fencing-decks", name: "Decks", singular: "deck" },
  { slug: "roof-replacements", tradeSlug: "roofing", name: "Roof replacements", singular: "roof replacement" },
  { slug: "exterior-painting", tradeSlug: "painting", name: "Exterior painting", singular: "exterior repaint" },
  { slug: "interior-painting", tradeSlug: "painting", name: "Interior painting", singular: "interior repaint" },
  { slug: "kitchen-remodels", tradeSlug: "kitchen-bath", name: "Kitchen remodels", singular: "kitchen remodel" },
  { slug: "bathroom-remodels", tradeSlug: "kitchen-bath", name: "Bathroom remodels", singular: "bathroom remodel" },
];

export const MARKETS: Market[] = [
  { slug: "metro-vancouver", name: "Metro Vancouver", region: "BC", country: "CA" },
  { slug: "greater-phoenix", name: "Greater Phoenix", region: "AZ", country: "US" },
  { slug: "dallas-fort-worth", name: "Dallas-Fort Worth", region: "TX", country: "US" },
];

export const CITIES: City[] = [
  { slug: "north-vancouver", name: "North Vancouver", marketSlug: "metro-vancouver", x: 26, y: 18 },
  { slug: "burnaby", name: "Burnaby", marketSlug: "metro-vancouver", x: 36, y: 46 },
  { slug: "coquitlam", name: "Coquitlam", marketSlug: "metro-vancouver", x: 55, y: 32 },
  { slug: "surrey", name: "Surrey", marketSlug: "metro-vancouver", x: 52, y: 70 },
  { slug: "langley", name: "Langley", marketSlug: "metro-vancouver", x: 72, y: 80 },
  { slug: "maple-ridge", name: "Maple Ridge", marketSlug: "metro-vancouver", x: 82, y: 40 },
  { slug: "phoenix", name: "Phoenix", marketSlug: "greater-phoenix", x: 30, y: 48 },
  { slug: "scottsdale", name: "Scottsdale", marketSlug: "greater-phoenix", x: 60, y: 24 },
  { slug: "mesa", name: "Mesa", marketSlug: "greater-phoenix", x: 74, y: 52 },
  { slug: "gilbert", name: "Gilbert", marketSlug: "greater-phoenix", x: 72, y: 76 },
  { slug: "chandler", name: "Chandler", marketSlug: "greater-phoenix", x: 50, y: 82 },
  { slug: "fort-worth", name: "Fort Worth", marketSlug: "dallas-fort-worth", x: 16, y: 58 },
  { slug: "arlington", name: "Arlington", marketSlug: "dallas-fort-worth", x: 40, y: 68 },
  { slug: "dallas", name: "Dallas", marketSlug: "dallas-fort-worth", x: 68, y: 56 },
  { slug: "plano", name: "Plano", marketSlug: "dallas-fort-worth", x: 74, y: 28 },
  { slug: "frisco", name: "Frisco", marketSlug: "dallas-fort-worth", x: 62, y: 10 },
];
