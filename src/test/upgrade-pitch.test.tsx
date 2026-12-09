import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PRO_FEATURES, TRIAL_DAYS, TRIAL_LINE } from "@/config/planFeatures";
import {
  FLAGGED_PERK_LINES, GO_PRO_COPY, UNCONFIRMED_CUSTOM_WEBSITE, UNCONFIRMED_FEATURED_IN_AREA, UNCONFIRMED_VERIFIED_WITH_PRO,
  featureByLabel, pitchPerks,
} from "@/config/upgradePitch";
import { goProSize, showUploadBanner } from "@/lib/dashboardHome";
import { PRICING_FAQS } from "@/content/pricingFaqs";
import { UPGRADE_PROMPT_LABELS } from "@/lib/analyticsPrivacy";

const state = { status: "none" as string, demo: false };
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1" }, userRole: "business" }) }));
vi.mock("@/lib/useSale", () => ({ useSale: () => false }));
vi.mock("@/lib/supabaseLazy", () => ({
  loadSupabase: async () => ({
    from: () => ({ select: () => ({ eq: () => ({ limit: async () => ({ data: [{ subscription_status: state.status, is_demo: state.demo }] }) }) }) }),
    functions: { invoke: vi.fn() },
  }),
}));
vi.mock("@/lib/track", () => ({ track: vi.fn() }));

import GoProTodayCard from "@/components/billing/GoProTodayCard";
const renderCard = (flags?: Parameters<typeof pitchPerks>[0]) =>
  render(<MemoryRouter><GoProTodayCard cta="dash_go_pro" flags={flags} /></MemoryRouter>);

describe("upgrade pitch", () => {
  beforeEach(() => { state.status = "none"; state.demo = false; });

  it("unconfirmed perk flags default to off", () => {
    expect(UNCONFIRMED_FEATURED_IN_AREA).toBe(false);
    expect(UNCONFIRMED_CUSTOM_WEBSITE).toBe(false);
    expect(UNCONFIRMED_VERIFIED_WITH_PRO).toBe(false);
  });

  it("perks resolve from PRO_FEATURES by label, not position", () => {
    expect(featureByLabel("Full marketplace profile")).toBe(PRO_FEATURES.find((f) => f.label.startsWith("Full marketplace profile:")));
    const perks = pitchPerks();
    expect(perks).toContain("Listed first on the Revvin marketplace with a Pro badge");
    expect(perks).toContain("Website on your own domain");
    expect(perks.length).toBeGreaterThanOrEqual(4);
    expect(perks.length).toBeLessThanOrEqual(6);
    expect(() => featureByLabel("Not a feature")).toThrow();
  });

  it("each flagged line is hidden while its flag is false and shown when true", async () => {
    renderCard();
    await screen.findByTestId("go-pro-today");
    for (const line of Object.values(FLAGGED_PERK_LINES)) expect(screen.queryByText(line)).toBeNull();
    expect(screen.queryByText(/verified/i)).toBeNull();
    expect(pitchPerks({ featuredInArea: true, customWebsite: false, verifiedWithPro: false })).toContain(FLAGGED_PERK_LINES.featuredInArea);
    expect(pitchPerks({ featuredInArea: false, customWebsite: true, verifiedWithPro: false })).toContain(FLAGGED_PERK_LINES.customWebsite);
    expect(pitchPerks({ featuredInArea: false, customWebsite: false, verifiedWithPro: true })).toContain(FLAGGED_PERK_LINES.verifiedWithPro);
  });

  it("shows the skip-the-trial button and the honest stay-free line", async () => {
    renderCard();
    expect(await screen.findByRole("button", { name: /^Skip the trial\. Start Pro today, \$/ })).toBeTruthy();
    expect(screen.getByText(GO_PRO_COPY.stayFree)).toBeTruthy();
    expect(GO_PRO_COPY.stayFree).toContain(`${TRIAL_DAYS}-day`);
  });

  it("is hidden for owners who already pay and for demo accounts", async () => {
    state.status = "active";
    const a = renderCard();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId("go-pro-today")).toBeNull();
    a.unmount();
    state.status = "none"; state.demo = true;
    renderCard();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId("go-pro-today")).toBeNull();
  });

  it("upload banner shows only for a live page with zero customers, not demos, not hidden this session", () => {
    const base = { isLive: true, customersTotal: 0, isDemo: false, loaded: true, dismissed: false };
    expect(showUploadBanner(base)).toBe(true);
    expect(showUploadBanner({ ...base, customersTotal: 1 })).toBe(false);
    expect(showUploadBanner({ ...base, isLive: false })).toBe(false);
    expect(showUploadBanner({ ...base, isDemo: true })).toBe(false);
    expect(showUploadBanner({ ...base, dismissed: true })).toBe(false);
    expect(showUploadBanner({ ...base, loaded: false })).toBe(false);
  });

  it("Go Pro card is large once per session after welcome, compact otherwise", () => {
    expect(goProSize(true, false)).toBe("large");
    expect(goProSize(true, true)).toBe("compact");
    expect(goProSize(false, false)).toBe("compact");
  });

  it("pricing trial wording uses TRIAL_LINE exactly", () => {
    expect(PRICING_FAQS.some((f) => f.a.endsWith(TRIAL_LINE))).toBe(true);
  });

  it("activation clicks use fixed upgrade prompt labels", () => {
    for (const l of ["post_publish_upload", "post_publish_pro", "post_publish_skip", "dash_upload_banner", "dash_go_pro", "profile_go_pro"]) expect(UPGRADE_PROMPT_LABELS).toContain(l);
  });
});
