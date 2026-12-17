import { MATERIALS, SCOPES, type MaterialKey, type Project, type ScopeKey } from "./data";
import { PRICE, MEDIA, SERVICE } from "../config";

export interface Filters { q: string; city: string; material: string; scope: string }

export function filterProjects(projects: Project[], f: Partial<Filters>, companyName: (slug: string) => string = () => ""): Project[] {
  const q = (f.q || "").trim().toLowerCase();
  return projects.filter((p) => {
    if (f.city && p.city.toLowerCase() !== f.city.toLowerCase()) return false;
    if (f.material && p.materialKey !== f.material) return false;
    if (f.scope && p.scopeKey !== f.scope) return false;
    if (!q) return true;
    const hay = [p.title, p.city, p.area, p.material, p.materialKey, p.scope, p.scopeKey, p.summary, companyName(p.companySlug)].join(" ").toLowerCase();
    return q.split(/\s+/).every((word) => hay.includes(word));
  });
}

export interface Draft {
  source: "example" | "own";
  company: string;
  work: string;
  city: string;
  scope: string;
  photoUrl: string;
  photoLabel: string;
}

export const EMPTY_DRAFT: Draft = { source: "own", company: "", work: "", city: "", scope: "", photoUrl: "", photoLabel: "" };

/** A street number followed by a street word reads as an exact address. */
export function looksLikeStreetAddress(value: string): boolean {
  return /\b\d{1,6}\s+(?:[nsew]\.?\s+)?[a-z0-9.'-]+(?:\s+[a-z0-9.'-]+)?\s+(?:st|street|ave|avenue|rd|road|dr|drive|ln|lane|blvd|boulevard|way|ct|court|pl|place|cir|circle|trl|trail|pkwy|parkway)\b/i.test(value);
}

export type DraftErrors = Partial<Record<"company" | "work" | "city" | "scope" | "photo", string>>;

export function validateDraft(d: Draft): DraftErrors {
  const e: DraftErrors = {};
  if (d.company.trim().length < 2) e.company = "Enter the company name that will be shown as the payer.";
  if (d.work.trim().length < 4) e.work = "Describe the work in a few words, such as Tile roof underlayment replaced.";
  if (!d.city.trim()) e.city = "Enter a city or broad area, such as Mesa.";
  else if (looksLikeStreetAddress(d.city)) e.city = "Use a city or broad area only. Do not enter the homeowner's street address.";
  if (d.scope.trim().length < 12) e.scope = "Add one or two sentences on what was done.";
  else if (looksLikeStreetAddress(d.scope)) e.scope = "Remove the street address. Describe the area broadly instead.";
  if (!d.photoUrl) e.photo = "Add a photo of the finished job.";
  return e;
}

/** Every field a homeowner or the business would have approved. */
export function draftHash(d: Draft): string {
  return JSON.stringify([d.company.trim(), d.work.trim(), d.city.trim(), d.scope.trim(), d.photoUrl]);
}

export interface Approvals { business: boolean; homeowner: boolean; hash: string }
export const NO_APPROVALS: Approvals = { business: false, homeowner: false, hash: "" };

/** Approvals count only for the exact ad they were given for. */
export function approvalsValid(a: Approvals, d: Draft | null): boolean {
  return !!d && a.business && a.homeowner && a.hash === draftHash(d);
}

export interface Order { id: string; hash: string; placedAt: string; draft: Draft }

/** Placing the same ad twice returns the first order instead of a second one. */
export function placeOrder(orders: Order[], draft: Draft, now: Date): { orders: Order[]; order: Order; duplicate: boolean } {
  const hash = draftHash(draft);
  const existing = orders.find((o) => o.hash === hash);
  if (existing) return { orders, order: existing, duplicate: true };
  const order: Order = { id: `DEMO-${1001 + orders.length}`, hash, placedAt: now.toISOString(), draft: { ...draft } };
  return { orders: [...orders, order], order, duplicate: false };
}

export interface EstimateValues { scope: string; area: string; timing: string; name: string; email: string; permission: boolean }
export type EstimateErrors = Partial<Record<keyof EstimateValues, string>>;

export function validateEstimate(v: EstimateValues): EstimateErrors {
  const e: EstimateErrors = {};
  if (v.scope.trim().length < 5) e.scope = "Say briefly what you need done.";
  if (!v.area.trim()) e.area = "Enter your city or area.";
  else if (looksLikeStreetAddress(v.area)) e.area = "A city or neighborhood is enough. No street address needed.";
  if (!v.timing) e.timing = "Choose a rough timing.";
  if (!v.name.trim()) e.name = "Enter a name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = "Enter an email address like name@example.com.";
  if (!v.permission) e.permission = "Permission is needed before a request can be sent.";
  return e;
}

export interface ReportScenario {
  key: "sample" | "zero" | "partial";
  label: string;
  paid: number;
  mediaBudget: number;
  mediaSpent: number;
  service: number;
  impressions: number;
  clicks: number;
  phoneReveals: number;
  forms: number;
  duplicates: number;
  outsideArea: number;
  estimates: number;
  activeDays: number;
  note: string;
}

