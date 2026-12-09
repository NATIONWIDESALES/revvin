/** Explicit public-analytics boundary. This is data minimization, not consent. */
import { TOOLKIT_CTA_LABELS } from "@/lib/toolkit/analytics";
import { INSTALL_SURFACES } from "@/config/installCopy";
import { PUBLISH_FAILURE_REASONS } from "@/lib/publishFailure";
import { SIGNUP_FAILURE_REASONS } from "@/lib/signupErrors";

export type AnalyticsAudience = "unknown" | "anonymous" | "signed-in";
export type AnalyticsTraffic = "marketing" | "demo" | "referral" | "product";
export interface AnalyticsContext { path: string; traffic: AnalyticsTraffic }

let audience: AnalyticsAudience = "unknown";
export const setAnalyticsAudience = (value: AnalyticsAudience) => { audience = value; };
export const getAnalyticsAudience = () => audience;

const PRODUCTION_HOSTS = new Set(["revvin.co", "www.revvin.co"]);
const PUBLIC_PATHS = new Set([
  "/", "/pricing", "/how-it-works", "/for-businesses", "/for-referrers",
  "/browse", "/marketplace", "/sample", "/ask-kit", "/guides",
  "/referral-programs", "/about-revvin-llm", "/trust", "/about", "/earn", "/claim", "/boost", "/terms", "/privacy",
  "/referral-agreement", "/docs/zapier",
  // Free toolkit. The tools never put input in the URL, so an approved path here
  // can only ever be one of these four fixed strings.
  "/tools", "/tools/referral-program-grader", "/tools/referral-reward-calculator",
  "/tools/referral-message-generator",
  ...["roofing", "hvac", "plumbing", "solar", "electrical", "landscaping", "painting", "auto-detailing", "pest-control", "pool-service", "garage-door", "flooring", "window-replacement", "tree-service", "house-cleaning", "remodeling", "fencing", "pressure-washing", "carpet-cleaning", "handyman"].map(slug => `/referral-program/${slug}`),
  ...["how-much-to-pay-for-a-referral", "referral-program-vs-buying-leads", "how-to-start-a-referral-program", "do-referral-programs-work-for-contractors", "how-to-ask-a-customer-for-a-referral", "alternative-to-buying-leads"].map(slug => `/guides/${slug}`),
]);
const CAMPAIGN_KEYS = new Set(["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"]);
// Ad-platform click parameters. They never drop a visit and are never stored.
const IGNORED_AD_KEYS = new Set([
  "gad_source", "gad_campaignid", "gbraid", "wbraid", "gclsrc", "dclid", "msclkid", "ttclid", "twclid",
  "li_fat_id", "srsltid", "_gl", "mc_cid", "mc_eid", "igshid", "epik",
  // Revvin business-invite attribution code on /claim links. Read by the claim flow, never stored in analytics.
  "invite",
]);
export function isIgnoredAdKey(key: string): boolean {
  if (CAMPAIGN_KEYS.has(key)) return false;
  return IGNORED_AD_KEYS.has(key) || /^(oai|openai)/.test(key) || (key.length <= 20 && key.endsWith("clid"));
}

const CLAIM_PREFILL_KEYS = new Set(["q", "city"]);

function approvedPath(path: string): string | null {
  const normalized = path === "/" ? "/" : path.replace(/\/$/, "");
  if (PUBLIC_PATHS.has(normalized)) return normalized;
  // Business/offer identifiers never enter analytics. Private receipts and
  // malformed/encoded paths cannot match these deliberately narrow patterns.
  if (/^\/r\/(?!status$)[a-z0-9-]{1,80}$/.test(normalized)) return "/r/:business";
  if (/^\/earn\/[a-z0-9-]{1,40}$/.test(normalized)) return "/earn/:metro";
  if (/^\/b\/[a-z0-9-]{1,100}$/.test(normalized)) return "/b/:listing";
  if (/^\/site\/[a-z0-9-]{1,100}$/.test(normalized)) return "/site/:business";
  if (/^\/offer\/[a-z0-9-]{1,80}(?:\/[a-z0-9-]{1,80})?$/.test(normalized)) return "/offer/:offer";
  return null;
}

