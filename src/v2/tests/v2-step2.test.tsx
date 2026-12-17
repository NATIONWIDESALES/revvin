import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import {
  SEED, createLocalRepository, PRODUCTS, PLANS, PRODUCT_IDS, PLAN_IDS, CURRENCIES, BOOST_TERMS, formatMoney, quoteFor, splitLine, currencyForRegion,
  canTransition, nextStatuses, transition, timeline, isActive, addDays, OrderTransitionError, summarize, needsOutcomes, validateOutcomes, dayOf,
  templateWriter, draftFromText, validateJob, validateProfile, FormError, STREET_ADDRESS,
  type JobInput, type Order, type OrderStatus, type ProfileInput,
} from "@/v2/data";
import V2Root from "@/v2/app";

const fixedNow = () => new Date("2026-12-17T12:00:00Z");
let n = 0;
const repo = () => createLocalRepository(SEED, { now: fixedNow, code: () => `T${String(++n).padStart(5, "0")}` });
const photo = { src: "/sample.jpg", alt: "A patio" };
const job: JobInput = { serviceSlug: "paver-patios", citySlug: "maple-ridge", title: "Paver patio behind a split level", done: "We dug out the lawn and laid a herringbone patio.", size: "420 sq ft", days: "4", stayed: "The cedar hedge.", photos: [photo] };
const profile: ProfileInput = { name: "Test Paving", tradeSlugs: ["hardscaping-paving"], citySlug: "maple-ridge", otherCitySlugs: ["langley"], phone: "604-555-0100", email: "owner@test.example", initials: "TP", logo: "", about: "" };
const usProfile: ProfileInput = { ...profile, citySlug: "phoenix", otherCitySlugs: [], phone: "602-555-0100" };
const known = { services: SEED.services.map((s) => s.slug), cities: SEED.cities.map((c) => c.slug), trades: SEED.trades.map((t) => t.slug) };
const confirm = (projectId: string, confirmationId = "conf-1", productId = "boost") => ({ projectId, productId, confirmationId, ownsPhotos: true, homeownerAgreed: true });
const STATUSES: OrderStatus[] = ["draft", "paid", "in_review", "live", "paused", "completed", "refunded"];

async function withJob(p = profile) {
  const r = repo();
  await r.createAccount(p);
  const project = await r.saveOwnProject(job, { visibility: "draft" });
  return { r, project };
}