export const SCENARIOS: ReportScenario[] = [
  {
    key: "sample", label: "Full delivery", paid: PRICE, mediaBudget: MEDIA, mediaSpent: MEDIA, service: SERVICE,
    impressions: 18400, clicks: 212, phoneReveals: 9, forms: 5, duplicates: 1, outsideArea: 1, estimates: 2, activeDays: 7,
    note: "The full media budget was delivered over seven active days.",
  },
  {
    key: "zero", label: "No requests", paid: PRICE, mediaBudget: MEDIA, mediaSpent: MEDIA, service: SERVICE,
    impressions: 17900, clicks: 143, phoneReveals: 0, forms: 0, duplicates: 0, outsideArea: 0, estimates: 0, activeDays: 7,
    note: "The ad ran in full and nobody asked for an estimate. That can happen. Project Boost buys local attention, not guaranteed jobs, and no refund applies when the media was delivered.",
  },
  {
    key: "partial", label: "Partial delivery", paid: PRICE, mediaBudget: MEDIA, mediaSpent: 161, service: SERVICE,
    impressions: 11800, clicks: 131, phoneReveals: 4, forms: 3, duplicates: 1, outsideArea: 0, estimates: 1, activeDays: 7,
    note: "The ad could not spend its full media budget in seven days. The unused media is refunded to the original payment method.",
  },
];

export function reportTotals(s: ReportScenario) {
  const refund = Math.max(0, s.mediaBudget - s.mediaSpent);
  const netPaid = s.paid - refund;
  const valid = Math.max(0, s.forms - s.duplicates - s.outsideArea);
  const costPerValid = valid > 0 ? Math.round(netPaid / valid) : null;
  return { refund, netPaid, valid, costPerValid };
}

export const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

/** Slug of the free business page a visitor builds in this tab. */
export const MY_SLUG = "your-preview";

/** A finished job a business adds to its own free page. No ad, no order. */
export interface PageJobInput {
  title: string;
  city: string;
  materialKey: MaterialKey | "";
  scopeKey: ScopeKey | "";
  description: string;
  photoUrl: string;
  photoLabel: string;
  samplePhoto: boolean;
}
export interface PageJob extends PageJobInput { id: string; addedAt: string }
export interface PageJobPermissions { rights: boolean; homeowner: boolean }
export type PageJobErrors = Partial<Record<"photo" | "title" | "materialKey" | "scopeKey" | "city" | "description" | "rights" | "homeowner", string>>;

export const EMPTY_PAGE_JOB: PageJobInput = { title: "", city: "", materialKey: "", scopeKey: "", description: "", photoUrl: "", photoLabel: "", samplePhoto: false };

export function validatePageJob(v: PageJobInput, p: PageJobPermissions): PageJobErrors {
  const e: PageJobErrors = {};
  if (!v.photoUrl) e.photo = "Add a photo of the finished job, or pick a sample photo.";
  if (v.title.trim().length < 4) e.title = "Give the job a short title, such as Tile roof, new underlayment.";
  else if (looksLikeStreetAddress(v.title)) e.title = "Remove the street address from the title.";
  if (!v.materialKey) e.materialKey = "Choose the roof type.";
  if (!v.scopeKey) e.scopeKey = "Choose the type of work.";
  if (!v.city.trim()) e.city = "Choose the city where the work was done.";
  else if (looksLikeStreetAddress(v.city)) e.city = "Use a city only. Do not enter the homeowner's street address.";
  if (v.description.trim().length < 12) e.description = "Add one or two sentences on what was done.";
  else if (looksLikeStreetAddress(v.description)) e.description = "Remove the street address. Describe the area broadly instead.";
  if (!p.rights) e.rights = "Confirm you can show this job and use this photo.";
  if (!p.homeowner) e.homeowner = "Confirm the homeowner agreed to this job being shown.";
  return e;
}

/** Two entries with the same words describe the same job, whatever the photo. */
export function pageJobKey(j: PageJobInput): string {
  return JSON.stringify([j.title.trim().toLowerCase(), j.city.trim().toLowerCase(), j.materialKey, j.scopeKey, j.description.trim().toLowerCase()]);
}

/** Adding the same job twice returns the first one instead of a second card. */
export function addPageJob(jobs: PageJob[], input: PageJobInput, now: Date): { jobs: PageJob[]; job: PageJob; duplicate: boolean } {
  const key = pageJobKey(input);
  const existing = jobs.find((j) => pageJobKey(j) === key);
  if (existing) return { jobs, job: existing, duplicate: true };
  const job: PageJob = {
    ...input, title: input.title.trim(), city: input.city.trim(), description: input.description.trim(),
    id: `${now.getTime().toString(36)}${jobs.length}`, addedAt: now.toISOString(),
  };
  return { jobs: [job, ...jobs], job, duplicate: false };
}

export const pageJobSlug = (job: PageJob) => `my-${job.id}`;

/** The same shape as a sample project, so cards, search and the detail page can show it. */
export function pageJobToProject(job: PageJob, ownerName: string): Project {
  const material = MATERIALS.find((m) => m.key === job.materialKey);
  const scope = SCOPES.find((s) => s.key === job.scopeKey);
  return {
    slug: pageJobSlug(job), title: job.title, companySlug: MY_SLUG, ownerName, city: job.city, area: job.city,
    materialKey: (material?.key ?? "tile"), material: material?.label ?? "", scopeKey: (scope?.key ?? "repair"), scope: scope?.label ?? "",
    duration: "", completed: "", completedISO: job.addedAt, image: job.photoUrl,
    alt: job.samplePhoto ? `Sample photo used for ${job.title}` : `Photo for ${job.title}`,
    summary: job.description, stayed: "", changed: "", why: "", samplePhoto: job.samplePhoto,
  };
}

/** Promoting a page job starts an ad from that job's own photo, text, company and city. */
export function draftFromPageJob(job: PageJob, company: string): Draft {
  return { source: "own", company, work: job.title, city: job.city, scope: job.description, photoUrl: job.photoUrl, photoLabel: job.samplePhoto ? "Sample photo" : job.photoLabel };
}
