import { insertAsVisitor } from "@/lib/supabaseLazy";
import { captureAttribution, getAttribution } from "@/lib/attribution";
import { acquisitionEventPath, ACQUISITION_EVENTS } from "@/lib/acquisitionEvents";
import { loadSupabase } from "@/lib/supabaseLazy";
import {
  analyticsContext,
  analyticsEventAllowed,
  milestoneContext,
  safeAnalyticsAttribution,
  safeAnalyticsMeta,
  sanitizeAnalyticsReferrer,
  type AnalyticsContext,
} from "@/lib/analyticsPrivacy";

/**
 * First-party funnel instrumentation.
 *
 * PRIVACY: never pass PII here. No emails, names, phone numbers or lead data.
 * `session_id` is a random opaque id kept in localStorage — it is not a user id
 * and is not derived from anything identifying.
 */
export const FUNNEL_EVENTS = [
  "preview_started", "preview_submitted", "signup_completed",
  "page_viewed",
  "home_find_business_search", "home_find_business_claim_click", "home_find_business_add_click",
  "signup_viewed",
  "signup_submitted",
  "signup_succeeded",
  "signup_failed",
  "onboarding_started",
  "onboarding_completed",
  "go_live_clicked",
  "publish_page_clicked",
  "checkout_redirected",
  "checkout_canceled",
  "email_lead_submitted",
  "referral_submitted",
  "referral_page_load_failed",
  "sample_page_viewed",
  "promo_popup_shown",
  "promo_cta_clicked",
  "invite_link_opened",
  "invite_code_entered",
  "invite_landing_viewed",
  "signup_form_started",
  "invite_cta_clicked",
  "cta_clicked",
  "demo_started",
  "demo_completed",
  "page_published",
  "first_ask_prepared",
  "pwa_install_prompted",
  "pwa_installed",
  "pwa_install_cta_shown",
  "pwa_install_cta_clicked",
  "dashboard_viewed",
  "onboarding_step_completed",
  "publish_banner_seen",
  "publish_succeeded",
  "publish_failed",
  "share_tools_viewed",
  "campaigns_tab_viewed",
  "campaign_segment_selected",
  "campaign_preview_viewed",
  "campaign_send_clicked",
  "campaign_sent",
  "campaign_send_failed",
  "launch_composer_viewed", "launch_send_clicked", "launch_sent", "launch_send_failed", "launch_results_viewed",
  "kit_ready_viewed", "kit_send_clicked", "intake_opened", "intake_send_us_clicked", "intake_import_succeeded",
  "print_pdf_downloaded", "print_kit_downloaded", "print_kit_emailed", "print_pdf_failed",
  "marketplace_viewed", "marketplace_map_moved", "marketplace_card_clicked",
  "listing_viewed", "listing_claim_clicked", "listing_removal_requested", "listing_interest_clicked", "listing_interest_email", "earn_alert_signup", "quote_broadcast_sent", "quote_broadcast_saved",
  "claim_page_viewed", "claim_search", "claim_result_clicked", "claim_add_clicked", "listing_quote_held", "listing_recommend_clicked",
  "upgrade_prompt_shown", "upgrade_prompt_clicked",
  "earn_search", "earn_card_clicked", "earn_refer_started", "earn_link_created", "earn_invite_started", "earn_invite_shared", "me_viewed",
  "boost_page_viewed", "boost_request_started", "boost_request_submitted", "team_member_added", "team_link_shared", "team_leaderboard_viewed",
  "site_viewed", "site_call_clicked", "site_quote_started", "site_share_clicked", "site_style_changed", "domain_request_submitted",
  "website_preview_requested",
] as const;

export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

const SESSION_KEY = "revvin_session_id";

function getSessionId(): string | null {
  try {
    if (typeof localStorage === "undefined") return null;
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/**
 * Fire-and-forget. Never throws, never blocks a user flow.
 */
export function track(event: FunnelEvent, meta?: Record<string, unknown>, registrationID?: string): void {
  try {
    if (typeof window !== "undefined" && ["preview_submitted", "signup_completed", "page_published"].includes(event)) {
      window.dispatchEvent(new CustomEvent("revvin:conversion", { detail: event === "signup_completed" && registrationID ? { name: event, eventID: registrationID } : event }));
    }
    if (ACQUISITION_EVENTS.has(event)) {
      const path = typeof location !== "undefined" ? acquisitionEventPath(event, location.pathname) : null;
      if (path && ["revvin.co", "www.revvin.co"].includes(location.hostname)) {
        void loadSupabase().then(db => db.rpc("fn_record_acquisition_event", { p_event: event, p_path: path }));
      }
      return;
    }
    const href = typeof location !== "undefined" ? location.href : "";
    // Signup and activation milestones live on private, signed-in routes, so the
    // public boundary drops them. The milestone lane records those four fixed
    // events from four fixed route names under the same minimization rules.
    const publicContext = analyticsContext(href);
    const context = publicContext && analyticsEventAllowed(event, publicContext)
      ? publicContext
      : milestoneContext(href, event);
    if (!context) return;
    // Never forward to browser provider globals: a previously loaded SDK may
    // read the current URL/referrer independently of our event arguments.
    recordFunnelEvent(event, context, meta);
  } catch {
    /* instrumentation must never break the UI */
  }
}

function recordFunnelEvent(event: FunnelEvent, context: AnalyticsContext, meta?: Record<string, unknown>): void {
  let attribution: Record<string, string> = {};
  try {
    attribution = safeAnalyticsAttribution(captureAttribution() ?? getAttribution());
  } catch {
    attribution = {};
  }

  try {
    const row = {
        event,
        session_id: getSessionId(),
        path: context.path,
        // A private route's referrer can itself be a private URL, so milestone
        // rows carry no referrer at all.
        referrer:
          context.traffic !== "product" && typeof document !== "undefined" && document.referrer
            ? sanitizeAnalyticsReferrer(document.referrer)
            : null,
        user_agent:
          typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 512) : null,
        meta: { ...attribution, ...safeAnalyticsMeta(event, context, meta) } as never,
      };
    // The client loads on first event, so a marketing page that never records
    // anything never downloads it.
    void insertAsVisitor("funnel_events", row as Record<string, unknown>)
      .then(
        (result: { error?: unknown } | null | undefined) => {
          if (result?.error) reportTrackDiagnostic({ event, code: "insert_rejected" });
        },
        () => reportTrackDiagnostic({ event, code: "insert_threw" }),
      );
  } catch {
    reportTrackDiagnostic({ event, code: "insert_threw" });
  }
}

/**
 * Insert diagnostics. A returned database error is reported only in tests and
 * local development, as a fixed code plus the fixed event name. The payload,
 * URL and raw error object are never printed. Production reports nothing.
 */
export type TrackDiagnostic = { event: FunnelEvent; code: "insert_rejected" | "insert_threw" };
const DIAGNOSTICS_ON = (() => {
  try { return Boolean(import.meta.env?.DEV) || import.meta.env?.MODE === "test"; } catch { return false; }
})();
let diagnosticSink: ((d: TrackDiagnostic) => void) | null = DIAGNOSTICS_ON
  ? (d) => console.warn(`[track] ${d.code}: ${d.event}`)
  : null;
/** Test/development hook. Ignored in production builds. */
export function setTrackDiagnosticSink(sink: ((d: TrackDiagnostic) => void) | null): void {
  if (DIAGNOSTICS_ON) diagnosticSink = sink;
}
function reportTrackDiagnostic(d: TrackDiagnostic): void {
  try { diagnosticSink?.(d); } catch { /* never throw from instrumentation */ }
}
