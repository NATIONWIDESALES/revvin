// Business mini-website rules. Pure (no backend import) so the page, the build
// prerender and tests share one definition.
import { isRestrictedCategory } from "./offerUtils";
import { PROFILE_LIMITS } from "../config/planFeatures";

/** Same rule as realTrade in src/lib/directory.ts, kept here so the build can import this file. */
const realTrade = (category: string | null | undefined): string | null => {
  const c = (category ?? "").trim();
  return c && c.toLowerCase() !== "other" ? c : null;
};

export const SITE_ORIGIN = "https://revvin.co";
export const sitePath = (slug: string) => `/site/${slug}`;
export const siteUrl = (slug: string) => `${SITE_ORIGIN}${sitePath(slug)}`;
export type SiteStyle = "classic" | "bold";
export type SiteHeader = "light" | "dark";
export const SITE_STYLES: { id: SiteStyle; label: string; hint: string }[] = [
  { id: "classic", label: "Classic", hint: "Calm and clean, your color as an accent." },
  { id: "bold", label: "Bold", hint: "Big headline on a full block of your color." },
];
export const SITE_HEADERS: { id: SiteHeader; label: string }[] = [{ id: "light", label: "Light header" }, { id: "dark", label: "Dark header" }];
export const DOMAIN_STATUS_LABEL = { requested: "Requested", in_progress: "In progress", live: "Live", declined: "Declined" } as const;
export type DomainStatus = keyof typeof DOMAIN_STATUS_LABEL;
export const DOMAIN_HONEST_LINE = "The Revvin team will email you setup steps. The domain itself is bought from a registrar such as GoDaddy or Namecheap and is not included. Nothing is charged in the app.";

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const DEFAULT_BRAND = "#14532d";
export function brandHex(c: string | null | undefined): string {
  const v = (c ?? "").trim();
  if (!HEX.test(v)) return DEFAULT_BRAND;
  return v.length === 4 ? `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`.toLowerCase() : v.toLowerCase();
}
const lum = (hex: string) => {
  const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2];
};
export const contrastRatio = (a: string, b: string) => { const [x, y] = [lum(brandHex(a)), lum(brandHex(b))].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
/** Text color on the brand color: whichever of white or near-black reads better. */
export const onBrand = (c: string | null | undefined) => (contrastRatio(brandHex(c), "#ffffff") >= contrastRatio(brandHex(c), "#111827") ? "#ffffff" : "#111827");
/** Brand color safe to use as text on white (darkened until 4.5:1). */
export function brandInk(c: string | null | undefined): string {
  let hex = brandHex(c);
  for (let i = 0; i < 20 && contrastRatio(hex, "#ffffff") < 4.5; i++) {
    hex = "#" + [1, 3, 5].map((j) => Math.max(0, Math.round(parseInt(hex.slice(j, j + 2), 16) * 0.85)).toString(16).padStart(2, "0")).join("");
  }
  return hex;
}

export interface SiteFacts {
  slug: string; name: string; category: string; description: string | null; city: string | null; state: string | null;
  service_area: string | null; phone: string | null; services: string[] | null; logo_url: string | null; cover_image_url: string | null;
  founded_year: number | null; license_number: string | null; website?: string | null; lat?: number | null; lng?: number | null;
  hours?: Record<string, string | undefined> | null; social_links?: object | null;
  reviews?: { count: number; avg: number | null };
}
const stateCode = (s: string | null) => (s ?? "").replace(/^(US|CA)-/i, "").trim();
export const sitePlace = (b: Pick<SiteFacts, "city" | "state">) => [b.city, stateCode(b.state)].filter(Boolean).join(", ");

export function siteTitle(b: SiteFacts): string {
  const trade = realTrade(b.category);
  const place = sitePlace(b);
  return `${b.name}${trade ? `, ${trade}` : ""}${place ? ` in ${place}` : ""}`.slice(0, 70);
}
export function siteDescription(b: SiteFacts): string {
  const desc = (b.description ?? "").trim().replace(/\s+/g, " ");
  if (desc.length >= 50) return desc.length > 155 ? `${desc.slice(0, 152).replace(/\s+\S*$/, "")}...` : desc;
  const trade = realTrade(b.category);
  const place = sitePlace(b);
  const lead = `${b.name}${trade ? ` offers ${trade.toLowerCase()}` : ""}${place ? ` in ${place}` : ""}.`;
  const svc = (b.services ?? []).filter(Boolean).slice(0, 3).join(", ");
  return [lead, svc ? `Services: ${svc}.` : "", b.phone ? "Call or request a quote." : "Request a quote."].filter(Boolean).join(" ").slice(0, 155);
}
export const siteImage = (b: Pick<SiteFacts, "cover_image_url" | "logo_url">) => {
  const ok = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : null);
  return ok(b.cover_image_url) ?? ok(b.logo_url) ?? undefined;
};