describe("REVVIN 2.0 pricing math", () => {
  it("charges exactly what the owner set, in whole cents", () => {
    expect(PRODUCTS.boost.price.USD).toEqual({ totalCents: 59900, adsCents: 35000, feeCents: 24900 });
    expect(PRODUCTS["boost-plus"].price.USD).toEqual({ totalCents: 99900, adsCents: 60000, feeCents: 39900 });
    expect(PRODUCTS.boost.price.CAD.totalCents).toBe(79900);
    expect(PRODUCTS["boost-plus"].price.CAD.totalCents).toBe(134900);
    expect(PRODUCTS.boost.days).toBe(7);
    expect(PRODUCTS["boost-plus"].days).toBe(14);
    expect(PRODUCTS["boost-plus"].extras).toEqual(["Short video ad", "Printed job-site sign"]);
    expect(PLANS.free.price.USD.totalCents).toBe(0);
    expect(PLANS.pro.price.USD.totalCents).toBe(7900);
    expect(PLANS.growth.price.USD.totalCents).toBe(119900);
    expect(PLANS.growth.boostsPerMonth).toBe(2);
  });

  it("splits every price into ad money and fee that add up, in both currencies", () => {
    for (const currency of CURRENCIES) {
      for (const id of PRODUCT_IDS) {
        const q = quoteFor(id, currency);
        expect(q.adsCents + q.feeCents, `${id} ${currency}`).toBe(q.totalCents);
        expect(q.adsCents > 0 && q.feeCents > 0).toBe(true);
      }
      for (const id of PLAN_IDS) {
        const s = PLANS[id].price[currency];
        expect(s.adsCents + s.feeCents, `${id} ${currency}`).toBe(s.totalCents);
        for (const v of Object.values(s)) expect(Number.isInteger(v)).toBe(true);
      }
      // Growth's ad money is two Boosts' worth.
      expect(PLANS.growth.price[currency].adsCents).toBe(2 * PRODUCTS.boost.price[currency].adsCents);
    }
  });

  it("formats money the same way everywhere and refuses fractions of a cent", () => {
    expect(formatMoney(59900, "USD")).toBe("US$599");
    expect(formatMoney(134900, "CAD")).toBe("C$1,349");
    expect(formatMoney(27043, "USD")).toBe("US$270.43");
    expect(formatMoney(5, "CAD")).toBe("C$0.05");
    expect(formatMoney(0, "USD")).toBe("US$0");
    expect(() => formatMoney(10.5, "USD")).toThrow();
    expect(splitLine(PRODUCTS.boost.price.USD, "USD")).toBe("US$350 goes to ads. US$249 is REVVIN's fee.");
    expect(splitLine(PLANS.pro.price.USD, "USD")).toContain("US$79 is REVVIN's fee");
  });

  it("prices BC businesses in Canadian dollars and everyone else in US dollars", async () => {
    expect(currencyForRegion("BC")).toBe("CAD");
    expect(currencyForRegion("AZ")).toBe("USD");
    expect(currencyForRegion("TX")).toBe("USD");
    const bc = await withJob();
    const order = await bc.r.startCheckout(confirm(bc.project.id, "c-bc", "boost-plus"));
    expect([order.currency, order.totalCents, order.adsCents + order.feeCents, order.days]).toEqual(["CAD", 134900, 134900, 14]);
    const us = await withJob(usProfile);
    const usOrder = await us.r.startCheckout(confirm(us.project.id, "c-us"));
    expect([usOrder.currency, usOrder.totalCents, usOrder.adsCents, usOrder.feeCents]).toEqual(["USD", 59900, 35000, 24900]);
    expect(usOrder.endDate).toBe(addDays(usOrder.startDate, 6));
    expect(BOOST_TERMS).toEqual(["No contract.", "Unspent ad money is refunded.", "A Boost that never runs is refunded in full.", "No guaranteed leads."]);
  });
});

