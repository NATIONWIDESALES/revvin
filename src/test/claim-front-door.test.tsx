import fs from "node:fs";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), track: vi.fn(), hold: vi.fn() }));
vi.mock("@/lib/supabaseLazy", () => ({ loadSupabase: async () => ({ rpc: mocks.rpc }) }));
vi.mock("@/lib/track", async (original) => ({ ...await original<typeof import("@/lib/track")>(), track: mocks.track }));
vi.mock("@/components/SEOHead", () => ({ default: () => null }));
vi.mock("@/lib/directory", async (original) => ({ ...await original<typeof import("@/lib/directory")>(), holdRequest: mocks.hold }));
import Claim from "@/pages/Claim";
import { HeldRequest } from "@/components/profile/HeldRequest";
import { FUNNEL_EVENTS } from "@/lib/track";
import { analyticsContext, analyticsEventAllowed } from "@/lib/analyticsPrivacy";

const NEW_EVENTS = ["claim_page_viewed", "claim_search", "claim_result_clicked", "claim_add_clicked", "listing_quote_held", "listing_recommend_clicked"];
const MARKETPLACE = ["listing_interest_clicked", "listing_interest_email", "earn_alert_signup", "quote_broadcast_sent", "quote_broadcast_saved"];

function Where() { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; }
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
beforeEach(() => { mocks.rpc.mockReset(); mocks.track.mockReset(); mocks.hold.mockReset(); });
afterEach(cleanup);

describe("claim front door tracking", () => {
  it.each([...NEW_EVENTS, ...MARKETPLACE])("%s is in the client lists and the database accepted-events list", (ev) => {
    expect(FUNNEL_EVENTS as readonly string[]).toContain(ev);
    expect(analyticsEventAllowed(ev, { path: "/claim", traffic: "marketing" })).toBe(true);
    const sql = fs.readFileSync("drizzle/migrations/0077_funnel_events_claim_and_marketplace.sql", "utf8");
    expect(sql).toContain(`'${ev}'`);
  });
  it("records /claim with prefill keys but still drops unknown keys and prefill keys elsewhere", () => {
    expect(analyticsContext("https://revvin.co/claim?q=Smith&city=Austin&utm_source=fb", "anonymous")).toEqual({ path: "/claim", traffic: "marketing" });
    expect(analyticsContext("https://revvin.co/claim?token=abc", "anonymous")).toBeNull();
    expect(analyticsContext("https://revvin.co/?q=Smith", "anonymous")).toBeNull();
  });
});

describe("/claim page", () => {
  it("prefills from the URL, runs the search, and sends an unmatched name to signup with city", async () => {
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    render(<MemoryRouter initialEntries={["/claim?q=Smith%20Plumbing&city=Austin"]}><Routes><Route path="/claim" element={<Claim />} /><Route path="/signup" element={<Where />} /></Routes></MemoryRouter>);
    expect(mocks.track).toHaveBeenCalledWith("claim_page_viewed");
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("fn_directory_find", { p_name: "Smith Plumbing", p_city: "Austin", p_limit: 6 }));
    expect(mocks.track).toHaveBeenCalledWith("claim_search");
    expect(mocks.track.mock.calls.find((c) => c[0] === "claim_search")?.[1]).toBeUndefined();
    fireEvent.click(await screen.findByTestId("find-add"));
    const where = screen.getByTestId("where").textContent!;
    expect(where).toContain("name=Smith+Plumbing");
    expect(where).toContain("city=Austin");
    expect(mocks.track).toHaveBeenCalledWith("claim_add_clicked");
  });
});

describe("held request on an unclaimed listing", () => {
  it("holds a quote with consent, then offers the nearby broadcast with the same contact", async () => {
    mocks.hold.mockResolvedValue(true);
    const onBroadcast = vi.fn();
    render(<MemoryRouter><HeldRequest slug="acme" name="Acme Tree" canBroadcast onBroadcast={onBroadcast} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Request a quote" }));
    expect(screen.getByText(/has not claimed its profile yet\. We will hold your request/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Ann" } });
    fireEvent.change(screen.getByLabelText("Your email"), { target: { value: "ann@example.com" } });
    fireEvent.change(screen.getByLabelText("What do you need done?"), { target: { value: "Remove a stump" } });
    const send = screen.getByRole("button", { name: "Send request" }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(send);
    await waitFor(() => expect(mocks.hold).toHaveBeenCalledWith("acme", "quote", expect.objectContaining({ name: "Ann", email: "ann@example.com", message: "Remove a stump" })));
    expect(mocks.track).toHaveBeenCalledWith("listing_quote_held");
    fireEvent.click(await screen.findByTestId("held-broadcast"));
    expect(onBroadcast).toHaveBeenCalledWith({ name: "Ann", email: "ann@example.com", phone: "", message: "Remove a stump" });
  });
  it("tracks the recommend tap with no personal data", () => {
    render(<MemoryRouter><HeldRequest slug="acme" name="Acme" canBroadcast={false} onBroadcast={() => {}} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "I'd recommend this business" }));
    expect(mocks.track).toHaveBeenCalledWith("listing_recommend_clicked");
  });
});