export function analyticsContext(href: string, currentAudience = audience): AnalyticsContext | null {
  if (currentAudience !== "anonymous") return null;
  try {
    const url = new URL(href);
    if (url.protocol !== "https:" || !PRODUCTION_HOSTS.has(url.hostname) || url.port || url.username || url.password) return null;
    // A hash may carry OAuth credentials. Unknown query parameters may contain
    // private receipt, preview or reset tokens; fail closed rather than log them.
    // /claim prefill keys (business name and city) are tolerated there and never stored.
    const claimKey = (key: string) => url.pathname.replace(/\/$/, "") === "/claim" && CLAIM_PREFILL_KEYS.has(key);
    if (url.hash || [...url.searchParams.keys()].some(key => !CAMPAIGN_KEYS.has(key) && !isIgnoredAdKey(key) && !claimKey(key))) return null;
    const path = approvedPath(url.pathname);
    if (!path) return null;
    return { path, traffic: path === "/sample" ? "demo" : path.startsWith("/r/") || path.startsWith("/offer/") ? "referral" : "marketing" };
  } catch { return null; }
}

/**
 * Product milestones. Signup and activation only ever happen on private,
 * signed-in routes, so the public boundary above drops them by design and the
 * funnel loses its most important steps. These four fixed event names are
 * allowed from a fixed list of route names with the same minimization rules:
 * the query string and hash are never read, the path is one of four literal
 * strings, and no business, offer or person identifier can be carried.
 */
const MILESTONE_EVENTS = new Set([
  "signup_succeeded", "onboarding_started", "onboarding_completed", "page_published",
  // Installing the app happens on the dashboard, which is private, so these
  // need the same narrow lane as the other product milestones. The two CTA
  // events carry one fixed surface name and nothing else.
  "pwa_install_prompted", "pwa_installed", "pwa_install_cta_shown", "pwa_install_cta_clicked",
  // Activation diagnostics on /welcome and /dashboard. They carry at most one
  // fixed onboarding step name, never a business, slug or typed value.
  "dashboard_viewed", "onboarding_step_completed", "publish_banner_seen",
  "publish_succeeded", "publish_failed", "share_tools_viewed",
  // Campaigns tab on /dashboard. Meta is at most a fixed segment key.
  "campaigns_tab_viewed", "campaign_segment_selected", "campaign_preview_viewed",
  "campaign_send_clicked", "campaign_sent", "campaign_send_failed",
  // Referral launch on /dashboard. Meta is at most a fixed recipient-count bucket.
  "launch_composer_viewed", "launch_send_clicked", "launch_sent", "launch_send_failed", "launch_results_viewed",
  // First-run kit and list intake on /dashboard. Meta is at most a fixed
  // intake method or a fixed count bucket.
  "kit_ready_viewed", "kit_send_clicked", "intake_opened", "intake_send_us_clicked", "intake_import_succeeded",
  // Print pack on /dashboard. Meta is at most one fixed print piece id.
  "print_pdf_downloaded", "print_kit_downloaded", "print_kit_emailed", "print_pdf_failed",
  // Upgrade prompts on /dashboard. Meta is at most one fixed prompt label.
  "upgrade_prompt_shown", "upgrade_prompt_clicked",
  // Referrer home on /me and business-to-business referring from /dashboard. No meta.
  "me_viewed", "earn_refer_started", "earn_link_created", "earn_invite_started", "earn_invite_shared",
  // Boost requests on /boost and /dashboard, Team tab on /dashboard. No meta.
  "boost_page_viewed", "boost_request_started", "boost_request_submitted",
  "team_member_added", "team_link_shared", "team_leaderboard_viewed",
  // Website card on /dashboard. No meta.
  "site_share_clicked", "site_style_changed", "domain_request_submitted",
  "website_preview_requested",
]);
const MILESTONE_PATHS = new Set(["/signup", "/auth", "/welcome", "/dashboard", "/me", "/boost"]);

/**
 * Signup form steps. Their own narrow lane: admitted only from the literal
 * /signup page, never from /auth, /welcome or /dashboard, and never for a
 * visitor already known to be signed in. They carry no properties at all.
 * signup_succeeded stays in the milestone lane above, unchanged.
 */
export const SIGNUP_STEP_EVENTS = new Set(["signup_viewed", "signup_form_started", "signup_submitted", "signup_failed"]);
const SIGNUP_PATH = "/signup";

function productionUrl(href: string): URL | null {
  try {
    const url = new URL(href);
    if (url.protocol !== "https:" || !PRODUCTION_HOSTS.has(url.hostname) || url.port || url.username || url.password) return null;
    return url;
  } catch { return null; }
}
const normalizePath = (p: string) => (p === "/" ? "/" : p.replace(/\/$/, ""));

export function milestoneContext(href: string, event: string, currentAudience = audience): AnalyticsContext | null {
  const url = productionUrl(href);
  if (!url) return null;
  // The query and hash are never read; only the literal path name is kept.
  const normalized = normalizePath(url.pathname);
  if (SIGNUP_STEP_EVENTS.has(event)) {
    if (currentAudience === "signed-in" || normalized !== SIGNUP_PATH) return null;
    return { path: SIGNUP_PATH, traffic: "product" };
  }
  if (!MILESTONE_EVENTS.has(event)) return null;
  if (!MILESTONE_PATHS.has(normalized)) return null;
  return { path: normalized, traffic: "product" };
}

