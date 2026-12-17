import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import PilotRoot from "@/pilot/app";
import { paths } from "@/pilot/config";
import { allowablePerInquiryCents, cohortStats, costPerValidCents, EXAMPLE_BUYER, EXAMPLE_SCENARIO, inquiriesNeeded, repeatStats, scenarioResult } from "@/pilot/data/economics";
import { createPilotRepository } from "@/pilot/data/repository";
import type { CostEntry, PilotReport, ReportBusiness, ReportOrder, ResultsView } from "@/pilot/data/server";
import { setSession } from "@/pilot/data/session";
import { businessSource } from "@/pilot/data/session";
import { fakeServer } from "./fakeServer";

const at = (path: string) => (({ children }: { children?: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>) as never;
const OID = "11111111-1111-4111-8111-111111111111";
const signIn = () => setSession({ token: "tok", business: { id: "b1", slug: "test-roofing", name: "Test Roofing" } });
const ord = (patch: Partial<ReportOrder> = {}): ReportOrder => ({ id: OID, state: "reconciled", paid_cents: 59900, paid_at: "2026-12-01T10:00:00Z", processor_fee_cents: 1767, media_cents: 35000, fee_cents: 24900, spend_cents: 31000,
  refunds_settled_cents: 4000, refunds_open_cents: 0, ended_at: "2026-12-09T10:00:00Z", delivered: true, valid_requests: 1, ...patch });
const biz = (cohort: ReportBusiness["cohort"], orders: ReportOrder[], id = cohort): ReportBusiness => ({ id, name: `${cohort} co`, fixture: true, cohort, acq_source: "unknown", sales_assisted: false, projects: 1, orders });
const cost = (cohort: CostEntry["cohort"], kind: CostEntry["kind"], n: number, is_example = true): CostEntry => ({ id: `${cohort}-${kind}`, cohort, kind, amount_cents: kind === "handling_minutes" ? null : n, minutes: kind === "handling_minutes" ? n : null, is_example });
const EXAMPLES = [cost("cold", "contractor_traffic", 4500), cost("cold", "failed_free_signups", 1000), cost("cold", "sales_labour", 1000), cost("cold", "free_servicing", 500), cost("cold", "overhead", 500), cost("cold", "service_cost", 2900), cost("cold", "handling_minutes", 25)];
const report = (patch: Partial<PilotReport> = {}): PilotReport => ({ scope: "test", generated_at: "2026-12-17T10:00:00Z", funnel: {}, exits: {}, visitors: {}, businesses: [], costs: [], reminders: [], ...patch });
const results = (patch: Partial<ResultsView> = {}): ResultsView => ({
  order_id: OID, state: "reconciled", project_id: "p1", project_slug: "tile-roof-abc123", headline: "Tile roof repair in North Phoenix", business: "Test Roofing", sample: true, simulated: true, cutoff: "2026-12-17T10:00:00Z",
  delivery_started_at: "2026-12-02T10:00:00Z", delivery_ended_at: "2026-12-09T10:00:00Z", active_seconds: 604800, active_days: 7, area_label: "Greater Phoenix",
  total_cents: 59900, media_cents: 35000, fee_cents: 24900, paid_cents: 59900, spend_cents: 31000, spend_confirmed_at: "2026-12-09T10:00:00Z", credits_cents: 0, refunds_settled_cents: 4000, refunds_pending_cents: 0, net_cents: 55900,
  impressions: null, landing_visits: 1, phone_reveals: null,
  paid: { forms: 1, two_way: 1, two_way_unknown: 0, valid: 1, unreviewed: 0, unanswered: 0, spam_or_invalid: 0, duplicate_30d: 0, existing_opportunity: 0, not_decision_maker: 0, other_service: 0, estimates: 1, won: 0 },
  sources: [{ group: "paid", visits: 1, requests: 1, valid: 1 }, { group: "self_shared", visits: 0, requests: 0, valid: 0 }, { group: "referral", visits: 0, requests: 0, valid: 0 }, { group: "own_ad", visits: 0, requests: 0, valid: 0 }, { group: "independent", visits: 0, requests: 0, valid: 0 }], ...patch });

beforeAll(() => { window.scrollTo = (() => undefined) as never; });
beforeEach(() => { setSession(null); });

describe("pilot scenario", () => {
  it("US$599 less $350 media, 4% payment allowance, $29 service cost and $75 CAC leaves $121.04", () => {
    const r = scenarioResult(EXAMPLE_SCENARIO);
    expect(r.allowanceCents).toBe(2396);
    expect(r.contributionCents).toBe(12104);
    expect(r.meetsContribution && r.cacWithinScreen).toBe(true);
  });
  it("applies the $100 contribution screen and the $75 cold CAC screen separately", () => {
    expect(scenarioResult({ ...EXAMPLE_SCENARIO, cacCents: 7501 }).cacWithinScreen).toBe(false);
    expect(scenarioResult({ ...EXAMPLE_SCENARIO, cacCents: 7501 }).meetsContribution).toBe(true);
    expect(scenarioResult({ ...EXAMPLE_SCENARIO, serviceCents: 5005 }).meetsContribution).toBe(false);
    expect(scenarioResult({ ...EXAMPLE_SCENARIO, serviceCents: 5004 }).contributionCents).toBe(10000);
  });
  it("works out the buyer's own allowable cost per valid inquiry apart from REVVIN's numbers", () => {
    expect(allowablePerInquiryCents(EXAMPLE_BUYER)).toBe(10800);
    expect(inquiriesNeeded(59900, 10800)).toBe(6);
    expect(inquiriesNeeded(59900, 0)).toBeNull();
  });
});

describe("cost per valid request", () => {
  it("uses the full price net of settled refunds", () => { expect(costPerValidCents(55900, 1)).toBe(55900); expect(costPerValidCents(55900, 2)).toBe(27950); });
  it("has no cost when there is no valid request", () => { expect(costPerValidCents(59900, 0)).toBeNull(); });
});

describe("pilot cohorts", () => {
  it("takes each cost off once for a cold first order", () => {
    const s = cohortStats(report({ businesses: [biz("cold", [ord()])], costs: EXAMPLES, visitors: { ad: 40 } }), "cold");
    expect([s.buyers, s.netRevenueCents, s.mediaCents, s.processorCents, s.serviceCents, s.acquisitionCents, s.cacCents]).toEqual([1, 55900, 31000, 1767, 2900, 7500, 7500]);
    expect(s.contributionCents).toBe(55900 - 31000 - 1767 - 2900 - 7500);
    expect(s.perOrderCents).toBe(12733);
    expect(s.perVisitorCents).toBe(Math.round(12733 / 40));
    expect(s.handlingMinutesPerOrder).toBe(25);
    expect(s.hasExample).toBe(true);
  });
  it("shows a cohort with no purchases as a loss of what was spent on it", () => {
    const s = cohortStats(report({ businesses: [biz("cold", [])], costs: EXAMPLES.filter((c) => c.kind !== "service_cost") }), "cold");
    expect([s.buyers, s.failedFree, s.noPurchases, s.cacCents, s.perOrderCents]).toEqual([0, 1, true, null, null]);
    expect(s.contributionCents).toBe(-7500);
  });
  it("keeps anything built on a missing figure unknown", () => {
    expect(cohortStats(report({ businesses: [biz("cold", [ord()])] }), "cold").contributionCents).toBeNull();
    expect(cohortStats(report({ businesses: [biz("cold", [ord()])] }), "cold").cacCents).toBeNull();
    expect(cohortStats(report({ businesses: [biz("cold", [ord({ spend_cents: null })])], costs: EXAMPLES }), "cold").contributionCents).toBeNull();
    expect(cohortStats(report({ businesses: [biz("cold", [ord({ spend_cents: null })])], costs: EXAMPLES }), "cold").mediaCents).toBeNull();
  });
  it("keeps cold, assisted, organic and repeat buyers apart and blends without counting twice", () => {
    const r = report({ businesses: [biz("cold", [ord(), ord({ id: "second", refunds_settled_cents: 0, spend_cents: 35000 })]), biz("assisted", [ord()]), biz("organic", [])],
      costs: [...EXAMPLES, cost("assisted", "sales_labour", 9000, false), cost("assisted", "service_cost", 2900, false), cost("repeat", "service_cost", 2900, false)] });
    expect(cohortStats(r, "cold").orders).toBe(1);
    expect(cohortStats(r, "assisted").cacCents).toBe(9000);
    expect(cohortStats(r, "organic").noPurchases).toBe(true);
    const all = cohortStats(r, "blended");
    expect([all.businesses, all.buyers, all.failedFree, all.acquisitionCents, all.cacCents]).toEqual([3, 2, 1, 16500, 8250]);
    const rep = repeatStats(r);
    expect([rep.orders, rep.buyers, rep.repeatBuyers, rep.ratePct, rep.acquisitionCents]).toEqual([1, 2, 1, 50, 0]);
    expect(rep.contributionCents).toBe(59900 - 35000 - 1767 - 2900);
  });
  it("measures reorders at 45 days only once the window has passed", () => {
    const m = (reordered: boolean | null) => ({ id: String(reordered), order_id: OID, business: "x", kind: "reorder_45" as const, due_at: "", done_at: null, outcome: null, due: reordered !== null, sent: false, reordered });
    const rep = repeatStats(report({ reminders: [m(true), m(false), m(null)] }));
    expect([rep.measured45, rep.reordered45, rep.notDue45, rep.ratePct]).toEqual([2, 1, 1, null]);
  });
});

describe("pilot results page", () => {
  it("shows the cost on the net price, and unknown where nothing was observed", async () => {
    signIn();
    render(<PilotRoot Router={at(paths.results(OID))} repository={createPilotRepository()} server={fakeServer({ results: results() })} />);
    expect((await screen.findByTestId("cost-per-valid")).textContent).toBe("US$559");
    expect(screen.getByText("Sample record")).toBeTruthy();
    expect(screen.getByText("Unknown, not reported")).toBeTruthy();
    expect(screen.getByText("Not measured")).toBeTruthy();
    expect(screen.getByText("Not recorded")).toBeTruthy();
    expect(screen.getByText(/US\$559 paid after refunds, divided by 1 valid request\./)).toBeTruthy();
  });
  it("says No valid requests instead of a zero cost", async () => {
    signIn();
    render(<PilotRoot Router={at(paths.results(OID))} repository={createPilotRepository()} server={fakeServer({ results: results({ paid: { ...results().paid, valid: 0, unreviewed: 1 }, refunds_pending_cents: 4000, refunds_settled_cents: 0, net_cents: 59900 }) })} />);
    expect((await screen.findByTestId("cost-per-valid")).textContent).toBe("No valid requests");
    expect(screen.queryByText("US$0")).toBeNull();
    expect(screen.getByText(/1 request has not been checked yet/)).toBeTruthy();
    expect(screen.getByText(/A refund of US\$40 is due and not settled yet/)).toBeTruthy();
  });
  it("does not invent delivery for an ad that never ran", async () => {
    signIn();
    render(<PilotRoot Router={at(paths.results(OID))} repository={createPilotRepository()} server={fakeServer({ results: results({ delivery_started_at: null, delivery_ended_at: null, spend_cents: null, landing_visits: null, active_seconds: 0 }) })} />);
    expect(await screen.findByText("The ad has not run")).toBeTruthy();
    expect(screen.getAllByText("None, the ad has not run").length).toBe(3);
  });
  it("starts a reorder with the business only: no photo, no permission, no payment", async () => {
    signIn();
    const repo = createPilotRepository();
    const server = fakeServer({ results: results() });
    await server.createBusiness("Test Roofing", "roofing", "greater-phoenix", []);
    render(<PilotRoot Router={at(paths.results(OID))} repository={repo} server={server} />);
    fireEvent.click(await screen.findByRole("button", { name: "Promote another project" }));
    await screen.findByRole("heading", { name: "Preview my project" });
    const d = await repo.getDraft();
    expect([d?.businessName, d?.trade, d?.metro, d?.photoId, d?.projectType, d?.serverProjectId]).toEqual(["Test Roofing", "roofing", "greater-phoenix", null, "", undefined]);
    expect(server.state.orders).toEqual([]);
    expect(server.state.pays).toBe(0);
  });
  it("sends a visitor with no session away", async () => {
    render(<PilotRoot Router={at(paths.results(OID))} repository={createPilotRepository()} server={fakeServer({ results: results() })} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Turn your last job into your next ad." })).toBeTruthy();
  });
});

describe("pilot report page", () => {
  it("keeps test records out of the live view", async () => {
    render(<PilotRoot Router={at(paths.report())} repository={createPilotRepository()} server={fakeServer({ report: report({ businesses: [biz("cold", [ord()])], costs: EXAMPLES, funnel: { "business:paid": 1 } }), liveReport: report({ scope: "live" }) })} />);
    expect(await screen.findByText(/Test records\. Every payment here was made in the simulator/)).toBeTruthy();
    expect(screen.getAllByText("Includes example costs").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Live records" }));
    expect(await screen.findByRole("heading", { name: "No live records." })).toBeTruthy();
    expect(screen.queryByText("Includes example costs")).toBeNull();
  });
  it("reads Unknown until costs are entered, and shows the worked example", async () => {
    render(<PilotRoot Router={at(paths.report())} repository={createPilotRepository()} server={fakeServer({ report: report({ businesses: [biz("cold", [ord()])] }) })} />);
    expect((await screen.findByTestId("scenario-left")).textContent).toBe("US$121.04");
    expect(screen.getByTestId("buyer-allowable").textContent).toBe("US$108");
    expect(screen.getAllByText("Unknown").length).toBeGreaterThan(3);
    expect(screen.getByText("No costs entered.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Fully loaded CAC, US$"), { target: { value: "120" } });
    await waitFor(() => expect(screen.getByTestId("scenario-left").textContent).toBe("US$76.04"));
    expect(screen.getAllByText("Does not pass").length).toBe(2);
  });
  it("enters a cost in whole cents for one cohort and one kind", async () => {
    const server = fakeServer({ report: report() });
    render(<PilotRoot Router={at(paths.report())} repository={createPilotRepository()} server={server} />);
    fireEvent.change(await screen.findByLabelText("Amount, US$"), { target: { value: "45.50" } });
    fireEvent.click(screen.getByRole("button", { name: "Add cost" }));
    await waitFor(() => expect(server.state.reportActs).toEqual(["cost_add:cold:contractor_traffic:4550"]));
  });
});

describe("pilot step tracking", () => {
  it("reads a contractor's source from a fixed list only", () => {
    expect([businessSource("ad"), businessSource("referral"), businessSource(null), businessSource("sam@example.com")]).toEqual(["ad", "referral", "organic", "organic"]);
  });
  it("counts a landing with a fixed source and nothing typed", async () => {
    const server = fakeServer();
    render(<PilotRoot Router={at(`${paths.roofersPhoenix()}?src=ad`)} repository={createPilotRepository()} server={server} />);
    await screen.findByRole("heading", { level: 1 });
    await waitFor(() => expect(server.state.events).toEqual(["business:landing:ad:"]));
  });
});

describe("pilot step 4 schema", () => {
  const sql = readFileSync("db/pilot/step4.sql", "utf8");
  it("only adds pilot_ objects and locks every new table", () => {
    const tables = [...sql.matchAll(/CREATE TABLE public\.(\w+)/g)].map((m) => m[1]);
    expect(tables).toEqual(["pilot_events", "pilot_reminders", "pilot_cost_entries"]);
    for (const t of tables) {
      expect(sql).toContain(`ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;`);
      expect(sql).toContain(`REVOKE ALL ON public.${t} FROM PUBLIC, anon, authenticated;`);
    }
    expect(sql).not.toMatch(/CREATE POLICY|DROP TABLE|DROP COLUMN|pg_net|pg_cron/);
    for (const m of sql.matchAll(/(?:ALTER TABLE|CREATE TRIGGER \w+ AFTER [A-Z ]+ ON) public\.(\w+)/g)) expect(m[1].startsWith("pilot_"), m[1]).toBe(true);
  });
  it("cannot store a sent reminder, a non-test step or typed text in a step", () => {
    expect(sql).toContain("sent boolean NOT NULL DEFAULT false CHECK (NOT sent)");
    expect(sql).toContain("test boolean NOT NULL DEFAULT true CHECK (test)");
    expect(sql).toMatch(/exit_reason text CHECK \(exit_reason IN \('price', 'own_ads', 'low_confidence', 'no_usable_job', 'permission_friction'\)\)/);
    expect(sql).not.toMatch(/pilot_events \([^)]*(name_text|contact|email|phone)/);
  });
});