const DAY = { mon: "Mo", tue: "Tu", wed: "We", thu: "Th", fri: "Fr", sat: "Sa", sun: "Su" } as Record<string, string>;
/** LocalBusiness from real fields only: anything missing is left out, never guessed. */
export function siteJsonLd(b: SiteFacts): Record<string, unknown> {
  const url = siteUrl(b.slug);
  const out: Record<string, unknown> = { "@context": "https://schema.org", "@type": "LocalBusiness", "@id": `${url}#business`, name: b.name, url };
  const desc = (b.description ?? "").trim(); if (desc) out.description = desc.slice(0, 500);
  if (b.phone?.trim()) out.telephone = b.phone.trim();
  const img = siteImage(b); if (img) out.image = img;
  if (b.logo_url && /^https:\/\//.test(b.logo_url)) out.logo = b.logo_url;
  if (b.city?.trim()) out.address = { "@type": "PostalAddress", addressLocality: b.city.trim(), ...(stateCode(b.state) ? { addressRegion: stateCode(b.state) } : {}) };
  if (b.service_area?.trim()) out.areaServed = b.service_area.trim();
  if (b.lat != null && b.lng != null) out.geo = { "@type": "GeoCoordinates", latitude: b.lat, longitude: b.lng };
  if (b.founded_year) out.foundingDate = String(b.founded_year);
  const svc = (b.services ?? []).filter(Boolean);
  if (svc.length) out.makesOffer = svc.slice(0, 20).map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: s } }));
  const hrs = Object.entries(b.hours ?? {}).filter(([d, v]) => DAY[d] && v && String(v).trim()).map(([d, v]) => `${DAY[d]} ${String(v).trim()}`);
  if (hrs.length) out.openingHours = hrs;
  const same = Object.values(b.social_links ?? {}).filter((u): u is string => typeof u === "string" && /^https:\/\/\S+$/.test(u));
  if (same.length) out.sameAs = same;
  if (b.reviews && b.reviews.count > 0 && b.reviews.avg != null) out.aggregateRating = { "@type": "AggregateRating", ratingValue: Number(b.reviews.avg).toFixed(1), reviewCount: b.reviews.count };
  return out;
}

/** Sitemap rule: a description or services, plus a phone. */
export const siteSitemapEligible = (b: Pick<SiteFacts, "description" | "services" | "phone">) =>
  Boolean(b.phone?.trim()) && (Boolean(b.description?.trim()) || (b.services ?? []).some((s) => s && s.trim()));

/** Plan limits for the site: same as the marketplace profile. */
export const siteLimits = (isPro: boolean) => ({
  photos: isPro ? PROFILE_LIMITS.pro.photos : PROFILE_LIMITS.free.photos,
  reviews: isPro ? Infinity : PROFILE_LIMITS.free.reviewsShown,
  revvinFooter: !isPro,
  ownDomain: isPro,
});
/** Regulated trades never show a reward or a refer call to action. */
export const siteShowsRefer = (category: string, hasReward: boolean) => hasReward && !isRestrictedCategory(category);

export function cleanDomain(input: string): string | null {
  const d = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  return d.length <= 253 && /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(d) ? d : null;
}
