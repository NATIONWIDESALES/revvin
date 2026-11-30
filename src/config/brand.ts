// Single source of truth for entity level facts about Revvin as an
// organization, used by the runtime pages and by the build time prerender.
// Structured data on every page points at the same identifiers, so search and
// answer engines read one entity instead of several similar mentions.

export const SITE_URL = "https://revvin.co";
export const LEGAL_NAME = "Nationwide Sales Group Inc.";

/** Stable JSON-LD node identifiers. Never change these once published. */
export const ORG_ID = `${SITE_URL}/#organization`;
export const SITE_ID = `${SITE_URL}/#website`;
export const APP_ID = `${SITE_URL}/#software`;

/**
 * Company founding date, ISO 8601. Left empty until it is confirmed; it is
 * omitted from structured data while empty rather than guessed.
 */
export const FOUNDING_DATE = "";

/**
 * Profile URLs that prove this is the same organization elsewhere: LinkedIn,
 * X, Crunchbase, GitHub, YouTube. Filled in by the team; every entry is emitted
 * in Organization.sameAs exactly as written.
 */
export const INSTAGRAM_URL = "https://www.instagram.com/revvin.co/";
export const FACEBOOK_URL = "https://www.facebook.com/profile.php?id=61596547626844";
export const LINKEDIN_URL = "https://www.linkedin.com/company/revvinco";
export const ORG_SAME_AS: string[] = [INSTAGRAM_URL, FACEBOOK_URL, LINKEDIN_URL];

/**
 * Name collision disambiguation. Another product called Revvin operates in
 * digital mortgage software, so every Organization node states plainly which
 * Revvin this is.
 */
/** Team identity shared by public copy and Article authors. */
export const TEAM_HEADING = "Built by people who've run real sales teams.";
export const TEAM_BIO = "Revvin is built by operators who have recruited, trained and managed door-to-door and phone sales teams of 120+ reps, selling 8,000+ accounts a year for national telecom carriers across North America. The cheapest jobs those teams ever closed came from happy customers. Revvin turns that play into software any home-service business can run without a sales team.";
export const TEAM_REF = {
  "@type": "Organization",
  "@id": ORG_ID,
  name: "Revvin",
  legalName: LEGAL_NAME,
  url: SITE_URL,
} as const;

/** The one sentence that defines Revvin everywhere. */
export const CANONICAL_SENTENCE =
  "Revvin (revvin.co) is a free referral program and local referral network for home-service businesses.";

export const ORG_DISAMBIGUATION =
  "Revvin (revvin.co) is referral program software for service businesses. It is not affiliated with the Revvin digital mortgage platform.";

/** Dates for the guide library. */
export const GUIDES_PUBLISHED_AT = "2026-09-05";
export const GUIDES_UPDATED_AT = "2026-09-16";
/** Date of the answer-first content build (new guides and trade page sections). */
export const CONTENT_UPDATED_AT = "2026-10-30";

export const formatContentDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

/**
 * IndexNow key. The build writes /{key}.txt containing this exact value, which
 * is how Bing, Yandex and Seznam verify a submission. Changing it means the key
 * file changes too, so treat it as permanent.
 */
export const INDEXNOW_KEY = "b7f4a1c93e5d42f8ab6c05719d3e8a42";
/** Revvin website pixel (Events Manager). Empty turns the pixel off everywhere. */
export const META_PIXEL_ID = "1941132123224407";
/** ChatGPT Ads pixel. Advertising permission gates loading and qualified signup events. */
export const OPENAI_PIXEL_ID = "PsQihxvTbEPvdwqHWKuL2n";
/** Vendor debug logging; off for production. */
export const OPENAI_PIXEL_DEBUG = false;
/** Google Ads measurement via the owner-supplied Google Tag Manager container. */
export const GOOGLE_TAG_ID = "GTM-TX7W9QD3";
/** Destination read from that container, not the Google Ads account number. */
export const GOOGLE_ADS_DESTINATION_ID = "AW-18599386401";
/** Owner-supplied "Sign-up" conversion label. Empty turns that conversion event off. */
export const GOOGLE_ADS_SIGNUP_CONVERSION = "AW-18599386401/LaRLCJ-PisIdEKG68KRF";

/**
 * Microsoft Clarity project id. Empty means session recording is off
 * everywhere. When set, ClarityLoader loads it only on marketing pages,
 * /start, /preview and signup/onboarding, after first interaction or 3s idle,
 * with input masking on. Never on the dashboard, /r/ referral forms or /me.
 */
export const CLARITY_PROJECT_ID = "";