describe("REVVIN 2.0 order states", () => {
  const ALLOWED: [OrderStatus, OrderStatus][] = [
    ["draft", "paid"], ["paid", "in_review"], ["paid", "refunded"], ["in_review", "live"], ["in_review", "refunded"],
    ["live", "paused"], ["live", "completed"], ["paused", "live"], ["paused", "completed"],
  ];
  const base: Order = { ...SEED.orders![0], status: "draft", events: [{ status: "draft", at: "2026-12-17T12:00:00Z" }], adSpentCents: 0, refundCents: 0, metrics: null, sample: false };
  const at = "2026-12-18T12:00:00Z";
  const walk = (...path: OrderStatus[]) => path.reduce((o, to) => transition(o, to, at), base);

  it("allows exactly the listed moves and nothing else", () => {
    for (const from of STATUSES) for (const to of STATUSES) {
      const ok = ALLOWED.some(([a, b]) => a === from && b === to);
      expect(canTransition(from, to), `${from} to ${to}`).toBe(ok);
    }
    expect(nextStatuses("completed")).toEqual([]);
    expect(nextStatuses("refunded")).toEqual([]);
    expect(() => transition(base, "live", at)).toThrow(OrderTransitionError);
    expect(() => transition(walk("paid", "in_review", "live"), "refunded", at)).toThrow(OrderTransitionError);
    expect(STATUSES.filter(isActive)).toEqual(["paid", "in_review", "live", "paused"]);
  });

  it("refunds in full when a Boost never ran, and only unspent ad money when it did", () => {
    const never = walk("paid", "in_review", "refunded");
    expect([never.refundCents, never.adSpentCents]).toEqual([never.totalCents, 0]);
    const full = walk("paid", "in_review", "live", "completed");
    expect([full.refundCents, full.adSpentCents]).toEqual([0, full.adsCents]);
    const part = transition(walk("paid", "in_review", "live", "paused"), "completed", at, { adSpentCents: 50000 });
    expect(part.refundCents).toBe(part.adsCents - 50000);
    expect(() => transition(walk("paid", "in_review", "live"), "completed", at, { adSpentCents: part.adsCents + 1 })).toThrow();
    expect(() => transition(walk("paid", "in_review", "live"), "completed", at, { adSpentCents: 10.5 })).toThrow();
  });

  it("builds a timeline of what happened and what is still to come", () => {
    expect(timeline(base).map((s) => [s.status, s.state])).toEqual([["draft", "current"], ["paid", "upcoming"], ["in_review", "upcoming"], ["live", "upcoming"], ["completed", "upcoming"]]);
    const paused = timeline(walk("paid", "in_review", "live", "paused"));
    expect(paused.map((s) => s.status)).toEqual(["draft", "paid", "in_review", "live", "paused", "completed"]);
    expect(paused[4].state).toBe("current");
    expect(timeline(walk("paid", "refunded")).every((s) => s.state !== "upcoming")).toBe(true);
  });

  it("moves a real order through the data layer and blocks skipping payment", async () => {
    const { r, project } = await withJob();
    const order = await r.startCheckout(confirm(project.id));
    expect(order.status).toBe("draft");
    await expect(r.advanceOrder(order.id, "live")).rejects.toThrow();
    await expect(r.advanceOrder(order.id, "paid")).rejects.toThrow("only through checkout");
    const paid = await r.payOrder(order.id, "conf-1");
    expect(paid.status).toBe("in_review");
    expect(paid.events.map((e) => e.status)).toEqual(["draft", "paid", "in_review"]);
    expect((await r.getProject(project.slug))?.id).toBe(project.id);
    await r.advanceOrder(order.id, "live");
    expect((await r.getOwnProject(project.id))?.sponsored).toBe(true);
    await r.advanceOrder(order.id, "paused");
    const done = await r.advanceOrder(order.id, "completed");
    expect(done.adSpentCents).toBe(Math.round(done.adsCents * 0.6));
    expect(done.refundCents).toBe(done.adsCents - done.adSpentCents);
    expect(done.simulated).toBe(true);
    await expect(r.advanceOrder(order.id, "live")).rejects.toThrow();
    expect((await r.getOwnProject(project.id))?.sponsored).toBe(false);
  });
});

