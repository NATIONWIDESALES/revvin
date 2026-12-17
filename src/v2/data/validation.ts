import { TIMEFRAMES, type QuoteRequestInput, type Timeframe } from "./types";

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
