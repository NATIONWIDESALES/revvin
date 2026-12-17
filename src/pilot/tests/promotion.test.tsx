import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import PilotRoot from "@/pilot/app";
import { paths } from "@/pilot/config";
import { OFFERS } from "@/pilot/data/offers";
import { createPilotRepository } from "@/pilot/data/repository";
import type { OrderState, OrderView, PromotionReview } from "@/pilot/data/server";
import { FIXTURES, setSession } from "@/pilot/data/session";
import { activeDaysText, ORDER_STATES } from "@/pilot/data/share";
import { nextStep } from "@/pilot/pages/PromoTest";
import { checkText } from "@/pilot/pages/Review";
import { fakeServer } from "./fakeServer";

const at = (path: string) => (({ children }: { children?: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>) as never;
const PID = "22222222-2222-4222-8222-222222222222";
const OID = "11111111-1111-4111-8111-111111111111";
const OFFER = { id: "B", version: 1, total_cents: 59900, media_cents: 35000, fee_cents: 24900, currency: "USD" as const, active_days: 7, area_label: "Greater Phoenix" };
const KEYS = ["business", "rights", "version", "service_area", "creative", "delivery", "budget", "attribution", "single_order"] as const;
const review = (patch: Partial<PromotionReview> = {}, failing: string[] = []): PromotionReview => ({
  project_id: PID, slug: "tile-roof-abc123", offer: OFFER, checks: KEYS.map((key) => ({ key, ok: !failing.includes(key) })), eligible: failing.length === 0, sponsor: "Test Roofing", destination: "/pilot/work/tile-roof-abc123?src=sponsored", project_type: "Tile roof repair",
  creative: { headline: "Tile roof repair in North Phoenix", body: "We replaced the underlayment.", asset_id: "a1", asset_sha: "x", version_id: "v", slug: "tile-roof-abc123", business: "Test Roofing" }, order: null, ...patch });
const order = (state: OrderState, patch: Partial<OrderView> = {}): OrderView => ({
  id: OID, project_id: PID, state, pending_action: null, stop_reason: null, offer_id: "B", offer_version: 1, total_cents: 59900, media_cents: 35000, fee_cents: 24900, currency: "USD", active_days: 7, area_label: "Greater Phoenix",
  sponsor: "Test Roofing", destination: "/pilot/work/x?src=sponsored", creative: review().creative!, created_at: "2026-12-17T10:00:00Z", paid_at: null, launched_at: null, ended_at: null, active_seconds: 0, reconciliation: null,
  payment: { status: "pending", amount_cents: 59900, attempts: 1, charges: 0 }, campaign: null, refunds: [], alerts: [], events: [], calls: null, ...patch });
const signIn = () => setSession({ token: "tok", business: { id: "b1", slug: "test-roofing", name: "Test Roofing" } });

beforeAll(() => { window.scrollTo = (() => undefined) as never; });
beforeEach(() => { setSession(null); });

describe("pilot offer catalogue", () => {
  const sql = readFileSync("db/pilot/step3.sql", "utf8");
  it("stores B as the default at $599 and A as an internal fixture at $399, each ad budget plus fee, matching what visitors are shown", () => {
    const rows = [...sql.matchAll(/\('([AB])', 1, (\d+), (\d+), (\d+), 'USD', 7, 'roofing', 'greater-phoenix', 'Greater Phoenix', (true|false), (true|false)\)/g)].map((m) => ({ id: m[1], total: +m[2], media: +m[3], fee: +m[4], isDefault: m[5] === "true", internal: m[6] === "true" }));
    expect(rows).toEqual([{ id: "B", total: 59900, media: 35000, fee: 24900, isDefault: true, internal: false }, { id: "A", total: 39900, media: 24500, fee: 15400, isDefault: false, internal: true }]);
    for (const r of rows) {
      expect(r.media + r.fee).toBe(r.total);
      expect([OFFERS[r.id as "A" | "B"].priceCents, OFFERS[r.id as "A" | "B"].adsCents, OFFERS[r.id as "A" | "B"].feeCents]).toEqual([r.total, r.media, r.fee]);
    }
    expect(sql).toMatch(/CHECK \(media_cents \+ fee_cents = total_cents\)/);
  });
  it("only adds pilot_ objects, locks every new table and has no recurring or commission logic", () => {
    const tables = [...sql.matchAll(/CREATE TABLE public\.(\w+)/g)].map((m) => m[1]);
    expect(tables.length).toBe(13);
    for (const t of tables) {
      expect(t.startsWith("pilot_"), t).toBe(true);
      expect(sql, t).toContain(`ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;`);
      expect(sql, t).toContain(`REVOKE ALL ON public.${t} FROM PUBLIC, anon, authenticated;`);
    }
    for (const m of sql.matchAll(/CREATE (?:OR REPLACE )?FUNCTION public\.(\w+)/g)) expect(m[1].startsWith("pilot_"), m[1]).toBe(true);
    for (const m of sql.matchAll(/ALTER TABLE public\.(\w+)/g)) expect(m[1].startsWith("pilot_"), m[1]).toBe(true);
    expect(sql).not.toMatch(/CREATE POLICY|TRUNCATE|auth\.users|storage\.|commission|subscription|recurring|top_up|pilot-fixture/i);
    expect(sql).not.toMatch(/INSERT INTO public\.pilot_(settings|actors|ad_account)/);
  });
  it("matches the recorded migrations", () => {
    for (const [src, mig] of [["step3", "0091_pilot_step3_orders"], ["step3_fix1", "0092_pilot_step3_fix1"], ["step3_fix2", "0093_pilot_step3_fix2"]]) {
      expect(readFileSync(`drizzle/migrations/${mig}.sql`, "utf8").trim(), mig).toBe(readFileSync(`db/pilot/${src}.sql`, "utf8").trim());
    }
  });
  it("names every order state and never words a request as done", () => {
    const states: OrderState[] = ["draft", "awaiting_rights", "eligible", "payment_pending", "paid", "in_review", "rejected", "scheduled", "delivering", "pause_requested", "paused", "completed", "stopped", "reconciled"];
    for (const s of states) { expect(ORDER_STATES[s], s).toBeTruthy(); expect(sql).toContain(`'${s}'`); }
    expect(ORDER_STATES.pause_requested).toMatch(/requested/);
    expect(ORDER_STATES.payment_pending).toMatch(/not confirmed/);
    expect(activeDaysText(86400 * 9, 7)).toBe("7.0 of 7 active days");
  });
});

describe("pilot promotion wording", () => {
  it("explains each failed check and treats unknown delivery as closed", () => {
    expect(checkText({ key: "delivery", ok: false, code: "unknown" })).toMatch(/Checkout stays closed/);
    expect(checkText({ key: "attribution", ok: false })).toMatch(/manual review before checkout/);
    expect(checkText({ key: "rights", ok: true })).toBe("Property owner approved paid advertising");
  });
  it("walks the clean path in order and never pays or launches twice by itself", () => {
    expect(nextStep(null)?.label).toBe("Confirm and start checkout");
    expect(nextStep(order("payment_pending"))?.label).toBe("Complete the test payment");
    expect(nextStep(order("payment_pending", { payment: { status: "processing", amount_cents: 59900, attempts: 1, charges: 1 } }))?.who).toMatch(/processor/);
    expect(nextStep(order("paid"))?.who).toBe("Operator");
    expect(nextStep(order("pause_requested", { pending_action: "stop" }))?.label).toBe("Confirm the stop");
    expect(nextStep(order("stopped", { payment: { status: "succeeded", amount_cents: 59900, attempts: 1, charges: 1 }, refunds: [{ id: "r", kind: "partial_delivery", amount_cents: 100, media_part_cents: 60, fee_part_cents: 40, status: "submitted", due_at: "", submitted_at: "", settled_at: null }] }))?.label).toBe("Confirm the refund settled");
  });
  it("keeps the tester and operator fixtures apart from owners", () => {
    expect(new Set([FIXTURES.tester, FIXTURES.operator, ...FIXTURES.owners.map((o) => o.token)]).size).toBe(4);
  });
});

describe("pilot promotion screens", () => {
  it("shows the server's whole price, sponsor, example coverage and terms, and needs one explicit confirmation", async () => {
    signIn();
    const server = fakeServer({ review: review() });
    render(<PilotRoot Router={at(paths.review(PID))} repository={createPilotRepository()} server={server} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Review your promotion" })).toBeInTheDocument();
    expect(screen.getByText("Proposed sponsor: Test Roofing")).toBeInTheDocument();
    const offer = screen.getByTestId("offer");
    for (const t of ["US$599", "US$350", "US$249", "7 days", "once, in US dollars"]) expect(offer).toHaveTextContent(t);
    expect(screen.getByText("Example coverage")).toBeInTheDocument();
    expect(screen.getByText("Illustration only. No ads run here.")).toBeInTheDocument();
    expect(screen.getByText(/No promised leads or jobs/)).toBeInTheDocument();
    expect(screen.getByText(/not launched within five business days/)).toBeInTheDocument();
    expect(screen.getByText(/A stop counts as done only when the ad provider confirms it/)).toBeInTheDocument();
    const go = screen.getByRole("button", { name: "Continue to test checkout" });
    expect(go).toBeDisabled();
    expect(server.state.orders).toHaveLength(0);
    fireEvent.click(screen.getByRole("checkbox", { name: /I want one promotion for this project at US\$599/ }));
    fireEvent.click(go);
    await waitFor(() => expect(server.state.orders).toHaveLength(1));
    expect(server.state.orders[0]).toMatchObject({ confirm: true, offer: "B", total: 59900 });
    expect(server.state.pays).toBe(0);
  });
  it("lets a visitor tap an area marker on the coverage illustration", async () => {
    signIn();
    render(<PilotRoot Router={at(paths.review(PID))} repository={createPilotRepository()} server={fakeServer({ review: review() })} />);
    expect(await screen.findByText(/The general area of this project/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mesa" }));
    expect(screen.getByText("Mostly tile and shingle roofs.")).toBeInTheDocument();
    expect(screen.getByText(/The area is approximate and no number of people is promised/)).toBeInTheDocument();
  });
  it("keeps checkout closed while any check fails", async () => {
    signIn();
    const server = fakeServer({ review: review({ creative: null }, ["rights", "attribution"]) });
    render(<PilotRoot Router={at(paths.review(PID))} repository={createPilotRepository()} server={server} />);
    expect(await screen.findByText("Checkout is closed until every check passes. The free page works without it.")).toBeInTheDocument();
    expect(screen.getByText(/A partner referral on this account needs a manual review before checkout/)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /I want one promotion/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Continue to test checkout" })).toBeDisabled();
  });
  it("does not pay when the checkout page loads, only on the button, and labels the simulator", async () => {
    signIn();
    const server = fakeServer({ order: order("payment_pending") });
    render(<PilotRoot Router={at(paths.checkout(OID))} repository={createPilotRepository()} server={server} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Test checkout" })).toBeInTheDocument();
    expect(screen.getByText(/No card is asked for, no money moves and no ad is submitted/)).toBeInTheDocument();
    expect(server.state.pays).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Complete test payment of US$599" }));
    await waitFor(() => expect(server.state.pays).toBe(1));
  });
  it("does not call an unconfirmed payment paid, even when arriving from checkout", async () => {
    signIn();
    const server = fakeServer({ order: order("payment_pending", { payment: { status: "processing", amount_cents: 59900, attempts: 1, charges: 1 } }) });
    render(<PilotRoot Router={at(`${paths.order(OID)}?paid=1&status=success`)} repository={createPilotRepository()} server={server} />);
    expect(await screen.findByText("Payment not confirmed")).toBeInTheDocument();
    expect(screen.getByText(/It is not confirmed yet, so this is not treated as paid/)).toBeInTheDocument();
    expect(screen.queryByText(/Paid in the simulator/)).toBeNull();
  });
  it("words a requested stop and an unsettled refund as not done", async () => {
    signIn();
    const server = fakeServer({ order: order("pause_requested", { pending_action: "stop", campaign: { spend_cents: 0, spend_confirmed_at: null, landing_visits: 0, requests: 0 },
      refunds: [{ id: "r", kind: "partial_delivery", amount_cents: 42786, media_part_cents: 25000, fee_part_cents: 17786, status: "submitted", due_at: "2026-12-17T10:00:00Z", submitted_at: "2026-12-17T11:00:00Z", settled_at: null }] }) });
    render(<PilotRoot Router={at(paths.order(OID))} repository={createPilotRepository()} server={server} />);
    expect(await screen.findByText(/It is not stopped until the ad provider confirms. The ad may still be showing/)).toBeInTheDocument();
    expect(screen.getByText(/Not settled yet/)).toBeInTheDocument();
    expect(screen.getByText("Not confirmed")).toBeInTheDocument();
    expect(screen.queryByText(/^Settled /)).toBeNull();
  });
  it("sends a signed-out visitor away from checkout and order pages", async () => {
    render(<PilotRoot Router={at(paths.checkout(OID))} repository={createPilotRepository()} server={fakeServer({ order: order("payment_pending") })} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Turn your last job into your next ad." })).toBeInTheDocument();
  });
});