describe("REVVIN 2.0 double-submit protection", () => {
  it("makes one order per confirmation, however many times it is sent", async () => {
    const { r, project } = await withJob();
    const [a, b, c] = await Promise.all([r.startCheckout(confirm(project.id)), r.startCheckout(confirm(project.id)), r.startCheckout(confirm(project.id))]);
    expect(new Set([a.id, b.id, c.id]).size).toBe(1);
    expect((await r.listOrders()).filter((o) => !o.sample)).toHaveLength(1);
  });

  it("records one payment for a double click and never a second charge", async () => {
    const { r, project } = await withJob();
    const order = await r.startCheckout(confirm(project.id));
    const [one, two] = await Promise.all([r.payOrder(order.id, "conf-1"), r.payOrder(order.id, "conf-1")]);
    expect([one.status, two.status]).toEqual(["in_review", "in_review"]);
    expect(one.events.filter((e) => e.status === "paid")).toHaveLength(1);
    expect((await r.listNotifications()).filter((x) => x.kind === "payment")).toHaveLength(1);
    expect((await r.listOrders()).filter((o) => !o.sample)).toHaveLength(1);
    // The same confirmation after payment returns the paid order. A new one is refused while the Boost is active.
    expect((await r.startCheckout(confirm(project.id))).id).toBe(order.id);
    await expect(r.startCheckout(confirm(project.id, "conf-2"))).rejects.toBeInstanceOf(FormError);
    expect((await r.listOrders()).filter((o) => !o.sample)).toHaveLength(1);
  });

  it("needs both confirmations and the matching confirmation to pay", async () => {
    const { r, project } = await withJob();
    await expect(r.startCheckout({ ...confirm(project.id), ownsPhotos: false })).rejects.toMatchObject({ errors: { ownsPhotos: expect.any(String) } });
    await expect(r.startCheckout({ ...confirm(project.id), homeownerAgreed: false })).rejects.toMatchObject({ errors: { homeownerAgreed: expect.any(String) } });
    await expect(r.startCheckout({ ...confirm(project.id), productId: "mega" })).rejects.toBeInstanceOf(FormError);
    expect((await r.listOrders()).filter((o) => !o.sample)).toHaveLength(0);
    const order = await r.startCheckout(confirm(project.id));
    await expect(r.payOrder(order.id, "someone-else")).rejects.toThrow();
    await expect(r.payOrder(order.id, "")).rejects.toThrow();
    expect((await r.getOrder(order.id))?.status).toBe("draft");
  });

  it("keeps one unpaid order per job when the choice changes, and one job per double-clicked save", async () => {
    const { r, project } = await withJob();
    const first = await r.startCheckout(confirm(project.id, "conf-1", "boost"));
    const second = await r.startCheckout(confirm(project.id, "conf-1", "boost-plus"));
    const third = await r.startCheckout(confirm(project.id, "conf-9", "boost"));
    expect(new Set([first.id, second.id, third.id]).size).toBe(1);
    expect(second.totalCents).toBe(134900);
    expect(third.totalCents).toBe(79900);
    const before = (await r.listOwnProjects()).length;
    const [x, y] = await Promise.all([r.saveOwnProject(job, { clientKey: "k1", visibility: "page" }), r.saveOwnProject(job, { clientKey: "k1", visibility: "page" })]);
    expect(x.id).toBe(y.id);
    expect((await r.listOwnProjects()).length).toBe(before + 1);
  });
});

