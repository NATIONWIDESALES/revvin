export interface PlanFeature {
  label: string;
  description: string;
}

export const FREE_FEATURES = [
  {
    label: "Referral page on your own link",
    description: "Build and publish your referral page for free.",
  },
  {
    label: "A personal link for every customer",
    description: "Every customer gets their own link, so each referral is credited to them automatically.",
  },
  {
    label: "QR code and print-ready kit",
    description: "PDF downloads of your yard sign, door hanger, invoice insert, business card and truck magnet, or email the kit to a print shop.",
  },
  {
    label: "Lead inbox and referral alerts",
    description: "Every referral lands in your inbox with an email alert, ready to call or text back.",
  },
  {
    label: "Reward tracking",
    description: "Track each reward from owed to paid. You pay the reward yourself, with the referrer notified at both moments.",
  },
  {
    label: "Bring up to 500 customers",
    description: "Upload a file, paste a list, or send us your list and we load it.",
  },
  {
    label: "One launch campaign",
    description: "Revvin emails every customer their own referral link from your business name, with two follow-ups.",
  },
  {
    label: "Ask one at a time, any time",
    description: "Ask any customer from your own phone or email app whenever you like.",
  },
  {
    label: "One-page website from your profile",
    description: "A clean website at revvin.co/site with your logo, call button, services, 3 photos and 3 reviews, and a small Free website by Revvin link.",
  },
  {
    label: "Marketplace profile with logo, 3 photos and 3 reviews shown",
    description: "Your business profile in the Revvin marketplace, with reviews collected from your own customers and a link to your referral page.",
  },
] as const satisfies readonly PlanFeature[];

export const PRO_FEATURES = [
  {
    label: "Unlimited customers",
    description: "Bring your whole customer list into Revvin, with no cap.",
  },
  {
    label: "Unlimited launch campaigns",
    description: "Send a launch campaign to your whole list as often as you like.",
  },
  {
    label: "Automatic ask after each job",
    description: "A review and referral ask after every job, from Job done or through job software, API or Zapier.",
  },
  {
    label: "Win-back email campaigns",
    description: "Email the customer segment you choose to win back repeat work.",
  },
  {
    label: "ROI reporting and monthly recap",
    description: "Track leads, closed deals and attributed revenue, with a monthly email recap.",
  },
  {
    label: "Custom page branding",
    description: "Add your color, cover image, headline, welcome message and testimonials.",
  },
  {
    label: "Full marketplace profile: cover photo, photo gallery, all reviews with stars, quote requests, featured placement, no competitors on your page",
    description: "Pro businesses are listed first with a Pro badge, and their profile adds up to 30 photos, services, licence and social links, every review with your average rating, and a quote form that emails you.",
  },
  {
    label: "First look at marketplace quote requests",
    description: "Quote requests sent to several businesses through the Revvin marketplace reach Pro businesses right away and Free businesses 2 hours later.",
  },
  {
    label: "Website on your own domain",
    description: "Your one-page website without the Revvin link, with your full gallery and every review, and a request to use your own domain. The domain is bought from a registrar and is not included.",
  },
  {
    label: "Team links and leaderboard",
    description: "Every tech, rep and office member gets their own referral link, QR card and page, with a leaderboard and an optional team reward you pay directly.",
  },
] as const satisfies readonly PlanFeature[];

/**
 * Marketplace profile features by plan. The single place profile screens ask
 * "is this allowed?". A business on an active Pro trial counts as Pro.
 * The database enforces the same photo limits.
 */
/** Hours a Free business waits for a marketplace broadcast quote request. Mirrors fn_quote_deliver_one. */
export const FIRST_LOOK_DELAY_HOURS = 2;

export const PROFILE_LIMITS = {
  free: { photos: 3, reviewsShown: 3, reviewRequestsPerMonth: 50 },
  pro: { photos: 30, reviewsShown: Infinity, reviewRequestsPerMonth: Infinity },
} as const;
export type ProfileFeature =
  | "cover_photo" | "photo_gallery" | "services" | "founded_year" | "license_number" | "social_links"
  | "quote_requests" | "all_reviews" | "rating_breakdown" | "no_competitors";
