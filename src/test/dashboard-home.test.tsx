import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { computeStats, leadsToCall, nextStep, resolveTab, setupDone, type SetupState } from "@/lib/dashboardHome";

vi.mock("@/components/dashboard/WebsiteCard", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => {
  const done = Promise.resolve({ data: [] });
  const chain: any = { select: () => chain, eq: () => Object.assign(Promise.resolve({ data: [] }), { limit: () => done }) };
  return { supabase: { from: () => chain, rpc: () => Promise.resolve({ data: [] }) } };
});

import HomeView from "@/components/dashboard/HomeView";
import DashboardShell from "@/components/dashboard/DashboardShell";

const base: SetupState = { isLive: true, customersTotal: 12, customersSent: 3, customersPending: 9, qrDownloaded: true, hasReviewLink: true };

describe("next step mapping", () => {
  it.each([
    [{ isLive: false }, "publish", "Publish your page"],
    [{ customersTotal: 0, customersSent: 0, customersPending: 0 }, "import", "Add your customers"],
    [{ customersSent: 0 }, "ask", "Ask all 12 customers"],
    [{ qrDownloaded: false }, "qr", "Put your QR on every invoice"],
    [{ hasReviewLink: false }, "review", "Add your Google review link"],
    [{}, "ask_more", "Ask 10 more customers"],
    [{ customersPending: 0 }, "share_again", "Share your page link again"],
  ])("%o -> %s", (over, key, button) => {
    const s = nextStep({ ...base, ...over });
    expect(s.key).toBe(key);
    expect(s.button).toBe(button);
  });
  it("contacts and no launch yet -> ask all customers, opening the launch composer", () => {
    const s = nextStep({ ...base, hasLaunchCampaign: false });
    expect(s.key).toBe("launch");
    expect(s.button).toBe("Ask all 12 customers");
    expect(s.tab).toBe("campaigns");
  });
  it("no contacts still means import first, even without a launch", () => {
    expect(nextStep({ ...base, customersTotal: 0, hasLaunchCampaign: false }).key).toBe("import");
  });
  it("after a launch the next step moves on", () => {
    expect(nextStep({ ...base, customersSent: 0, hasLaunchCampaign: true }).key).not.toBe("ask");
  });
  it("ask step uses the real imported count", () => {
    expect(nextStep({ ...base, customersSent: 0 }).body).toContain("12 customers");
  });
  it("counts setup steps", () => {
    expect(setupDone({ ...base, qrDownloaded: false }).filter(Boolean).length).toBe(4);
  });
});

describe("stat tiles", () => {
  const now = new Date("2026-10-20T12:00:00Z");
  const lead = (o: any) => ({ id: Math.random().toString(), lead_name: "A", lead_phone: "1", lead_need: "roof", referrer_name: "R", deal_value: null, ...o });
  const leads = [
    lead({ created_at: "2026-10-02T00:00:00Z", status: "new" }),
    lead({ created_at: "2026-10-18T00:00:00Z", status: "closed_won", deal_value: 8000 }),
    lead({ created_at: "2026-09-10T00:00:00Z", status: "closed_won", deal_value: 4500 }),
    lead({ created_at: "2026-09-01T00:00:00Z", status: "in_progress" }),
    lead({ created_at: "2026-10-19T00:00:00Z", status: "in_progress" }),
  ];
  const rewards = [
    { status: "pending", amount: 250, referrer_name: "Ann" },
    { status: "pending", amount: 100, referrer_name: "Ann" },
    { status: "pending", amount: 250, referrer_name: "Bo" },
    { status: "paid", amount: 999, referrer_name: "Cy" },
  ];
  it("computes from fixtures", () => {
    expect(computeStats(leads, rewards, now)).toEqual({ referralsThisMonth: 3, jobsClosed: 2, revenue: 12500, owed: 600, owedPeople: 2 });
  });
  it("leads to call keeps new/contacted and only stale quoted", () => {
    const r = leadsToCall(leads, now);
    expect(r.map((l) => l.status)).toEqual(["new", "in_progress"]);
    expect(r[1].stale).toBe(true);
  });
});

describe("deep links", () => {
  it("?tab=leads opens Leads, default is home", () => {
    expect(resolveTab("leads")).toBe("leads");
    expect(resolveTab(null)).toBe("home");
    expect(resolveTab("home")).toBe("home");
    expect(resolveTab("nonsense")).toBe("home");
  });
});

describe("rail", () => {
  const renderShell = (isPro: boolean) =>
    render(<DashboardShell active="home" onSelect={() => {}} isPro={isPro} newLeads={2}>x</DashboardShell>);
  it("shows Pro tags only on Free", () => {
    renderShell(false);
    // Job done asks and Reports are Pro-entitled. "Ask your customers" is open
    // on Free for the one referral launch.
    expect(screen.getAllByTestId("pro-tag")).toHaveLength(2);
    expect(screen.getByText("Ask your customers").closest("a,button")?.querySelector('[data-testid="pro-tag"]')).toBeNull();
  });
  it("hides Pro tags on Pro", () => {
    renderShell(true);
    expect(screen.queryAllByTestId("pro-tag")).toHaveLength(0);
  });
});

describe("home upsell", () => {
  const renderHome = (isPro: boolean, isDemo: boolean, leads: import("@/lib/dashboardHome").LeadLite[] = []) => render(
    <MemoryRouter>
      <HomeView businessId="b" businessName="Summit Roofing" slug="summit" publicUrl="https://revvin.co/r/summit"
        isPro={isPro} isDemo={isDemo} setup={base} leads={leads} onGo={() => {}} onPublish={() => {}} onShared={() => {}} />
    </MemoryRouter>,
  );
  it("distinguishes all-closed leads from a never-used inbox", () => {
    renderHome(true, false, [{ id: "closed", created_at: "2026-11-13", status: "closed_won", lead_name: "Test", lead_phone: "1", lead_need: "Plumbing", referrer_name: "Referrer" }]);
    expect(screen.getByText("No leads waiting. New referrals show up here.")).toBeTruthy();
    expect(screen.queryByText("No leads yet. Your first one usually comes after you ask your customers.")).toBeNull();
  });
  it("demo account renders without upsell", () => {
    renderHome(false, true);
    expect(screen.getByTestId("next-step")).toBeTruthy();
    expect(screen.queryByTestId("free-upsell")).toBeNull();
  });
  it("free non-demo shows upsell with real count", () => {
    renderHome(false, false);
    expect(screen.getByTestId("free-upsell").textContent).toContain("You've added 12");
  });
  it("pro shows no upsell", () => {
    renderHome(true, false);
    expect(screen.queryByTestId("free-upsell")).toBeNull();
  });
});