describe("REVVIN 2.0 results", () => {
  const [good, average, zero, partial] = SEED.orders!;

  it("seeds four finished sample Boosts with different outcomes", () => {
    expect(SEED.orders).toHaveLength(4);
    for (const o of SEED.orders!) {
      expect(o.sample && o.status === "completed").toBe(true);
      expect(o.adsCents + o.feeCents).toBe(o.totalCents);
      expect(o.refundCents).toBe(o.adsCents - o.adSpentCents);
      expect(SEED.projects.find((p) => p.id === o.projectId)?.contractorId).toBe(o.contractorId);
    }
  });

  it("works out cost per valid request on the full price paid", () => {
    expect(summarize(good)).toMatchObject({ paidCents: 134900, validRequests: 7, costPerValidCents: 19271, won: 2 });
    expect(summarize(average)).toMatchObject({ paidCents: 59900, validRequests: 2, costPerValidCents: 29950 });
    const p = summarize(partial);
    expect([p.adSpentCents, p.refundCents, p.paidCents]).toEqual([41230, 18770, 81130]);
    expect(p.costPerValidCents).toBe(Math.round(81130 / 3));
  });

  it("shows no cost at all when there are no valid requests", () => {
    const z = summarize(zero);
    expect([z.requests, z.validRequests, z.costPerValidCents]).toEqual([0, 0, null]);
    expect(summarize({ ...good, metrics: { ...good.metrics!, validRequests: 0 } }).costPerValidCents).toBeNull();
    expect(summarize({ ...good, metrics: null }).costPerValidCents).toBeNull();
  });

  it("stops counting requests for a Boost once its run has ended", async () => {
    let t = Date.parse("2026-12-17T12:00:00Z");
    const r = createLocalRepository(SEED, { now: () => new Date((t += 60_000)), code: () => `U${String(++n).padStart(5, "0")}` });
    await r.createAccount(profile);
    const project = await r.saveOwnProject(job, { visibility: "draft" });
    const ask = { contractorId: "me", projectId: project.id, name: "Sam Example", email: "sam@example.com", phone: "", postalCode: "V2X 1A4", need: "A patio like this one please.", timeframe: "asap", photoCount: 0, consent: true, source: "ad" as const };
    const first = await r.startCheckout(confirm(project.id, "run-1"));
    await r.payOrder(first.id, "run-1");
    await r.advanceOrder(first.id, "live");
    await r.createQuoteRequest(ask);
    await r.advanceOrder(first.id, "completed");
    await r.createQuoteRequest(ask);
    const second = await r.startCheckout(confirm(project.id, "run-2"));
    await r.payOrder(second.id, "run-2");
    await r.createQuoteRequest(ask);
    expect((await r.getOrder(first.id))?.metrics).toMatchObject({ requests: 1, validRequests: 1 });
    expect((await r.getOrder(second.id))?.metrics).toMatchObject({ requests: 1, validRequests: 1 });
  });

  it("asks for estimates and wins from day 7, and checks what is entered", () => {
    const live: Order = { ...good, sample: false, status: "live", startDate: "2026-12-10", outcomes: { estimates: null, won: null } };
    expect(dayOf(live, new Date("2026-12-15T12:00:00Z"))).toBe(6);
    expect(needsOutcomes(live, new Date("2026-12-15T12:00:00Z"))).toBe(false);
    expect(needsOutcomes(live, new Date("2026-12-16T12:00:00Z"))).toBe(true);
    expect(needsOutcomes({ ...live, outcomes: { estimates: 2, won: 0 } }, new Date("2026-12-20T12:00:00Z"))).toBe(false);
    expect(needsOutcomes({ ...live, status: "completed" }, new Date("2026-12-11T12:00:00Z"))).toBe(true);
    expect(needsOutcomes(good, fixedNow())).toBe(false);
    expect(validateOutcomes({ estimates: "3", won: "1" })).toMatchObject({ errors: {}, estimates: 3, won: 1 });
    expect(validateOutcomes({ estimates: "1", won: "2" }).errors.won).toBeTruthy();
    expect(validateOutcomes({ estimates: "-1", won: "x" }).errors).toMatchObject({ estimates: expect.any(String), won: expect.any(String) });
  });

  it("counts requests from the inbox, so a marked-invalid request stops counting", async () => {
    const { r, project } = await withJob();
    const order = await r.startCheckout(confirm(project.id));
    await r.payOrder(order.id, "conf-1");
    await r.advanceOrder(order.id, "live");
    const ask = { contractorId: "me", projectId: project.id, name: "Sam Example", email: "sam@example.com", phone: "", postalCode: "V2X 1A4", need: "A patio like this one please.", timeframe: "asap", photoCount: 0, consent: true };
    const a = await r.createQuoteRequest({ ...ask, source: "ad" });
    await r.createQuoteRequest({ ...ask, source: "ad" });
    await r.createQuoteRequest({ ...ask, source: "project" });
    expect((await r.getOrder(order.id))?.metrics).toMatchObject({ requests: 2, validRequests: 2 });
    await r.setLeadValid(a.id, false);
    const done = await r.advanceOrder(order.id, "completed");
    expect(done.metrics).toMatchObject({ requests: 2, validRequests: 1 });
    expect(summarize(done).costPerValidCents).toBe(done.totalCents);
    await expect(r.saveOutcomes(order.id, { estimates: "1", won: "5" })).rejects.toBeInstanceOf(FormError);
    expect((await r.saveOutcomes(order.id, { estimates: "1", won: "1" })).outcomes).toEqual({ estimates: 1, won: 1 });
    // Only this business sees them, each with an Instant Reply logged and nothing sent.
    expect(await r.listLeads()).toHaveLength(3);
    const log = await r.listNotifications();
    expect(log.filter((x) => x.kind === "instant-reply")).toHaveLength(3);
    expect(log.find((x) => x.kind === "instant-reply")?.body).toContain("Hi Sam, this is Test Paving.");
    expect(log.every((x) => x.delivered === false)).toBe(true);
    await r.setLeadStage(a.id, "estimate-booked");
    expect((await r.listLeads()).find((l) => l.id === a.id)?.stage).toBe("estimate-booked");
    await expect(r.setLeadStage(a.id, "nope")).rejects.toThrow();
  });
});

