import { describe, expect, it } from "vitest";
import { canAddTeamMember, leaderboard, teamCredit, type TeamMember } from "@/lib/team";
import { boostResultLines, validateBoost, BOOST_HONEST_LINE, BOOST_PRICE_LINE } from "@/lib/boost";
import { PRO_FEATURES } from "@/config/planFeatures";
import { PRO_FEATURE_LABELS } from "../../supabase/functions/_shared/pricing-copy";
import { FUNNEL_EVENTS } from "@/lib/track";

const m = (o: Partial<TeamMember>): TeamMember => ({ id: "x", name: "A", email: null, phone: null, role: null, token: "t", member_token: null, added_at: "", sent_month: 0, sent_all: 0, closed_month: 0, closed_all: 0, rewards_month: 0, rewards_all: 0, ...o });

describe("team rules", () => {
  it("Free adds one member, Pro adds more", () => {
    expect(canAddTeamMember("free", 0)).toBe(true);
    expect(canAddTeamMember("free", 1)).toBe(false);
    expect(canAddTeamMember("pro", 5)).toBe(true);
  });
  it("credits leads as 'via Mike, tech'", () => {
    expect(teamCredit({ name: "Mike Lee", role: "tech" })).toBe("via Mike, tech");
    expect(teamCredit({ name: "Mike", role: null })).toBe("via Mike");
  });
  it("leaderboard ranks by jobs closed, per period", () => {
    const rows = [m({ id: "a", name: "A", closed_month: 1, closed_all: 1, sent_all: 9 }), m({ id: "b", name: "B", closed_month: 0, closed_all: 3 })];
    expect(leaderboard(rows, "month").map((r) => r.id)).toEqual(["a", "b"]);
    expect(leaderboard(rows, "all").map((r) => r.id)).toEqual(["b", "a"]);
  });
  it("Team is listed under Pro everywhere Pro is mirrored", () => {
    expect(PRO_FEATURES.map((f) => f.label)).toContain("Team links and leaderboard");
    expect(PRO_FEATURE_LABELS).toEqual(PRO_FEATURES.map((f) => f.label));
  });
  it("new events are in the client list", () => {
    for (const e of ["boost_page_viewed", "boost_request_started", "boost_request_submitted", "team_member_added", "team_link_shared", "team_leaderboard_viewed"]) expect(FUNNEL_EVENTS).toContain(e);
  });
});

describe("boost rules", () => {
  const now = new Date(2026, 11, 1, 10);
  it("needs area, trade and a start from tomorrow", () => {
    expect(validateBoost({ area: "Denver", trade: "HVAC", start: "2026-12-02", note: "" }, now)).toBeNull();
    expect(validateBoost({ area: "Denver", trade: "HVAC", start: "2026-12-01", note: "" }, now)).toMatch(/tomorrow/);
    expect(validateBoost({ area: "", trade: "HVAC", start: "2026-12-02", note: "" }, now)).toMatch(/service area/);
  });
  it("results show only numbers that exist", () => {
    expect(boostResultLines({ impressions: null, clicks: 3, window: null })).toEqual([{ label: "Clicks", value: 3 }]);
  });
  it("price and honest line are exact", () => {
    expect(BOOST_PRICE_LINE).toBe("$100 for 7 days");
    expect(BOOST_HONEST_LINE).toBe("Most of the fee goes to ad spend. Revvin does not guarantee jobs.");
  });
});
