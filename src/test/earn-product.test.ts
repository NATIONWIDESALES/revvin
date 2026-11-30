import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DIRECT_PAY_LINE, inviteClaimLink, paidWhen, referralStage, trustBadges, validInviteCode } from "@/lib/earnFind";
import { EARN_COPY } from "@/content/earnPage";
import { FUNNEL_EVENTS } from "@/lib/track";
import { isIgnoredAdKey } from "@/lib/analyticsPrivacy";

const EVENTS = ["earn_search", "earn_card_clicked", "earn_refer_started", "earn_link_created", "earn_invite_started", "earn_invite_shared", "me_viewed"];

describe("earn product rules", () => {
  it("says plainly that the business pays directly", () => {
    expect(DIRECT_PAY_LINE).toBe("The business pays you directly when the job closes. Revvin tracks it and takes no cut.");
    expect(EARN_COPY.how).toContain(DIRECT_PAY_LINE);
    expect(EARN_COPY.how).toHaveLength(3);
    expect(`${EARN_COPY.h1} ${EARN_COPY.sub}`).not.toMatch(/earn up to|\u2014/i);
  });
  it("shows only trust signals backed by rows, never a zero", () => {
    expect(trustBadges({ verified: false, paid_rewards: 0 })).toEqual([]);
    expect(trustBadges({ verified: true, paid_rewards: 0 })).toEqual(["Verified owner"]);
    expect(trustBadges({ verified: true, paid_rewards: 3 })).toEqual(["Verified owner", "Has paid rewards (3)"]);
    expect(trustBadges(null)).toEqual([]);
  });
  it("maps referral status to the referrer stages", () => {
    expect(referralStage({ status: "new", reward_status: null })).toBe("received");
    expect(referralStage({ status: "quoted", reward_status: null })).toBe("quoted");
    expect(referralStage({ status: "closed", reward_status: "owed" })).toBe("reward_owed");
    expect(referralStage({ status: "closed", reward_status: "paid" })).toBe("reward_paid");
  });
  it("uses the business's own trigger text", () => {
    expect(paidWhen("When the job is paid in full")).toBe("Paid when the job is paid in full");
    expect(paidWhen("")).toBeNull();
  });
  it("tags claim links with an invite code that analytics ignores", () => {
    const l = new URL(inviteClaimLink("https://revvin.co", "Gutter Pros", "Denver", "abcdef123456"));
    expect(l.pathname).toBe("/claim");
    expect(Object.fromEntries(l.searchParams)).toEqual({ q: "Gutter Pros", city: "Denver", invite: "abcdef123456" });
    expect(validInviteCode("abcdef123456")).toBe(true);
    expect(validInviteCode("x")).toBe(false);
    expect(isIgnoredAdKey("invite")).toBe(true);
  });
  it("every earn event is in the client and database allow-lists", () => {
    const sql = readFileSync("drizzle/migrations/0083_funnel_events_earn.sql", "utf8");
    for (const e of EVENTS) { expect(FUNNEL_EVENTS).toContain(e); expect(sql).toContain(`'${e}'`); }
  });
});
