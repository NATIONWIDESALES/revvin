import { TIMEFRAMES, type JobInput, type ProfileInput, type QuoteRequestInput, type Timeframe } from "./types";

export type QuoteField = "name" | "contact" | "email" | "phone" | "postalCode" | "need" | "timeframe" | "photos" | "consent";
export type QuoteErrors = Partial<Record<QuoteField, string>>;

export const MAX_PHOTOS = 4;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CA_POSTAL = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/i;
const US_ZIP = /^\d{5}(-\d{4})?$/;

export const phoneDigits = (value: string) => value.replace(/\D/g, "");

/** "v2x 1a4" becomes "V2X 1A4"; a ZIP code is returned trimmed. Returns "" when it is neither. */
export function normalizePostalCode(value: string): string {
  const v = value.trim().toUpperCase().replace(/\s+/g, " ");
  if (US_ZIP.test(v)) return v;
  if (CA_POSTAL.test(v)) { const c = v.replace(" ", ""); return `${c.slice(0, 3)} ${c.slice(3)}`; }
  return "";
}

export const isTimeframe = (value: string): value is Timeframe => TIMEFRAMES.some((t) => t.value === value);

export interface PhotoMeta { type: string; size: number }

export function validatePhotos(photos: PhotoMeta[]): string | undefined {
  if (photos.length > MAX_PHOTOS) return `Add up to ${MAX_PHOTOS} photos.`;
  if (photos.some((p) => !p.type.startsWith("image/"))) return "Photos must be image files.";
  if (photos.some((p) => p.size > MAX_PHOTO_BYTES)) return "Each photo must be under 10 MB.";
  return undefined;
}

/** One rule set for the form and the repository, so a saved request is always valid. */
export function validateQuoteRequest(input: Omit<QuoteRequestInput, "contractorId" | "projectId">): QuoteErrors {
  const errors: QuoteErrors = {};
  const name = input.name.trim();
  if (name.length < 2) errors.name = "Enter your name.";
  else if (name.length > 80) errors.name = "Use 80 characters or fewer.";

  const email = input.email.trim();
  const phone = input.phone.trim();
  if (!email && !phone) errors.contact = "Enter an email address or a phone number.";
  if (email && (!EMAIL.test(email) || email.length > 254)) errors.email = "Check the email address.";
  if (phone) {
    const digits = phoneDigits(phone);
    if (digits.length < 10 || digits.length > 15 || /[a-z]/i.test(phone)) errors.phone = "Enter a phone number with area code.";
  }

  if (!input.postalCode.trim()) errors.postalCode = "Enter your postal or ZIP code.";
  else if (!normalizePostalCode(input.postalCode)) errors.postalCode = "Use a format like V2X 1A4 or 85018.";

  const need = input.need.trim();
  if (need.length < 10) errors.need = "Describe the job in a sentence or two.";
  else if (need.length > 1000) errors.need = "Use 1,000 characters or fewer.";

  if (!isTimeframe(input.timeframe)) errors.timeframe = "Choose a timeframe.";
  if (!Number.isInteger(input.photoCount) || input.photoCount < 0 || input.photoCount > MAX_PHOTOS) errors.photos = `Add up to ${MAX_PHOTOS} photos.`;
  if (input.consent !== true) errors.consent = "Tick the box so the company may contact you.";
  return errors;
}

/** A house number followed by a street word. Jobs show the city only. */
export const STREET_ADDRESS = /\b\d{2,5}\s+[\w.'-]+(\s[\w.'-]+)?\s(street|st|avenue|ave|road|rd|drive|dr|boulevard|blvd|lane|ln|way|crescent|cres|court|ct|place|pl)\b/i;
const NO_ADDRESS = "Leave out the street address. The city is enough.";

export const MAX_JOB_PHOTOS = 4;
export type JobField = "serviceSlug" | "citySlug" | "title" | "done" | "size" | "days" | "stayed" | "photos";
export type JobErrors = Partial<Record<JobField, string>>;
export interface Known { services: string[]; cities: string[]; trades?: string[] }

