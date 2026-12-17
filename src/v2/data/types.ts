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

/** own marks a photo the contractor added from their device. Everything else is a labelled sample. */
export interface Photo { src: string; alt: string; own?: boolean; /** An 840 px wide copy, when there is one. */ small?: string }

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
  /** An uploaded logo, kept in the browser. Initials show when there is none. */
  logo?: string;
  sample: boolean;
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
  sample: boolean;
  /** Contractor jobs only: "draft" stays out of every public list. */
  visibility?: "page" | "draft";
  origin?: "form" | "jobdrop";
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
  /** Where the homeowner came from. Defaults to the company page. */
  source?: LeadSource;
}

export interface QuoteRequest extends Omit<QuoteRequestInput, "timeframe" | "consent"> {
  id: string;
  reference: string;
  timeframe: Timeframe;
  consentedAt: string;
  createdAt: string;
  status: "new";
  source: LeadSource;
  stage: LeadStage;
  /** The contractor can mark a request as not real (spam, wrong number). */
  valid: boolean;
  sample?: boolean;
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
  kind?: "request" | "instant-reply" | "payment" | "campaign" | "sms" | "account" | "billing" | "review" | "admin";
}

export const LEAD_STAGES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "estimate-booked", label: "Estimate booked" },
  { value: "estimate-sent", label: "Estimate sent" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
] as const;
export type LeadStage = (typeof LEAD_STAGES)[number]["value"];
export type LeadSource = "ad" | "project" | "profile";
export const SOURCE_LABEL: Record<LeadSource, string> = { ad: "REVVIN ad", project: "Project page", profile: "Company page" };

/** The job form, shared by the free preview tool and "Add a job". Values are kept as typed. */
export interface JobInput {
  serviceSlug: string;
  citySlug: string;
  title: string;
  done: string;
  size: string;
  days: string;
  stayed: string;
  photos: Photo[];
}
/** A job started in the preview tool before there is an account. */
export interface JobDraft { businessName: string; job: JobInput; intent: "boost" | "page" | null }

export interface ProfileInput {
  name: string;
  tradeSlugs: string[];
  citySlug: string;
  otherCitySlugs: string[];
  phone: string;
  email: string;
  initials: string;
  logo: string;
  about: string;
}

export type PlanId = "free" | "pro" | "growth";
export type ProductId = "boost" | "boost-plus";
export type Currency = "USD" | "CAD";
export interface InstantReply { enabled: boolean; text: string }
/** The simulated signed-in business. There is no real sign-in in this step. */
export interface ProAccount {
  contractor: Contractor;
  email: string;
  plan: PlanId;
  currency: Currency;
  instantReply: InstantReply;
  /** A sample number. Nothing can be texted to it. */
  jobDropNumber: string;
  /** Shown to a homeowner after they leave a REVVIN review. Empty when not set. */
  googleReviewUrl: string;
  /** Asked for, not connected: nothing is checked or pointed in this preview. */
  customDomain: string;
  createdAt: string;
}

export type OrderStatus = "draft" | "paid" | "in_review" | "live" | "paused" | "completed" | "refunded";
export interface OrderEvent { status: OrderStatus; at: string; note?: string }
export interface OrderMetrics { reached: number; clicks: number; requests: number; validRequests: number }
export interface Order {
  id: string;
  reference: string;
  contractorId: string;
  projectId: string;
  productId: ProductId;
  currency: Currency;
  /** Money is whole cents. totalCents always equals adsCents plus feeCents. */
  totalCents: number;
  adsCents: number;
  feeCents: number;
  days: number;
  areaLabel: string;
  /** Planned dates, YYYY-MM-DD. */
  startDate: string;
  endDate: string;
  status: OrderStatus;
  events: OrderEvent[];
  /** One order per confirmation: the same id never creates a second order. */
  confirmationId: string;
  confirmedAt: string;
  createdAt: string;
  adSpentCents: number;
  refundCents: number;
  metrics: OrderMetrics | null;
  /** Entered by the owner. null means not logged yet. */
  outcomes: { estimates: number | null; won: number | null };
  sample: boolean;
  /** True when reach and clicks were made up by the preview controls. */
  simulated: boolean;
  /** The ad exactly as it was approved at payment. Later edits to the job do not change it. */
  creative?: Creative;
  /** Covered by one of the two monthly Growth credits, so nothing was due at checkout. */
  credit?: boolean;
  /** Everything that happened to the order, including admin actions and spend syncs. */
  activity?: OrderActivity[];
}
export interface Creative { primary: string; headline: string; meta: string[]; photos: Photo[]; businessName: string; initials: string; capturedAt: string }
export interface OrderActivity { at: string; by: "contractor" | "admin" | "system"; text: string }

export interface Review {
  id: string;
  /** The private link sent to the homeowner. */
  token: string;
  requestId: string;
  contractorId: string;
  projectId?: string;
  homeownerName: string;
  status: "requested" | "submitted";
  rating?: number;
  comment?: string;
  requestedAt: string;
  submittedAt?: string;
  /** True when the request it came from was a sample request. */
  sample: boolean;
}
export interface ReviewPage { review: Review; contractor: Contractor; project: Project | null; googleReviewUrl: string }

export interface Analytics {
  profileViews: number;
  projectViews: { projectId: string; title: string; views: number }[];
  requestsBySource: Record<LeadSource, number>;
  totalRequests: number;
}

export type AdminAction = "approve" | "pause" | "resume" | "stop" | "refund";
export interface AdminState { adsStopped: boolean; stoppedAt?: string }
/** What the admin sees of a request: never the homeowner's name or contact details. */
export interface AdminRequestRow { id: string; reference: string; contractorName: string; projectTitle: string; source: LeadSource; stage: LeadStage; valid: boolean; createdAt: string; sample: boolean }
export interface AdminContractorRow { contractor: Contractor; projects: number; boosts: number; requests: number }
export interface SocialItem { project: Project; contractor: Contractor; reference: string; status: "ready" | "scheduled"; caption: string }
export interface CheckoutInput {
  projectId: string;
  productId: string;
  confirmationId: string;
  ownsPhotos: boolean;
  homeownerAgreed: boolean;
}
