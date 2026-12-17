import { normalizePostal, postalInMetro } from "./share";
import type { DraftErrors, ProjectDraft } from "./types";

const SUFFIX = "st|street|ave|avenue|rd|road|dr|drive|blvd|boulevard|ln|lane|way|ct|court|pl|place|cir|circle|trl|trail|pkwy|parkway|ter|terrace";
/** "4821 E Cactus Rd", "12 Main Street". A number, a street name, then a street word. */
const STREET = new RegExp(`\\b\\d{1,6}[a-z]?\\s+(?:[nsew]\\.?\\s+)?(?:[a-z0-9'.]+\\s+){1,3}(?:${SUFFIX})\\b\\.?`, "i");
/** In longer text only a capitalised street name counts, so "3 days on the road" passes. */
const STREET_IN_PROSE = new RegExp(`\\b\\d{2,6}[A-Za-z]?\\s+(?:[NSEW]\\.?\\s+)?(?:[A-Z][\\w'.]*\\s+){1,3}(?:${SUFFIX.split("|").map((w) => w[0].toUpperCase() + w.slice(1)).join("|")})\\b`);

export const hasStreetAddress = (text: string) => STREET.test(text);
export const hasStreetAddressInProse = (text: string) => STREET_IN_PROSE.test(text);

const ADDRESS = "Leave out the street address. A neighbourhood or part of town is enough.";

export function currentMonth(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/** What is needed to show a private preview. Everything else is optional and left out when empty. */
export function validateDraft(d: ProjectDraft, now = new Date()): DraftErrors {
  const e: DraftErrors = {};
  const t = (s: string) => s.trim();
  if (!d.photoId && !d.sample) e.photo = "Add one photo of the finished job.";
  if (t(d.businessName).length < 2) e.businessName = "Enter your business name.";
  else if (t(d.businessName).length > 80) e.businessName = "Keep the name under 80 characters.";
  if (!d.trade) e.trade = "Choose the trade.";
  if (!d.metro) e.metro = "Choose the region.";
  if (t(d.area).length < 2) e.area = "Enter the neighbourhood or part of town.";
  else if (t(d.area).length > 60) e.area = "Keep this under 60 characters.";
  else if (hasStreetAddress(d.area) || /\d{4,}/.test(d.area)) e.area = ADDRESS;
  if (t(d.projectType).length < 3) e.projectType = "Name the job in a few words.";
  else if (t(d.projectType).length > 80) e.projectType = "Keep this under 80 characters.";
  else if (hasStreetAddress(d.projectType)) e.projectType = ADDRESS;
  if (t(d.work).length < 10) e.work = "Say what you did in a sentence or two.";
  else if (t(d.work).length > 700) e.work = "Keep this under 700 characters.";
  for (const key of ["problem", "work", "kept", "materials"] as const) {
    if (!e[key] && t(d[key]).length > 700) e[key] = "Keep this under 700 characters.";
    if (!e[key] && hasStreetAddressInProse(d[key])) e[key] = ADDRESS;
  }
  if (t(d.durationDays)) {
    const n = Number(d.durationDays);
    if (!Number.isInteger(n) || n < 1 || n > 365) e.durationDays = "Enter a whole number of days, from 1 to 365.";
  }
  if (d.completed) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(d.completed)) e.completed = "Choose a month.";
    else if (d.completed > currentMonth(now)) e.completed = "Choose a month that has already happened.";
  }
  if (d.postal && t(d.postal)) {
    const postal = normalizePostal(d.postal);
    if (!postal) e.postal = "Enter a US ZIP code or a Canadian postal code.";
    else if (d.metro && !postalInMetro(postal, d.metro)) e.postal = "That code is outside the region you chose.";
  }
  return e;
}

export const isValidDraft = (d: ProjectDraft | null | undefined, now = new Date()): d is ProjectDraft => Boolean(d) && Object.keys(validateDraft(d as ProjectDraft, now)).length === 0;

/** Paid review is open for one trade in one region for now. Every other project still gets a free page. */
export function isPaidEligible(d: Pick<ProjectDraft, "trade" | "metro">): boolean {
  return d.trade === "roofing" && d.metro === "greater-phoenix";
}

/** Materials are only asked where they help a homeowner compare jobs. */
export function asksMaterials(trade: ProjectDraft["trade"]): boolean {
  return trade !== "" && trade !== "painting";
}