describe("REVVIN 2.0 jobs, copy and accounts", () => {
  it("drafts ad copy from the facts and leaves out what was not given", () => {
    const copy = templateWriter({ businessName: "Test Paving", title: "Paver patio behind a split level", singular: "paver patio", cityName: "Maple Ridge", cityLabel: "Maple Ridge, BC", size: "420 sq ft", days: 4 });
    expect(copy.primary).toBe("A 420 sq ft paver patio in Maple Ridge, finished in 4 days. Work by Test Paving.");
    expect(copy.meta).toEqual(["420 sq ft", "4 days", "Maple Ridge, BC"]);
    expect(copy.cta).toBe("Get a quote");
    const bare = templateWriter({ businessName: "", title: "", singular: "exterior repaint", cityName: "Mesa", cityLabel: "Mesa, AZ" });
    expect(bare.primary).toBe("An exterior repaint in Mesa, just finished. Work by Your business.");
    expect(bare.headline).toBe("Exterior repaint in Mesa");
    expect(`${copy.primary}${bare.primary}`).not.toMatch(/guarantee|\u2014|unlock|supercharge/i);
  });

  it("validates a job and refuses street addresses", () => {
    expect(validateJob(job, known)).toEqual({});
    expect(Object.keys(validateJob({ ...job, serviceSlug: "", citySlug: "x", title: "", done: "short", days: "0", photos: [] }, known)).sort()).toEqual(["citySlug", "days", "done", "photos", "serviceSlug", "title"]);
    expect(validateJob({ ...job, done: "New patio at 1234 Maple Crest Drive for a family." }, known).done).toMatch(/street address/);
    expect(validateJob({ ...job, photos: Array(5).fill(photo) }, known).photos).toBeTruthy();
    expect(STREET_ADDRESS.test("420 sq ft patio finished in 4 days")).toBe(false);
    expect(Object.keys(validateProfile({ ...profile, name: "", tradeSlugs: [], phone: "12", email: "x", initials: "" }, known)).sort()).toEqual(["email", "initials", "name", "phone", "tradeSlugs"]);
  });

  it("turns a texted line into a draft and marks what is missing", async () => {
    const ctx = { services: SEED.services, cities: SEED.cities, fallbackService: "fences", fallbackCity: "langley" };
    expect(draftFromText("Paver patio in Maple Ridge, 420 sq ft, 4 days", [photo], ctx)).toMatchObject({ serviceSlug: "paver-patios", citySlug: "maple-ridge", size: "420 sq ft", days: "4", title: "Paver patio in Maple Ridge" });
    expect(draftFromText("done today", [], ctx)).toMatchObject({ serviceSlug: "fences", citySlug: "langley", days: "", size: "" });
    const r = repo();
    await r.createAccount(profile);
    const draft = await r.createJobDropDraft("new roof", [photo]);
    expect([draft.visibility, draft.origin]).toEqual(["draft", "jobdrop"]);
    await expect(r.setProjectVisibility(draft.id, "page")).rejects.toThrow();
    await expect(r.startCheckout(confirm(draft.id))).rejects.toBeInstanceOf(FormError);
    expect((await r.listNotifications()).some((x) => x.kind === "sms")).toBe(true);
  });

  it("carries a preview-tool draft into the new business and keeps drafts off public pages", async () => {
    const r = repo();
    await expect(r.saveOwnProject(job, { visibility: "page" })).rejects.toThrow();
    await r.saveDraft({ businessName: "Test Paving", job, intent: "boost" });
    const { account, carried, intent } = await r.createAccount(profile);
    expect([intent, carried?.visibility, carried?.sample, carried?.contractorId]).toEqual(["boost", "draft", false, "me"]);
    expect(account).toMatchObject({ plan: "free", currency: "CAD" });
    expect(await r.getDraft()).toBeNull();
    expect((await r.createAccount({ ...profile, name: "Other" })).account.contractor.name).toBe("Test Paving");
    expect(await r.getProject(carried!.slug)).toBeNull();
    expect(await r.listProjects({ contractorId: "me" })).toHaveLength(0);
    await r.setProjectVisibility(carried!.id, "page");
    expect(await r.listProjects({ contractorId: "me" })).toHaveLength(1);
    expect((await r.getContractor(account.contractor.slug))?.sample).toBe(false);
    expect((await r.setPlan("growth")).plan).toBe("growth");
    await expect(r.setPlan("platinum")).rejects.toThrow();
    await expect(r.setInstantReply({ enabled: true, text: "hi" })).rejects.toBeInstanceOf(FormError);
  });
});