export function sanitizeAnalyticsReferrer(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
    // External search/customer URLs can contain PII anywhere in their path.
    // Keep only the origin. For our own origin, keep an approved public path.
    if (!PRODUCTION_HOSTS.has(url.hostname)) return url.origin;
    const path = approvedPath(url.pathname);
    return path ? `${url.origin}${path}` : url.origin;
  } catch { return null; }
}

/**
 * Fixed homepage and shared entry-point placements. A *_setup_link label means
 * the visitor clicked the link to the booking page. It is not a booked call:
 * no booking confirmation is ever recorded here.
 */
export const HOME_CTA_LABELS = [
  "home_demo_inline", "hero_setup_link", "pricing_setup_link",
  "home_tool_grader", "home_tool_calculator", "home_tool_generator", "home_tools_all",
  "nav_signup", "nav_menu_signup", "invite_signup",
  "hero_sample", "home_founder_call", "home_earn",
  "owner_strip_list_free",
  "marketplace_owner_card",
  "marketplace_list_free",
  "profile_refer",
  "nav_list_business",
] as const;
// Toolkit steps ride on cta_clicked with a fixed label, so measuring the free
// tools needs no new event name. A label names the tool and the step and nothing
// else: no score, no dollar figure, no percentage and no typed text.
const CTA_LABELS = new Set([
  "hero_signup", "hero_demo", "home_industries", "plans_free", "plans_pro", "footer_signup",
  "sample_top", "sample_bottom", "demo_signup", "home_tools",
  ...HOME_CTA_LABELS,
  ...TOOLKIT_CTA_LABELS,
]);
const SOURCE_LABELS = new Set(["landing", "playbook", "sample", "marketplace_notify", "team_waitlist", "earn_waitlist", "business_invite"]);
// Where an install prompt was shown. Six fixed strings, no business or person.
const SURFACE_LABELS = new Set([...INSTALL_SURFACES]);
// Onboarding step names and publish surfaces. Fixed strings only.
export const ONBOARDING_STEP_LABELS = ["basics", "logo", "reward", "link", "publish"] as const;
const STEP_LABELS = new Set<string>(ONBOARDING_STEP_LABELS);
const CAMPAIGN_SEGMENTS = new Set(["m24_plus", "m12_24", "m6_12", "recent", "unknown"]);
export const LAUNCH_RECIPIENT_BUCKETS = ["1-10", "11-50", "51-200", "201-500"] as const;
const RECIPIENT_BUCKETS = new Set<string>(LAUNCH_RECIPIENT_BUCKETS);
export const recipientBucket = (n: number) => (n <= 10 ? "1-10" : n <= 50 ? "11-50" : n <= 200 ? "51-200" : "201-500");
const PRINT_ASSET_SET = new Set(["yard-sign", "door-hanger", "invoice-insert", "card-back", "truck-magnet", "team-ask-me-card"]);
const INTAKE_METHOD_SET = new Set(["upload", "paste", "export_help", "send_us", "quick_add", "contact_picker"]);
// Marketplace map zoom, bucketed. Card kind is one of two fixed strings.
export const ZOOM_BUCKETS = ["continent", "region", "city", "street"] as const;
export const zoomBucket = (z: number) => (z < 5 ? "continent" : z < 8 ? "region" : z < 12 ? "city" : "street");
const ZOOM_SET = new Set<string>(ZOOM_BUCKETS);
const CARD_KINDS = new Set(["business", "listing"]);
const PUBLISH_SURFACES = new Set(["onboarding", "dashboard_banner", "share_tools", "checklist", "home_kit"]);
const PUBLISH_REASONS = new Set<string>(PUBLISH_FAILURE_REASONS);
const SIGNUP_REASONS = new Set<string>(SIGNUP_FAILURE_REASONS);
/** Post-publish launch screen and dashboard activation pushes ride on upgrade_prompt_clicked, already in the signed-in lane. */
export const ACTIVATION_PROMPT_LABELS = [
  "post_publish_upload", "post_publish_send_us", "post_publish_pro", "post_publish_skip",
  "dash_upload_banner", "dash_go_pro", "profile_go_pro",
] as const;
export const UPGRADE_PROMPT_LABELS = ["first_look_delay", "profile_limit", "customer_cap", "launch_used", "team_limit", ...ACTIVATION_PROMPT_LABELS] as const;
const UPGRADE_PROMPT_SET = new Set<string>(UPGRADE_PROMPT_LABELS);
export function safeAnalyticsMeta(event: string, context: AnalyticsContext, input?: Record<string, unknown>) {
  const demo = context.traffic === "demo" || event.startsWith("demo_") || input?.cta === "demo_signup";
  const result: Record<string, string | boolean> = { traffic: demo ? "demo" : context.traffic, is_demo: demo };
  if (event === "website_preview_requested") {
    if (typeof input?.source === "string" && ["signup", "dashboard", "profile", "claim"].includes(input.source)) result.source = input.source;
    return result;
  }
  // Signup steps carry no caller properties, except signup_failed's fixed reason code.
  if (SIGNUP_STEP_EVENTS.has(event)) {
    if (event === "signup_failed" && typeof input?.reason === "string" && SIGNUP_REASONS.has(input.reason)) result.reason = input.reason;
    return result;
  }
  if (typeof input?.cta === "string" && CTA_LABELS.has(input.cta)) result.cta = input.cta;
  if (typeof input?.source === "string" && SOURCE_LABELS.has(input.source)) result.source = input.source;
  if (typeof input?.surface === "string" && (SURFACE_LABELS.has(input.surface as never) || PUBLISH_SURFACES.has(input.surface))) result.surface = input.surface;
  if (typeof input?.segment === "string" && CAMPAIGN_SEGMENTS.has(input.segment)) result.segment = input.segment;
  if ((event === "upgrade_prompt_shown" || event === "upgrade_prompt_clicked") && typeof input?.prompt === "string" && UPGRADE_PROMPT_SET.has(input.prompt)) result.prompt = input.prompt;
  if (event === "intake_opened" && typeof input?.method === "string" && INTAKE_METHOD_SET.has(input.method)) result.method = input.method;
  if ((event === "print_pdf_downloaded" || event === "print_pdf_failed") && typeof input?.asset === "string" && PRINT_ASSET_SET.has(input.asset)) result.asset = input.asset;
  if ((event === "launch_sent" || event === "intake_import_succeeded") && typeof input?.recipients === "string" && RECIPIENT_BUCKETS.has(input.recipients)) result.recipients = input.recipients;
  if (typeof input?.step === "string" && STEP_LABELS.has(input.step)) result.step = input.step;
  if (event === "marketplace_map_moved" && typeof input?.zoom === "string" && ZOOM_SET.has(input.zoom)) result.zoom = input.zoom;
  if (event === "marketplace_card_clicked" && typeof input?.kind === "string" && CARD_KINDS.has(input.kind)) result.kind = input.kind;
  if (event === "publish_failed" && context.traffic === "product" && typeof input?.reason === "string" && PUBLISH_REASONS.has(input.reason)) result.reason = input.reason;
  return result;
}

