import type { City, JobInput, Photo, Service } from "./types";

const KEYWORDS: [RegExp, string][] = [
  [/paver.*drive|drive.*paver/i, "paver-driveways"], [/paver|patio stone|flagstone/i, "paver-patios"],
  [/concrete.*drive|drive.*concrete|driveway/i, "concrete-driveways"], [/concrete|slab|stamped/i, "concrete-patios"],
  [/fence|fencing/i, "fences"], [/deck/i, "decks"], [/roof|shingle|tile underlayment/i, "roof-replacements"],
  [/exterior|stucco|siding/i, "exterior-painting"], [/paint|interior/i, "interior-painting"],
  [/kitchen|cabinet/i, "kitchen-remodels"], [/bath|shower|vanity/i, "bathroom-remodels"],
];

export interface DropContext { services: Service[]; cities: City[]; fallbackService: string; fallbackCity: string }

/**
 * Turns a texted line such as "Paver patio in Maple Ridge, 420 sq ft, 4 days" into a drafted job.
 * Whatever it cannot find is left for the contractor to fill in before the job can be shown.
 */
export function draftFromText(text: string, photos: Photo[], ctx: DropContext): JobInput {
  const clean = text.trim().replace(/\s+/g, " ");
  const known = (slug: string) => ctx.services.some((s) => s.slug === slug);
  const service = KEYWORDS.find(([re, slug]) => re.test(clean) && known(slug))?.[1] ?? ctx.fallbackService;
  const city = [...ctx.cities].sort((a, b) => b.name.length - a.name.length).find((c) => clean.toLowerCase().includes(c.name.toLowerCase()))?.slug ?? ctx.fallbackCity;
  const days = clean.match(/(\d{1,3})\s*(?:-\s*)?days?\b/i)?.[1] ?? "";
  const size = clean.match(/(\d[\d,.]*\s*(?:sq\.?\s*ft|square feet|sqft|linear feet|lin\.?\s*ft|feet|ft))\b/i)?.[1] ?? "";
  const first = clean.split(/[.,;]/)[0].trim();
  const title = first ? first.charAt(0).toUpperCase() + first.slice(1, 80) : "";
  return { serviceSlug: service, citySlug: city, title, done: clean, size, days, stayed: "", photos };
}
