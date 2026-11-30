// Boost: paid 7 day local promotion run by the Revvin team. Request only, no payment in the app.
export const BOOST_PRICE_LINE = "$100 for 7 days";
export const BOOST_HONEST_LINE = "Most of the fee goes to ad spend. Revvin does not guarantee jobs.";
export const BOOST_WHAT = "The Revvin team runs Facebook and Instagram ads for your business profile, from Revvin's own ad account, to people in your service area for 7 days.";
export const BOOST_GETS = [
  "Your profile promoted to local people for 7 days",
  "A results summary at the end: impressions, clicks, profile views, quote requests and referrals",
  "The team confirms timing and payment with you by email before anything runs",
];

export type BoostStatus = "requested" | "approved" | "running" | "completed" | "declined";
export const BOOST_STATUSES: BoostStatus[] = ["requested", "approved", "running", "completed", "declined"];
export const BOOST_STATUS_LABEL: Record<BoostStatus, string> = {
  requested: "Requested", approved: "Approved", running: "Running", completed: "Completed", declined: "Declined",
};

export interface BoostWindow { profile_views: number; quote_requests: number; referrals: number }
export interface MyBoost {
  id: string; status: BoostStatus; start_date: string; service_area: string; trade: string; created_at: string;
  impressions: number | null; clicks: number | null; spend: number | null; started_at: string | null; ended_at: string | null;
  window: BoostWindow | null;
}

const MISSING_LABEL: Record<string, string> = {
  published: "Publish your profile",
  logo: "Add your logo",
  reward_or_description: "Set a referral reward or add a description",
};
export const boostMissingLabels = (missing: string[]) => missing.map((m) => MISSING_LABEL[m] ?? m);

/** Earliest start: tomorrow, in the owner's local calendar. */
export function earliestStart(now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function validateBoost(f: { area: string; trade: string; start: string; note: string }, now = new Date()): string | null {
  if (f.area.trim().length < 2) return "Confirm your service area.";
  if (f.trade.trim().length < 2) return "Confirm your trade.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.start) || f.start < earliestStart(now)) return "Pick a start date from tomorrow on.";
  if (f.note.length > 1000) return "Keep the note under 1000 characters.";
  return null;
}

/** Results lines from real numbers only; missing numbers are left out. */
export function boostResultLines(b: Pick<MyBoost, "impressions" | "clicks" | "window">): Array<{ label: string; value: number }> {
  const out: Array<{ label: string; value: number }> = [];
  if (b.impressions != null) out.push({ label: "Impressions", value: b.impressions });
  if (b.clicks != null) out.push({ label: "Clicks", value: b.clicks });
  if (b.window) {
    out.push({ label: "Profile views", value: b.window.profile_views });
    out.push({ label: "Quote requests", value: b.window.quote_requests });
    out.push({ label: "Referrals", value: b.window.referrals });
  }
  return out;
}

export const BOOST_ERRORS: Record<string, string> = {
  not_ready: "Your profile needs a few things before a Boost.",
  invalid_request: "Check the service area, trade and start date.",
  rate_limited: "You have sent several requests today. We will be in touch by email.",
};
export const boostError = (msg?: string) => {
  const k = Object.keys(BOOST_ERRORS).find((x) => msg?.includes(x));
  return k ? BOOST_ERRORS[k] : "Something went wrong. Please try again.";
};
