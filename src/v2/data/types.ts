/**
 * REVVIN 2.0 data shapes. Field names mirror the columns a hosted database
 * would hold, so the local repository can be swapped without touching pages.
 */
export type TradeSlug = "hardscaping-paving" | "concrete" | "fencing-decks" | "roofing" | "painting" | "kitchen-bath";
export type MarketSlug = "metro-vancouver" | "greater-phoenix" | "dallas-fort-worth";

export interface Trade { slug: TradeSlug; name: string; planning: string; blurb: string }
/** A narrower kind of job inside a trade. City pages are built per service. */
export interface Service { slug: string; tradeSlug: TradeSlug; name: string; singular: string }
export interface Market { slug: MarketSlug; name: string; region: "BC" | "AZ" | "TX"; country: "CA" | "US" }
/** x and y place the pin on the schematic area map, in percent. */
export interface City { slug: string; name: string; marketSlug: MarketSlug; x: number; y: number }

export interface Photo { src: string; alt: string }

export interface Contractor {
  id: string;
  slug: string;
  name: string;
  initials: string;
  tradeSlugs: TradeSlug[];
  marketSlug: MarketSlug;
  citySlugs: string[];
  phone: string;
  about: string;
  /** Only verified sample companies show "Verified on REVVIN". */
  verified: boolean;
  sample: true;
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  tradeSlug: TradeSlug;
  serviceSlug: string;
  citySlug: string;
  /** Neighbourhood only. A street address is never stored. */
  neighbourhood: string;
  /** Completion month, YYYY-MM. */
  completed: string;
  durationDays: number;
  size?: string;
  wrong: string;
  done: string;
  stayed: string;
  materials: string[];
  hero: Photo;
  before?: Photo;
  details: Photo[];
  contractorId: string;
  sponsored: boolean;
  sample: true;
}

export type ProjectSort = "recent" | "oldest";
export interface ProjectFilter {
  trade?: string;
  service?: string;
  market?: string;
  city?: string;
  /** Completed within this many months of "now". */
  withinMonths?: number;
  contractorId?: string;
  sort?: ProjectSort;
  limit?: number;
}

export interface CityTradePage {
  city: City;
  market: Market;
  /** Either a service ("paver-patios") or a whole trade ("roofing"). */
  slug: string;
  label: string;
  singular: string;
  tradeSlug: TradeSlug;
  projects: Project[];
  contractors: Contractor[];
}

export const TIMEFRAMES = [
  { value: "asap", label: "As soon as possible" },
  { value: "1-month", label: "Within a month" },
  { value: "1-3-months", label: "In 1 to 3 months" },
  { value: "3-plus-months", label: "More than 3 months out" },
  { value: "planning", label: "Just planning for now" },
] as const;
export type Timeframe = (typeof TIMEFRAMES)[number]["value"];

export interface QuoteRequestInput {
  contractorId: string;
  projectId?: string;
  name: string;
  email: string;
  phone: string;
  postalCode: string;
  need: string;
  timeframe: string;
  /** Photos stay on the visitor's device in this step. Only the count is kept. */
  photoCount: number;
  consent: boolean;
}

export interface QuoteRequest extends Omit<QuoteRequestInput, "timeframe" | "consent"> {
  id: string;
  reference: string;
  timeframe: Timeframe;
  consentedAt: string;
  createdAt: string;
  status: "new";
}

/** A contractor notice that would be sent. Nothing leaves the browser in this step. */
export interface SimulatedNotification {
  id: string;
  at: string;
  reference: string;
  contractorId: string;
  to: string;
  subject: string;
  body: string;
  delivered: false;
}