/** One rule set for the preview tool, "Add a job" and the repository. */
export function validateJob(job: JobInput, known: Known): JobErrors {
  const errors: JobErrors = {};
  if (!known.services.includes(job.serviceSlug)) errors.serviceSlug = "Choose the kind of job.";
  if (!known.cities.includes(job.citySlug)) errors.citySlug = "Choose the city.";
  const title = job.title.trim();
  if (title.length < 4) errors.title = "Give the job a short title.";
  else if (title.length > 80) errors.title = "Use 80 characters or fewer.";
  else if (STREET_ADDRESS.test(title)) errors.title = NO_ADDRESS;
  const done = job.done.trim();
  if (done.length < 10) errors.done = "Say what was done in a sentence or two.";
  else if (done.length > 600) errors.done = "Use 600 characters or fewer.";
  else if (STREET_ADDRESS.test(done)) errors.done = NO_ADDRESS;
  if (job.size.trim().length > 40) errors.size = "Use 40 characters or fewer.";
  const days = job.days.trim();
  if (!/^\d{1,3}$/.test(days) || Number(days) < 1 || Number(days) > 365) errors.days = "Enter the days on site, from 1 to 365.";
  const stayed = job.stayed.trim();
  if (stayed.length > 300) errors.stayed = "Use 300 characters or fewer.";
  else if (STREET_ADDRESS.test(stayed)) errors.stayed = NO_ADDRESS;
  if (job.photos.length < 1) errors.photos = "Add at least one photo of the finished job.";
  else if (job.photos.length > MAX_JOB_PHOTOS) errors.photos = `Use up to ${MAX_JOB_PHOTOS} photos.`;
  return errors;
}

export type ProfileField = "name" | "tradeSlugs" | "citySlug" | "phone" | "email" | "initials" | "about";
export type ProfileErrors = Partial<Record<ProfileField, string>>;

export function validateProfile(input: ProfileInput, known: Known): ProfileErrors {
  const errors: ProfileErrors = {};
  const name = input.name.trim();
  if (name.length < 2) errors.name = "Enter your business name.";
  else if (name.length > 60) errors.name = "Use 60 characters or fewer.";
  if (input.tradeSlugs.length === 0 || input.tradeSlugs.some((t) => !(known.trades ?? []).includes(t))) errors.tradeSlugs = "Choose at least one trade.";
  if (!known.cities.includes(input.citySlug)) errors.citySlug = "Choose your main city.";
  const digits = phoneDigits(input.phone);
  if (digits.length < 10 || digits.length > 15 || /[a-z]/i.test(input.phone)) errors.phone = "Enter a phone number with area code.";
  const email = input.email.trim();
  if (!EMAIL.test(email) || email.length > 254) errors.email = "Enter an email address.";
  if (!/^[A-Za-z0-9]{1,3}$/.test(input.initials.trim())) errors.initials = "Use 1 to 3 letters.";
  if (input.about.trim().length > 400) errors.about = "Use 400 characters or fewer.";
  return errors;
}

export const INSTANT_REPLY_MAX = 320;
export function validateInstantReply(text: string): string | undefined {
  const t = text.trim();
  if (t.length < 10) return "Write at least a short sentence.";
  if (t.length > INSTANT_REPLY_MAX) return `Use ${INSTANT_REPLY_MAX} characters or fewer.`;
  return undefined;
}

/** "Alouette Stoneworks" becomes "AS". */
export function initialsFor(name: string): string {
  const words = name.trim().split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w) && !/^(and|of|the|co\.?|inc\.?|ltd\.?|llc)$/i.test(w));
  return words.slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}

export type ReviewErrors = Partial<Record<"rating" | "comment", string>>;
export function validateReview(input: { rating: number; comment: string }): ReviewErrors {
  const errors: ReviewErrors = {};
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) errors.rating = "Choose a rating from 1 to 5.";
  const comment = input.comment.trim();
  if (comment.length < 10) errors.comment = "Write a sentence about the job.";
  else if (comment.length > 600) errors.comment = "Use 600 characters or fewer.";
  else if (STREET_ADDRESS.test(comment)) errors.comment = "Leave out the street address.";
  return errors;
}

/** A full secure web link, or empty to clear it. */
export function validateLink(value: string): string | undefined {
  const v = value.trim();
  if (!v) return undefined;
  if (v.length > 300 || !/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(v)) return "Paste the full link, starting with https.";
  return undefined;
}

/** "www.yourcompany.com", or empty to clear it. No protocol and no path. */
export function validateDomain(value: string): string | undefined {
  const v = value.trim().toLowerCase();
  if (!v) return undefined;
  if (v.length > 120 || !/^(?!-)[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})+$/.test(v) || /(^|\.)revvin\.co$/.test(v)) return "Enter a domain you own, like www.yourcompany.com.";
  return undefined;
}