const PRO_PROFILE_FEATURES: readonly ProfileFeature[] = [
  "cover_photo", "photo_gallery", "services", "founded_year", "license_number", "social_links",
  "quote_requests", "all_reviews", "rating_breakdown", "no_competitors",
];
export const profileAllows = (isPro: boolean, feature: ProfileFeature) => isPro || !PRO_PROFILE_FEATURES.includes(feature);
export const photoLimit = (isPro: boolean) => (isPro ? PROFILE_LIMITS.pro.photos : PROFILE_LIMITS.free.photos);
/** One line per Pro profile feature, shown at the moment a Free owner reaches it. */
export const PROFILE_UPGRADE_LINES: Record<ProfileFeature, string> = {
  cover_photo: "A cover photo across the top of your profile is part of Pro.",
  photo_gallery: "Free shows 3 photos. Pro shows a gallery of up to 30.",
  services: "Services, licence and social links show on Pro profiles.",
  founded_year: "Services, licence and social links show on Pro profiles.",
  license_number: "Services, licence and social links show on Pro profiles.",
  social_links: "Services, licence and social links show on Pro profiles.",
  quote_requests: "A Request a quote form that emails you is part of Pro.",
  all_reviews: "Free shows your 3 latest reviews. Pro shows every review with your average and breakdown.",
  rating_breakdown: "Free shows your 3 latest reviews. Pro shows every review with your average and breakdown.",
  no_competitors: "Pro removes Similar businesses nearby from your profile.",
};

/** The one trial statement. The trial starts at the first launch campaign, never at signup. */
export const TRIAL_DAYS = 14;
export const TRIAL_LINE = "Pro is free for 14 days, starting when you send your first campaign. No card.";
/** Shown next to the first launch send button for accounts that can still start the trial. */
export const TRIAL_SEND_NOTE = "Sending starts 14 days of Pro, free. No card.";
export const PRO_UPSELL_KEEP_ASKING = "Pro keeps asking: unlimited campaigns to your whole list, and an automatic ask after every job.";

/**
 * Shared Free and Pro split for marketing and account screens.
 * Used on the homepage, pricing page and invite landing so they never differ.
 */
/** The one label for every "start on Free" button across public pages. */
export const FREE_CTA_LABEL = "Start free";

/** Free plan cap on stored customers. The database enforces the same number. */
export const FREE_CONTACT_LIMIT = 500;

export const FREE_LIMIT_COPY = {
  /** Shown when the server refuses with free_contact_limit. */
  error: "Free includes 500 customers. Upgrade to Pro for your whole list.",
  reachedTitle: "You've added 500 customers. Pro asks your whole list.",
  firstLeadTitle: "Your first referral is in. Pro asks the rest of your list.",
} as const;

export const isFreeContactLimitError = (e: { message?: string } | null | undefined) =>
  !!e?.message && /free_contact_limit/.test(e.message);

export const PLAN_SPLIT = {
  line: "Free covers your first 500 customers. Pro covers your whole list.",
  subline: "Your referral page, your kit and your first launch campaign are free. Pro adds unlimited customers, unlimited campaigns and the automatic asks.",
  freeSubtitle: "Your first 500 customers",
  proSubtitle: "Your whole list, automatically",
  freeDetail:
    "Referral page on your own link, a personal link for every customer, QR code and print-ready kit with PDF downloads and email my kit to a print shop, lead inbox and referral alerts, reward tracking, up to 500 customers, one launch campaign in which Revvin emails every customer their own referral link from your business name with two follow-ups, and one-at-a-time asks from your own phone or email any time.",
  proDetail: "Unlimited customers, unlimited launch campaigns to your whole list, an automatic review and referral ask after every job through Job done, job software, API or Zapier, win-back email campaigns, ROI reporting and monthly recap, and custom page branding.",
  proLead: "Revvin keeps asking for you: unlimited campaigns to your whole list, from your business name, and an automatic ask after every job.",
} as const;

/** Website card lines, one per plan. */
export const WEBSITE_FREE_LINE = "Free shows 3 photos and 3 reviews and a small Free website by Revvin link. Pro shows your full gallery and every review, without the link.";
export const WEBSITE_PRO_LINE = "Pro shows your full gallery and every review, with no Revvin link.";

export const TEAM_FEATURE = PRO_FEATURES.find((f) => f.label === "Team links and leaderboard")!;
/** Team members a Free business can add to try Team. */
export const FREE_TEAM_MEMBERS = 1;