const PUBLIC_EVENTS = new Set(["site_viewed", "site_call_clicked", "site_quote_started", "boost_page_viewed", "claim_page_viewed", "claim_search", "claim_result_clicked", "claim_add_clicked", "listing_quote_held", "listing_recommend_clicked", "home_find_business_search", "home_find_business_claim_click", "home_find_business_add_click", "marketplace_viewed", "marketplace_map_moved", "marketplace_card_clicked", "listing_viewed", "listing_claim_clicked", "listing_removal_requested", "listing_interest_clicked", "listing_interest_email", "earn_alert_signup", "quote_broadcast_sent", "quote_broadcast_saved", "page_viewed", "cta_clicked", "demo_started", "demo_completed", "sample_page_viewed", "email_lead_submitted", "referral_submitted", "referral_page_load_failed", "promo_popup_shown", "promo_cta_clicked", "pwa_install_cta_shown", "pwa_install_cta_clicked"]);
export function analyticsEventAllowed(event: string, context: AnalyticsContext): boolean {
  if (context.traffic === "product") {
    if (SIGNUP_STEP_EVENTS.has(event)) return context.path === SIGNUP_PATH;
    return MILESTONE_EVENTS.has(event);
  }
  if (!PUBLIC_EVENTS.has(event)) return false;
  if (context.traffic === "demo") return ["page_viewed", "sample_page_viewed", "cta_clicked", "demo_started", "demo_completed"].includes(event);
  return event !== "referral_submitted" || context.traffic === "referral";
}

/** Revalidate stored attribution too: storage is editable/untrusted input. */
export function safeAnalyticsAttribution(input: unknown): Record<string, string> {
  if (!input || typeof input !== "object") return {};
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!CAMPAIGN_KEYS.has(key) || typeof value !== "string") continue;
    // Campaign labels/click IDs only; omit URL-shaped, email-shaped, encoded or
    // unexpectedly long values. Never spread arbitrary stored attribution keys.
    if (/^[a-zA-Z0-9][a-zA-Z0-9 _.-]{0,199}$/.test(value)) result[key] = value;
  }
  return result;
}
