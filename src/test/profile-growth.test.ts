import { describe, expect, it } from "vitest";
import { suggestedRewardFor, rewardChips, rewardProblem } from "@/lib/rewardSuggest";
import { profileStrength, shouldSendWeekly, inWeeklyWindow, weeklyKey } from "@/lib/profileStrength";
import { upgradePrompts } from "../../supabase/functions/_shared/upgrade-prompts";
import { FIRST_LOOK_LINE } from "../../supabase/functions/_shared/owner-notification-worker";
import { PRO_FEATURES, FIRST_LOOK_DELAY_HOURS } from "@/config/planFeatures";
import { LIFECYCLE_CATEGORIES } from "../../supabase/functions/_shared/lifecycle-categories";
import { readFileSync } from "node:fs";

describe("suggested reward by trade", () => {
  it.each([["Roofing", 250], ["Solar", 500], ["HVAC", 150], ["Plumbing", 100], ["Electrical", 100], ["Remodeling", 250], ["Painting", 100], ["Flooring", 100], ["Landscaping", 75], ["Tree Service", 75], ["Cleaning", 50], ["Handyman", 50], ["Pest Control", 50], ["Something else", 100]])("%s suggests %d", (t, v) => expect(suggestedRewardFor(t)).toBe(v));
  it("offers three chips around the suggestion", () => { const c = rewardChips(100); expect(c).toHaveLength(3); expect(c[1]).toBe(100); expect(c[0]).toBeLessThan(100); expect(c[2]).toBeGreaterThan(100); });
});

describe("broken rewards are rejected", () => {
  it.each(["", "  ", "$0", "0", "$000", "$1", "cash"])("rejects %j", (v) => expect(rewardProblem(v)).not.toBeNull());
  it.each(["$100", "100", "$25 gift card", "Free gutter cleaning", "$1,500"])("accepts %j", (v) => expect(rewardProblem(v)).toBeNull());
});

describe("profile strength", () => {
  const base = { photos: 0, contacts: 0, reviews: 0 };
  it("lists the ten lines and completes them from real values", () => {
    const empty = profileStrength(base);
    expect(empty.total).toBe(10); expect(empty.done).toBe(0);
    const full = profileStrength({ logo_url: "x", services: ["Roof"], hours: { mon: "8-5" }, service_area: "Boise", offer_amount: "$250", ownership_status: "verified", site_opened_at: "2026-11-30T00:00:00Z", photos: 3, contacts: 1, reviews: 1 });
    expect(full.done).toBe(10); expect(full.next).toBeNull();
  });
  it("website line completes only once the owner opened or shared it", () => {
    expect(profileStrength(base).lines.find((l) => l.key === "website")?.done).toBe(false);
    expect(profileStrength({ ...base, site_opened_at: "2026-11-30T00:00:00Z" }).lines.find((l) => l.key === "website")?.done).toBe(true);
  });
  it("regulated trades have no reward line", () => expect(profileStrength({ ...base, restricted: true }).lines.some((l) => l.key === "reward")).toBe(false));
  it("payoffs make no performance claims", () => {
    for (const l of profileStrength(base).lines) expect(l.payoff).not.toMatch(/\d+%|more (clicks|leads|jobs)|get clicked/i);
  });
});

describe("weekly digest", () => {
  const zero = { profile_views: 0, referral_views: 0, quote_requests: 0, referrals: 0, new_reviews: 0 };
  it("skips only when nothing happened and nothing is left", () => {
    expect(shouldSendWeekly(zero, 0)).toBe(false);
    expect(shouldSendWeekly(zero, 2)).toBe(true);
    expect(shouldSendWeekly({ ...zero, referrals: 1 }, 0)).toBe(true);
  });
  it("sends Monday morning US Central, across daylight saving", () => {
    expect(inWeeklyWindow(new Date("2026-12-07T14:30:00Z"))).toBe(true); // Mon 8:30 CST
    expect(inWeeklyWindow(new Date("2026-12-07T13:30:00Z"))).toBe(false); // Mon 7:30 CST
    expect(inWeeklyWindow(new Date("2026-07-06T13:30:00Z"))).toBe(true); // Mon 8:30 CDT
    expect(inWeeklyWindow(new Date("2026-12-08T14:30:00Z"))).toBe(false); // Tuesday
  });
  it("uses one ledger key per Monday", () => expect(weeklyKey(new Date("2026-12-07T14:30:00Z"))).toBe(weeklyKey(new Date("2026-12-07T17:00:00Z"))));
  it("is a setup email", () => expect(LIFECYCLE_CATEGORIES.weekly_digest).toBe("setup"));
});

describe("Pro first look", () => {
  const sql = readFileSync("drizzle/migrations/0080_profile_week_first_look_reviews.sql", "utf8");
  it("delays broadcasts 2 hours for Free and treats trials as Pro", () => {
    expect(FIRST_LOOK_DELAY_HOURS).toBe(2);
    expect(sql).toContain("delay := NOT public.fn_plan_is_pro(b.plan, b.pro_trial_ends_at)");
    expect(sql).toContain("now() + interval '2 hours'");
    expect(sql).toContain("'quote_first_look'");
  });
  it("only touches broadcast delivery, never direct requests", () => {
    expect(readFileSync("supabase/functions/submit-quote-request/index.ts", "utf8")).not.toMatch(/visible_at|first_look/);
    expect(sql).toContain("visible_at <= now()");
  });
  it("tells Free owners plainly and the Pro list says so", () => {
    expect(FIRST_LOOK_LINE).toBe("Pro businesses saw this request 2 hours ago.");
    expect(PRO_FEATURES.some((f) => f.label === "First look at marketplace quote requests")).toBe(true);
  });
});

describe("upgrade prompts", () => {
  const limits = { photos: 3, reviewsShown: 3, contacts: 500 };
  const none = { pro: false, delayed_quotes: 0, published_reviews: 0, photos: 0, contacts: 0, launch_used: false };
  it("shows nothing without a real condition, and nothing to Pro", () => {
    expect(upgradePrompts(none, limits)).toEqual([]);
    expect(upgradePrompts({ ...none, pro: true, delayed_quotes: 3, launch_used: true }, limits)).toEqual([]);
  });
  it("fires for each real condition with a real Pro feature", () => {
    const all = upgradePrompts({ ...none, delayed_quotes: 1, published_reviews: 5, contacts: 460, launch_used: true }, limits);
    expect(all.map((p) => p.label)).toEqual(["first_look_delay", "profile_limit", "customer_cap", "launch_used"]);
    for (const p of all) expect(PRO_FEATURES.some((f) => f.label === p.feature)).toBe(true);
    expect(upgradePrompts({ ...none, contacts: 449 }, limits)).toEqual([]);
  });
});