describe("REVVIN 2.0 contractor pages", () => {
  const at = (path: string, r = repo()) => {
    const Router = ({ children }: { children?: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;
    return { r, ...render(<V2Root Router={Router as never} repository={r} />) };
  };

  it("shows the contractor home with its headline, one main action and honest terms", async () => {
    at("/v2/pros");
    expect(await screen.findByRole("heading", { level: 1, name: "Your best job, in front of the whole neighbourhood." })).toBeInTheDocument();
    expect(screen.getByText("REVVIN turns your finished jobs into ads on our Facebook and Instagram. Every request goes to you, and only you.")).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: "See your job as an ad, free" })) expect(link).toHaveAttribute("href", "/v2/pros/try");
    for (const title of ["Every request is yours", "Your real work is the ad", "Done in 10 minutes", "One price, no contract", "You see what you got", "The work keeps working"]) expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.getByText(BOOST_TERMS.join(" "))).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Shared-lead sites" })).toBeInTheDocument();
    expect(await screen.findByText("Sample ad")).toBeInTheDocument();
  });

  it("switches the price list between US and Canadian dollars with the split on every paid line", async () => {
    at("/v2/pricing");
    expect(await screen.findByRole("heading", { level: 2, name: "Boost Plus" })).toBeInTheDocument();
    for (const text of ["US$599", "US$999", "US$79", "US$1,199", "US$350 goes to ads. US$249 is REVVIN's fee.", "US$600 goes to ads. US$399 is REVVIN's fee."]) expect(screen.getByText(text)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Canadian dollars" }));
    for (const text of ["C$799", "C$1,349"]) expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryByText("US$599")).toBeNull();
    for (const term of BOOST_TERMS) expect(screen.getByText(term)).toBeInTheDocument();
  });

  it("redraws the ad as the facts are typed and sends a new business to setup", async () => {
    at("/v2/pros/try");
    fireEvent.change(await screen.findByLabelText("Business name"), { target: { value: "Test Paving" } });
    fireEvent.change(screen.getByLabelText("Kind of job"), { target: { value: "paver-patios" } });
    fireEvent.change(screen.getByLabelText("City"), { target: { value: "maple-ridge" } });
    const feed = screen.getByRole("group", { name: "Feed ad preview" });
    expect(within(feed).getByText("A paver patio in Maple Ridge, just finished. Work by Test Paving.")).toBeInTheDocument();
    expect(within(feed).getByText("Sponsored")).toBeInTheDocument();
    expect(within(feed).getByText("Get a quote")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Days on site"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText(/^Size/), { target: { value: "420 sq ft" } });
    expect(within(feed).getByText("A 420 sq ft paver patio in Maple Ridge, finished in 4 days. Work by Test Paving.")).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Project page preview" })).getByText("Request a quote from Test Paving")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Boost this job" }));
    expect(await screen.findByText("Add at least one photo of the finished job.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Use sample photos instead" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Use sample photos instead" }));
    fireEvent.change(screen.getByLabelText("What was done"), { target: { value: "We laid a herringbone patio over a new base." } });
    fireEvent.click(screen.getByRole("button", { name: "Boost this job" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Set up your business." })).toBeInTheDocument();
    expect((screen.getByLabelText("Business name") as HTMLInputElement).value).toBe("Test Paving");
  });

  it("places one order when Pay is clicked twice and shows the exact split", async () => {
    const { r, project } = await withJob(usProfile);
    at(`/v2/pro/boost/${project.id}`, r);
    expect(await screen.findByRole("heading", { level: 1, name: "Boost this job" })).toBeInTheDocument();
    expect(screen.getByText("No contract. Unspent ad money is refunded. A Boost that never runs is refunded in full. No guaranteed leads.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue to test checkout" }));
    expect(await screen.findByText("Confirm you may use these photos.")).toBeInTheDocument();
    expect((await r.listOrders()).filter((o) => !o.sample)).toHaveLength(0);
    fireEvent.click(screen.getByRole("checkbox", { name: "I own these photos or have permission to use them" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "The homeowner agreed to this job being shown" }));
    const go = screen.getByRole("button", { name: "Continue to test checkout" });
    fireEvent.click(go); fireEvent.click(go);
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText("US$350")).toBeInTheDocument();
    expect(dialog.getByText("US$249")).toBeInTheDocument();
    const pay = dialog.getByRole("button", { name: "Pay US$599 (test)" });
    fireEvent.click(pay); fireEvent.click(pay);
    expect(await screen.findByText("REVVIN is checking the photos and wording, then the ad platform reviews it.")).toBeInTheDocument();
    const mine = (await r.listOrders()).filter((o) => !o.sample);
    expect(mine).toHaveLength(1);
    expect(mine[0].events.filter((e) => e.status === "paid")).toHaveLength(1);
    expect((await r.listNotifications()).filter((x) => x.kind === "payment")).toHaveLength(1);
  });

  it("never treats an address as proof of payment", async () => {
    const { r, project } = await withJob();
    const order = await r.startCheckout(confirm(project.id));
    at(`/v2/pro/boosts/${order.id}?paid=1&status=live&success=true`, r);
    expect(await screen.findByText("Checkout was started but not paid. Nothing runs until it is.")).toBeInTheDocument();
    expect(screen.getAllByText("Draft, not paid").length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: "See results" })).toBeNull();
    expect((await r.getOrder(order.id))?.status).toBe("draft");
  });

  it("says No valid requests on the zero sample and labels samples", async () => {
    const { r } = await withJob();
    const view = at("/v2/pro/results/sample-3", r);
    expect(await screen.findByText("No valid requests")).toBeInTheDocument();
    expect(screen.getByText("Sample result")).toBeInTheDocument();
    expect(screen.queryByLabelText("Jobs won")).toBeNull();
    view.unmount();
    at("/v2/pro/results/sample-4", r);
    expect(await screen.findByText("US$270.43")).toBeInTheDocument();
    expect(screen.getByText("-US$187.70")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Boost another job" })).toHaveAttribute("href", "/v2/pro");
  });

  it("asks for a business before opening the contractor app", async () => {
    at("/v2/pro/requests");
    expect(await screen.findByRole("heading", { level: 1, name: "Set up a business to look around." })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Use a sample business" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Requests" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add a sample request" }));
    expect(await screen.findByText("Sample request")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Call 604-555-0171" })).toHaveAttribute("href", "tel:6045550171");
    expect(screen.getByRole("link", { name: "Text" })).toHaveAttribute("href", "sms:6045550171");
    fireEvent.change(screen.getByLabelText("Stage"), { target: { value: "estimate-sent" } });
    await waitFor(() => expect((screen.getByLabelText("Stage") as HTMLSelectElement).value).toBe("estimate-sent"));
  });
});
