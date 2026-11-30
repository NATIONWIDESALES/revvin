// Profile strength checklist and weekly digest rules. Pure: no Deno globals, no
// remote imports, so the app (src/lib/profileStrength.ts) and the lifecycle
// worker share one definition and vitest covers it.
import { rewardProblem } from "./reward-suggest.ts";

export type StrengthKey = "logo" | "photos" | "services" | "hours" | "service_area" | "reward" | "customer" | "review" | "ownership" | "website";
export interface StrengthInput {
  logo_url?: string | null; services?: string[] | null; hours?: unknown; service_area?: string | null;
  offer_amount?: string | null; ownership_status?: string | null; restricted?: boolean;
  /** Set the first time the owner opens, copies or shares their website. */
  site_opened_at?: string | null;
  photos: number; contacts: number; reviews: number; isPro?: boolean;
}
export interface StrengthLine { key: StrengthKey; label: string; payoff: string; done: boolean; tab: "profile" | "customers" | "home"; anchor?: string }

const hasHours = (h: unknown) => !!h && typeof h === "object" && Object.values(h as Record<string, unknown>).some(Boolean);

/** Each line says what it unlocks, never a claimed performance number. */
export function profileStrength(b: StrengthInput): { lines: StrengthLine[]; done: number; total: number; percent: number; next: StrengthLine | null } {
  const lines: StrengthLine[] = [
    { key: "logo", label: "Add your logo", payoff: "Shows on your marketplace card and referral page.", done: !!b.logo_url, tab: "profile", anchor: "profile-basics" },
    { key: "photos", label: "Add 3 photos of your work", payoff: "Fills the photo row on your marketplace profile.", done: b.photos >= 3, tab: "profile", anchor: "profile-photos" },
    { key: "services", label: "List your services", payoff: b.isPro ? "Shows on your marketplace profile." : "Saved now and shown on your profile with Pro.", done: (b.services ?? []).filter(Boolean).length > 0, tab: "profile", anchor: "profile-details" },
    { key: "hours", label: "Add your hours", payoff: "Shows on your profile so people know when to call.", done: hasHours(b.hours), tab: "profile", anchor: "profile-details" },
    { key: "service_area", label: "Set your service area", payoff: "Shows where you work on your profile.", done: !!String(b.service_area ?? "").trim(), tab: "profile", anchor: "profile-basics" },
    ...(b.restricted ? [] : [{ key: "reward" as const, label: "Set your referral reward", payoff: "Shows on your referral page and in every ask.", done: rewardProblem(String(b.offer_amount ?? "")) === null, tab: "home" as const, anchor: "edit-reward" }]),
    { key: "customer", label: "Add your first customer", payoff: "Lets Revvin send your referral ask for you.", done: b.contacts > 0, tab: "customers" },
    { key: "review", label: "Collect your first review", payoff: "Shows on your marketplace profile.", done: b.reviews > 0, tab: "profile", anchor: "ask-review" },
    { key: "ownership", label: "Verify you own this business", payoff: "Unlocks your owner badge and marketplace quote requests.", done: b.ownership_status === "verified", tab: "profile", anchor: "ownership" },
    { key: "website", label: "Open or share your website", payoff: "Your profile doubles as a one-page website you can send to customers.", done: !!b.site_opened_at, tab: "home", anchor: "your-website" },
  ];
  const done = lines.filter((l) => l.done).length;
  return { lines, done, total: lines.length, percent: Math.round((done / lines.length) * 100), next: lines.find((l) => !l.done) ?? null };
}

export interface WeekStats { profile_views: number; referral_views: number; site_views?: number; quote_requests: number; referrals: number; new_reviews: number }
export const weekActivity = (s: WeekStats) => s.profile_views + s.referral_views + Number(s.site_views ?? 0) + s.quote_requests + s.referrals + s.new_reviews;

/** Skip only when there was no activity AND nothing is left to complete. */
export const shouldSendWeekly = (s: WeekStats, remaining: number) => weekActivity(s) > 0 || remaining > 0;

/** Local wall-clock parts in America/Chicago (handles daylight saving). */
function centralParts(now: Date) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "short", hour: "numeric", hour12: false, year: "numeric", month: "2-digit", day: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  return { weekday: p.weekday, hour: Number(p.hour) % 24, date: `${p.year}-${p.month}-${p.day}` };
}
/** Mondays from 8:00 to 11:59 in US Central time. */
export function inWeeklyWindow(now: Date): boolean {
  const c = centralParts(now);
  return c.weekday === "Mon" && c.hour >= 8 && c.hour < 12;
}
/** Ledger key: one weekly digest per business per Central-time Monday. */
export const weeklyKey = (now: Date) => `weekly_digest_${centralParts(now).date}`;
