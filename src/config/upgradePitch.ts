import { PRO_FEATURES, TRIAL_DAYS } from "@/config/planFeatures";

/**
 * All copy for the post-publish launch screen, the dashboard upload banner and
 * the Go Pro today card. Edit wording here only.
 *
 * Three perks are not confirmed by the owner yet. Their lines are written so
 * they can be reviewed and tested, but they stay hidden while the flag is false.
 */
export const UNCONFIRMED_FEATURED_IN_AREA = false;
export const UNCONFIRMED_CUSTOM_WEBSITE = false;
export const UNCONFIRMED_VERIFIED_WITH_PRO = false;

export const FLAGGED_PERK_LINES = {
  featuredInArea: "Be the featured business for your trade in your area",
  customWebsite: "No website? We'll build you a custom one",
  verifiedWithPro: "Verified badge with Pro",
} as const;

export const POST_PUBLISH_COPY = {
  title: "Your page is live",
  stepOneTitle: "Step 1: Add your customers. This is the part that gets you jobs.",
  stepOneBody:
    "Your page only brings work when your past customers have their own link. Upload a spreadsheet, paste a list, or send us the file and we load it. Takes 2 minutes.",
  uploadButton: "Upload my customer list",
  sendUsLink: "Send us your list instead",
  stepTwoLabel: "Step 2: Go Pro",
  skipLink: "Skip for now, go to my dashboard",
} as const;

export const UPLOAD_BANNER_COPY = {
  text: "Your page is live, but nobody has their link yet. Upload your customer list.",
  button: "Upload my list",
  dismiss: "Hide for now",
} as const;

export const GO_PRO_COPY = {
  eyebrow: "You found us. Now let it work.",
  headline: "Turn your customers into your best salespeople.",
  trust:
    "You don't know yet if Revvin works for you. Go Pro today and we'll keep asking your whole list for you, from your business name, until it does. Cancel anytime.",
  button: (price: string) => `Skip the trial. Start Pro today, ${price}`,
  secure: "Secure checkout by Stripe. Cancel anytime.",
  stayFree: `Or stay on Free. Your free ${TRIAL_DAYS}-day Pro trial still starts when you send your first campaign.`,
} as const;

export const PROFILE_PRO_COPY = {
  title: "Get listed first with a Pro badge",
  button: "Go Pro",
} as const;

/** Pro perks shown in the pitch, looked up by PRO_FEATURES label, with optional display text. */
const PITCH_PERKS: ReadonlyArray<{ label: string; display?: string }> = [
  { label: "Unlimited customers" },
  { label: "Unlimited launch campaigns" },
  { label: "Automatic ask after each job" },
  { label: "Full marketplace profile", display: "Listed first on the Revvin marketplace with a Pro badge" },
  { label: "First look at marketplace quote requests" },
  { label: "Website on your own domain" },
];

export function featureByLabel(label: string) {
  const f = PRO_FEATURES.find((p) => p.label === label || p.label.startsWith(`${label}:`));
  if (!f) throw new Error(`Unknown Pro feature: ${label}`);
  return f;
}

export interface PitchFlags { featuredInArea: boolean; customWebsite: boolean; verifiedWithPro: boolean }
export const PITCH_FLAGS: PitchFlags = {
  featuredInArea: UNCONFIRMED_FEATURED_IN_AREA,
  customWebsite: UNCONFIRMED_CUSTOM_WEBSITE,
  verifiedWithPro: UNCONFIRMED_VERIFIED_WITH_PRO,
};

/** Perk lines for the Go Pro card. Flagged lines appear only when their flag is on. */
export function pitchPerks(flags: PitchFlags = PITCH_FLAGS): string[] {
  const lines = PITCH_PERKS.map((p) => p.display ?? featureByLabel(p.label).label);
  if (flags.featuredInArea) lines.push(FLAGGED_PERK_LINES.featuredInArea);
  if (flags.customWebsite) lines.push(FLAGGED_PERK_LINES.customWebsite);
  if (flags.verifiedWithPro) lines.push(FLAGGED_PERK_LINES.verifiedWithPro);
  return lines;
}
