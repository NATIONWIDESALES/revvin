import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import PilotRoot from "@/pilot/app";
import { paths, shouldMountPilot } from "@/pilot/config";
import { createPilotRepository, memoryStore } from "@/pilot/data/repository";
import { setSession } from "@/pilot/data/session";
import {
  acceptQuote, addRequest, createInvoice, emptyBook, figures, finishJob, formatMoney, hourlyRate, jobPrice, lineCents, parseMoney, parsePercent, parseQty, queues, recordPayment, reopenQuote,
  replaceJob, requestErrors, requestRevision, saveItems, scheduleVisit, sendQuote, siteErrors, stageOf, totals, type Job, type RequestInput,
} from "@/pilot/desk/logic";
import { DEMO_SITE, seedDemo, STARTER_ITEMS } from "@/pilot/desk/seed";
import { DESK_DB, freshDesk } from "@/pilot/desk/store";
import { CITIES, KITS, REGIONS } from "@/pilot/desk/trades";
import { PLANS } from "@/pilot/pages/Pricing";
import { fakeServer } from "./fakeServer";

const NOW = new Date(2026, 11, 18, 10, 0, 0);
const TODAY = "2026-12-18";
const at = (path: string) => (({ children }: { children?: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>) as never;
const open = (path: string, deskStore = memoryStore(), repository = createPilotRepository()) => ({ repository, deskStore, view: render(<PilotRoot Router={at(path)} repository={repository} server={fakeServer()} deskStore={deskStore} />) });
const request = (patch: Partial<RequestInput> = {}): RequestInput => ({ name: "Sam Rivera", phone: "555-0123", email: "", area: "Near the school", service: "Interior painting", details: "Two bedrooms, walls only, same colour.", source: "site", taxBps: 500, ...patch });
const must = <T,>(r: { ok: true; value: T } | { ok: false; error: string }): T => { if (r.ok === false) throw new Error(r.error); return r.value; };

beforeEach(() => { setSession(null); });
beforeAll(() => { URL.createObjectURL = () => "blob:test"; URL.revokeObjectURL = () => undefined; window.scrollTo = (() => undefined) as never; });

describe("business app money", () => {
  it("adds lines, tax and total in whole cents", () => {
    expect(totals(STARTER_ITEMS, 500)).toEqual({ subtotal: 213000, tax: 10650, total: 223650 });
    expect(lineCents({ qty: 240, unitCents: 225 })).toBe(54000);
    expect(lineCents({ qty: 1.15, unitCents: 10010 })).toBe(11512);
    expect(totals([{ id: "a", label: "x", qty: 1, unitCents: 143000 }], 825).tax).toBe(11798);
    expect(formatMoney(223650)).toBe("$2,236.50");
  });
  it("reads dollars, quantities and percents and refuses anything else", () => {
    expect(parseMoney("1,250.5")).toBe(125050); expect(parseMoney("$45")).toBe(4500);
    for (const bad of ["", "-5", "1.234", "abc", "1e3"]) expect(parseMoney(bad), bad).toBeNull();
    expect(parseQty("2.5")).toBe(2.5); expect(parseQty("0")).toBeNull(); expect(parseQty("-1")).toBeNull();
    expect(parsePercent("8.25")).toBe(825); expect(parsePercent("abc")).toBeNull();
  });
});

describe("one job from request to receipt", () => {
  const start = () => { const out = must(addRequest(emptyBook(), request(), NOW)); return { book: out.book, job: out.book.jobs[0] }; };
  it("moves only in order, carries the approved lines to the invoice and takes one payment", () => {
    const { book, job } = start();
    expect(stageOf(job)).toBe("request");
    expect(sendQuote(job, NOW).ok).toBe(false);
    expect(scheduleVisit(job, { date: TODAY, start: "09:00", hours: 2 }, book.jobs, TODAY).ok).toBe(false);
    const priced = must(saveItems(job, STARTER_ITEMS, 500));
    expect(stageOf(priced)).toBe("estimate");
    const sent = must(sendQuote(priced, NOW));
    expect(saveItems(sent, [], 500).ok).toBe(false);
    expect(finishJob(sent, NOW).ok).toBe(false);
    const accepted = must(acceptQuote(sent, NOW));
    expect(acceptQuote(accepted, NOW).ok).toBe(false);
    expect(createInvoice(accepted, 1001, NOW).ok).toBe(false);
    const booked = must(scheduleVisit(accepted, { date: TODAY, start: "13:00", hours: 3 }, book.jobs, TODAY));
    expect(reopenQuote(booked).ok).toBe(false);
    const done = must(finishJob(booked, NOW));
    expect(finishJob(done, NOW).ok).toBe(false);
    expect(recordPayment(done, "Cash", NOW).ok).toBe(false);
    const invoiced = must(createInvoice(done, 1001, NOW));
    expect(invoiced.invoice).toMatchObject({ number: "INV-1001", taxBps: 500 });
    expect(invoiced.invoice!.items).toEqual(STARTER_ITEMS);
    expect(createInvoice(invoiced, 1002, NOW).ok).toBe(false);
    const paid = must(recordPayment(invoiced, "Cash", NOW));
    expect(paid.payment).toMatchObject({ receipt: "R-1001", amountCents: 223650, method: "Cash" });
    const again = recordPayment(paid, "Cash", NOW);
    expect(again.ok === false && again.error).toMatch(/already paid/);
    expect(stageOf(paid)).toBe("paid");
  });
  it("lets the customer ask for a change, and the owner revise and resend", () => {
    const sent = must(sendQuote(must(saveItems(start().job, STARTER_ITEMS, 500)), NOW));
    expect(requestRevision(sent, " ").ok).toBe(false);
    const asked = must(requestRevision(sent, "Leave out the ceilings."));
    expect(stageOf(asked)).toBe("revision");
    const resent = must(sendQuote(must(saveItems(asked, STARTER_ITEMS.slice(0, 3), 500)), NOW));
    expect(resent.quote).toMatchObject({ status: "sent", version: 2 });
  });
  it("refuses a visit in the past, out of hours or overlapping another open job", () => {
    const book = seedDemo(TODAY, NOW);
    const elena = book.jobs.find((j) => j.id === "j3") as Job;
    const tries: [string, string, number, RegExp][] = [["2026-12-17", "09:00", 2, /passed/], [TODAY, "05:00", 2, /between/], [TODAY, "10:00", 2, /overlaps/], [TODAY, "08:00", 1.5, /overlaps/]];
    for (const [date, s, hours, why] of tries) { const out = scheduleVisit(elena, { date, start: s, hours }, book.jobs, TODAY); expect(out.ok === false && out.error, `${date} ${s}`).toMatch(why); }
    expect(scheduleVisit(elena, { date: TODAY, start: "14:00", hours: 2 }, book.jobs, TODAY).ok).toBe(true);
    expect(scheduleVisit(elena, { date: TODAY, start: "07:00", hours: 2 }, book.jobs, TODAY).ok).toBe(true);
  });
  it("keeps a returning customer on one record and never takes a street address", () => {
    const first = must(addRequest(emptyBook(), request(), NOW));
    const second = must(addRequest(first.book, request({ name: "S. Rivera", phone: "(555) 0123", service: "Trim and doors" }), NOW));
    expect(second.book.customers).toHaveLength(1);
    expect(second.book.jobs.map((j) => j.customerId)).toEqual([first.book.customers[0].id, first.book.customers[0].id]);
    expect(requestErrors(request({ area: "4821 E Cactus Rd" })).area).toMatch(/street address/);
    expect(requestErrors(request({ details: "Come to 4821 East Cactus Road any time." })).details).toMatch(/street address/);
    expect(requestErrors(request({ phone: "", email: "" })).contact).toBeTruthy();
    expect(Object.keys(requestErrors(request({ phone: "", email: "sam@example.com" })))).toEqual([]);
  });
});

describe("workspace figures", () => {
  it("come from the same sample jobs the queues show", () => {
    const book = seedDemo(TODAY, NOW);
    const q = queues(book, TODAY);
    expect([q.requests, q.toSend, q.waiting, q.toBook, q.today, q.upcoming, q.toInvoice, q.unpaid, q.paid].map((l) => l.length)).toEqual([1, 0, 1, 1, 1, 1, 1, 1, 1]);
    expect(figures(book)).toEqual({ unpaid: 109725, approved: 693525, waiting: 195930, collected: 675150 });
    const paid = must(recordPayment(book.jobs.find((j) => j.id === "j7") as Job, "Cash", NOW));
    expect(figures(replaceJob(book, paid))).toMatchObject({ unpaid: 0, collected: 784875 });
  });
  it("uses invented people with reserved phone numbers and example addresses only", () => {
    for (const c of seedDemo(TODAY, NOW).customers) { expect(c.phone).toMatch(/^604-555-01\d\d$/); expect(c.email).toMatch(/@example\.com$/); expect(c.sample).toBe(true); }
  });
});

describe("calculators", () => {
  it("prices a job from cost and the margin kept", () => {
    expect(jobPrice({ materialsCents: 45000, hours: 16, hourlyCostCents: 3800, overheadPct: 12, marginPct: 30 })).toEqual({ labour: 60800, overhead: 12696, cost: 118496, price: 169280, profit: 50784, markupPct: 42.9 });
    expect(jobPrice({ materialsCents: 0, hours: 1, hourlyCostCents: 100, overheadPct: 0, marginPct: 95 })).toBeNull();
  });
  it("works an hourly rate back from pay, costs and billable hours", () => {
    expect(hourlyRate({ takeHomeCents: 7000000, costsCents: 2200000, hoursPerWeek: 28, weeks: 46 })).toEqual({ billable: 1288, rate: 7143, breakEven: 1709 });
    expect(hourlyRate({ takeHomeCents: 1, costsCents: 1, hoursPerWeek: 0, weeks: 46 })).toBeNull();
  });
});

describe("trade setups and plans", () => {
  it("cover eight trades across the three areas, with services, a question and prices each", () => {
    expect(KITS.map((k) => k.key)).toEqual(["painting", "landscaping", "plumbing", "hvac", "cleaning", "roofing", "paving", "decks"]);
    for (const k of KITS) { expect(k.services.length, k.key).toBeGreaterThanOrEqual(4); expect(k.question.options.length, k.key).toBeGreaterThanOrEqual(3); expect(k.prices.length, k.key).toBeGreaterThanOrEqual(4); expect(k.photos[0].src, k.key).toBeTruthy(); expect(CITIES.some((c) => c.key === k.sample.city), k.key).toBe(true); }
    expect(new Set(KITS.map((k) => CITIES.find((c) => c.key === k.sample.city)!.region))).toEqual(new Set(REGIONS.map((r) => r.key)));
  });
  it("prices only the free plan and sells nothing", () => {
    expect(PLANS.map((p) => [p.name, p.price])).toEqual([["Free", "$0"], ["Solo", "Price not set"], ["Crew", "Price not set"], ["Company", "Price not set"]]);
    for (const p of PLANS.slice(1)) expect(JSON.stringify(p)).not.toMatch(/\$\d/);
  });
  it("checks a website's details", () => {
    expect(siteErrors({ ...DEMO_SITE })).toEqual({});
    expect(Object.keys(siteErrors({ ...DEMO_SITE, name: "", city: "", services: [] })).sort()).toEqual(["city", "name", "services"]);
    expect(siteErrors({ ...DEMO_SITE, about: "Find us at 4821 East Cactus Road." }).about).toBeTruthy();
  });
});

describe("business app pages", () => {
  it("opens only on preview hosts, like the rest of the pilot", () => {
    const routes = [paths.homeowners(), paths.pricing(), paths.tools(), paths.start(), paths.site("demo"), paths.customerQuote("mine", "x"), paths.desk("demo"), paths.desk("mine", "calendar"), paths.job("demo", "x"), paths.jobPromote("demo", "x")].map((r) => r.split("?")[0]);
    for (const r of routes) { expect(shouldMountPilot(r, "localhost"), r).toBe(true); for (const host of ["revvin.co", "www.revvin.co", "revvin.lovable.app"]) expect(shouldMountPilot(r, host), `${host}${r}`).toBe(false); }
  });
  it("leads the pilot home with the contractor app and keeps homeowner browsing secondary", async () => {
    open(paths.home());
    expect(await screen.findByRole("heading", { level: 1, name: "Run your contracting business in one place." })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Build my free website" })[0]).toHaveAttribute("href", paths.start());
    expect(screen.getAllByRole("link", { name: "Try the demo" })[0]).toHaveAttribute("href", paths.desk("demo"));
    const nav = within(screen.getByRole("navigation", { name: "Main" }));
    expect(nav.getAllByRole("link").map((a) => a.textContent)).toEqual(["Product", "Trades", "Pricing", "Tools", "Open demo", "Start free"]);
    expect(screen.getAllByRole("link", { name: "Find a contractor" })[0]).toHaveAttribute("href", paths.homeowners());
    expect(screen.queryByRole("button", { name: "Find projects" })).toBeNull();
    // The example on the first screen recalculates.
    fireEvent.click(screen.getByRole("tab", { name: /Quote/ }));
    expect(screen.getByTestId("hero-total")).toHaveTextContent("$2,236.50");
    fireEvent.click(screen.getByRole("button", { name: "One more: Walls, two coats (per room)" }));
    expect(screen.getByTestId("hero-total")).toHaveTextContent("$2,677.50");
  });
  it("asks for a website before opening an empty workspace, and keeps the sample company apart", async () => {
    open(paths.desk("mine"));
    expect(await screen.findByRole("heading", { name: "Your workspace starts with your website." })).toBeInTheDocument();
    expect(screen.queryByText("Priya Raman")).toBeNull();
  });
  it("runs the sample request through estimate, approval, visit, invoice and one payment, and keeps it", async () => {
    const store = memoryStore();
    const { view } = open(paths.job("demo", "j1", "estimate"), store);
    fireEvent.click(await screen.findByRole("button", { name: "Fill sample lines" }));
    expect(screen.getByTestId("estimate-total")).toHaveTextContent("$2,236.50");
    fireEvent.change(screen.getByLabelText("Quantity, line 1"), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Send to the customer" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Finish every line first");
    fireEvent.change(screen.getByLabelText("Quantity, line 1"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Send to the customer" }));
    fireEvent.click(await screen.findByRole("link", { name: "Open the customer's view" }));
    expect(await screen.findByTestId("doc-total")).toHaveTextContent("$2,236.50");
    fireEvent.click(screen.getByRole("button", { name: "Accept estimate" }));
    fireEvent.click(await screen.findByRole("link", { name: "Switch back to the owner" }));
    fireEvent.click(await screen.findByRole("button", { name: "Book the visit" }));
    fireEvent.click(await screen.findByRole("button", { name: "Mark the work finished" }));
    fireEvent.click(await screen.findByRole("button", { name: "Create the invoice" }));
    const pay = await screen.findByRole("button", { name: "Record payment of $2,236.50" });
    fireEvent.click(pay); fireEvent.click(pay);
    expect(await screen.findByTestId("receipt")).toHaveTextContent("Receipt R-1043. $2,236.50 received");
    expect(screen.queryByRole("button", { name: /Record payment/ })).toBeNull();
    view.unmount();
    // A later visit reads the same records from the demo's own store.
    open(paths.desk("demo"), store);
    await waitFor(() => expect(screen.getByTestId("fig-collected")).toHaveTextContent("$8,988.00"));
    expect(screen.queryByText("Start here")).toBeNull();
  });
  it("hands Project Boost the business and the kind of job only, and only when the owner starts it", async () => {
    const { repository } = open(paths.jobPromote("demo", "j8"));
    expect(await screen.findByRole("heading", { level: 1, name: "Promote this job" })).toBeInTheDocument();
    expect(await repository.getDraft()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Start a project from this job" }));
    await waitFor(async () => expect(await repository.getDraft()).not.toBeNull());
    const draft = await repository.getDraft();
    expect(draft).toMatchObject({ businessName: "Heron Lane Painting", trade: "painting", metro: "metro-vancouver", projectType: "Exterior painting", photoId: null, area: "", work: "", problem: "" });
    expect(JSON.stringify(draft)).not.toMatch(/Rosa|Almeida|555|example\.com|Deer Lake|6,?751/);
  });
  it("does not offer promotion for an unfinished job", async () => {
    open(paths.jobPromote("demo", "j1"));
    expect(await screen.findByText(/This job is not finished yet/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Start a project/ })).toBeNull();
  });
});

describe("business app store", () => {
  it("is its own database, starts with no test business and seeds only the sample company", () => {
    expect(DESK_DB).not.toBe("revvin-pilot-test");
    const s = freshDesk(NOW);
    expect(s).toMatchObject({ v: 1, site: null, draft: null });
    expect(s.books.mine).toEqual(emptyBook());
    expect(s.books.demo.jobs.every((j) => j.sample)).toBe(true);
  });
});
