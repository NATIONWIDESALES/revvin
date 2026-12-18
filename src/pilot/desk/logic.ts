/** Rules for the business app demo: money in whole cents, one job moving from request to receipt, and the two calculators. Pure functions, no storage. */
import { hasStreetAddress, hasStreetAddressInProse } from "../data/validation";
import { isTradeKey, cityOf, THEMES, type ThemeKey, type TradeKey } from "./trades";

export type Ws = "demo" | "mine";
export const isWs = (v: unknown): v is Ws => v === "demo" || v === "mine";

export interface Site { name: string; trade: TradeKey; city: string; services: string[]; theme: ThemeKey; /** A sample photo key, or "own" for a photo kept in this browser. */ photo: string; ownPhotoId?: string | null; about: string; savedAt?: string; sample?: boolean }
export interface Customer { id: string; name: string; phone: string; email: string; area: string; sample?: boolean }
export interface LineItem { id: string; label: string; qty: number; unitCents: number }
export type QuoteStatus = "draft" | "sent" | "accepted" | "revision";
export interface Visit { date: string; start: string; hours: number }
export interface Job {
  id: string; customerId: string; service: string; question?: string; answer?: string; details: string;
  photoId?: string | null; samplePhoto?: string | null; source: "site" | "manual"; createdAt: string;
  items: LineItem[]; taxBps: number;
  quote: { status: QuoteStatus; version: number; sentAt?: string; acceptedAt?: string; note?: string } | null;
  visit: Visit | null; doneAt: string | null;
  invoice: { number: string; issuedAt: string; items: LineItem[]; taxBps: number } | null;
  payment: { receipt: string; method: string; amountCents: number; paidAt: string } | null;
  sample?: boolean; /** The seeded request the demo suggests running first. */ starter?: boolean;
}
export interface Book { customers: Customer[]; jobs: Job[]; nextInvoice: number }
export const emptyBook = (): Book => ({ customers: [], jobs: [], nextInvoice: 1001 });

export const LIMITS = { jobs: 60, customers: 60, items: 20, photos: 12, services: 8 } as const;
export const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const ok = <T,>(value: T): { ok: true; value: T } => ({ ok: true, value });

/* Money */
export function formatMoney(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  return `${sign}$${(Math.abs(cents) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
/** "1,250", "$45.5", "12.00". Null for anything else, negatives and more than two decimals included. */
export function parseMoney(text: string): number | null {
  const t = text.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}
export function parseQty(text: string): number | null {
  const t = text.trim().replace(/,/g, "");
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}
export function parsePercent(text: string): number | null {
  const t = text.trim().replace(/%$/, "");
  if (!/^\d{1,2}(\.\d{1,3})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}
export const lineCents = (item: Pick<LineItem, "qty" | "unitCents">) => Math.round((Math.round(item.qty * 100) * item.unitCents) / 100);
export function totals(items: LineItem[], taxBps: number) {
  const subtotal = items.reduce((sum, i) => sum + lineCents(i), 0);
  const tax = Math.round((subtotal * taxBps) / 10000);
  return { subtotal, tax, total: subtotal + tax };
}
export const jobTotal = (j: Job) => (j.invoice ? totals(j.invoice.items, j.invoice.taxBps).total : totals(j.items, j.taxBps).total);
export const percentLabel = (bps: number) => `${(bps / 100).toFixed(3).replace(/\.?0+$/, "")}%`;

/* Dates. Local calendar days as YYYY-MM-DD, times as HH:MM. */
const pad = (n: number) => String(n).padStart(2, "0");
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromIso = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const isIsoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && isoDate(fromIso(s)) === s;
export const addDays = (iso: string, n: number) => { const d = fromIso(iso); d.setDate(d.getDate() + n); return isoDate(d); };
export const weekStart = (iso: string) => addDays(iso, -((fromIso(iso).getDay() + 6) % 7));
export const minutesOf = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export const formatTime = (t: string) => { const m = minutesOf(t); const h = Math.floor(m / 60); return `${((h + 11) % 12) + 1}:${pad(m % 60)} ${h < 12 ? "am" : "pm"}`; };
export const endTime = (v: Visit) => { const m = minutesOf(v.start) + Math.round(v.hours * 60); return `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`; };
export const formatDay = (iso: string, long = false) => fromIso(iso).toLocaleDateString("en-US", long ? { weekday: "long", month: "long", day: "numeric" } : { weekday: "short", month: "short", day: "numeric" });
export const visitLabel = (v: Visit) => `${formatDay(v.date)}, ${formatTime(v.start)} to ${formatTime(endTime(v))}`;
export const formatStamp = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/* The job's place in the flow */
export type Stage = "request" | "estimate" | "revision" | "sent" | "approved" | "scheduled" | "done" | "invoiced" | "paid";
export function stageOf(j: Job): Stage {
  if (j.payment) return "paid";
  if (j.invoice) return "invoiced";
  if (j.doneAt) return "done";
  if (j.quote?.status === "accepted") return j.visit ? "scheduled" : "approved";
  if (j.quote?.status === "sent") return "sent";
  if (j.quote?.status === "revision") return "revision";
  return j.quote ? "estimate" : "request";
}
export type Step = "request" | "estimate" | "visit" | "invoice";
export const STEPS: { key: Step; label: string }[] = [{ key: "request", label: "Request" }, { key: "estimate", label: "Estimate" }, { key: "visit", label: "Visit" }, { key: "invoice", label: "Invoice" }];
export const STAGE_INFO: Record<Stage, { label: string; tone: "new" | "wait" | "go" | "ok"; step: Step; next: string }> = {
  request: { label: "New request", tone: "new", step: "request", next: "Write the estimate" },
  estimate: { label: "Estimate in progress", tone: "new", step: "estimate", next: "Send the estimate" },
  revision: { label: "Change requested", tone: "new", step: "estimate", next: "Revise and resend" },
  sent: { label: "Waiting on customer", tone: "wait", step: "estimate", next: "Open the customer's view" },
  approved: { label: "Approved", tone: "go", step: "visit", next: "Book the visit" },
  scheduled: { label: "Booked", tone: "go", step: "visit", next: "Mark the work finished" },
  done: { label: "Finished, not invoiced", tone: "new", step: "invoice", next: "Create the invoice" },
  invoiced: { label: "Invoice unpaid", tone: "wait", step: "invoice", next: "Record the payment" },
  paid: { label: "Paid", tone: "ok", step: "invoice", next: "See the receipt" },
};
/** How far along a step is, for the job's step bar. */
export function stepState(j: Job, step: Step): "done" | "current" | "todo" {
  const order: Step[] = ["request", "estimate", "visit", "invoice"];
  const at = order.indexOf(STAGE_INFO[stageOf(j)].step), i = order.indexOf(step);
  if (stageOf(j) === "paid") return "done";
  return i < at ? "done" : i === at ? "current" : "todo";
}

/* Estimate */
export function itemsProblem(items: LineItem[]): string | null {
  if (items.length === 0) return "Add at least one line.";
  if (items.length > LIMITS.items) return `Keep an estimate to ${LIMITS.items} lines.`;
  for (const i of items) {
    if (i.label.trim().length < 2) return "Every line needs a description.";
    if (i.label.length > 80) return "Keep each description under 80 characters.";
    if (!(i.qty > 0) || i.qty > 99999) return "Every quantity must be more than zero.";
    if (!Number.isInteger(i.unitCents) || i.unitCents < 0 || i.unitCents > 99999999) return "Every unit price must be a dollar amount.";
  }
  if (totals(items, 0).subtotal <= 0) return "The estimate adds up to nothing. Enter at least one price.";
  return null;
}
export const canEditItems = (j: Job) => !j.invoice && !j.doneAt && j.quote?.status !== "accepted" && j.quote?.status !== "sent";
export function saveItems(j: Job, items: LineItem[], taxBps: number): Result<Job> {
  if (!canEditItems(j)) return fail("This estimate is with the customer. Pull it back to change it.");
  if (taxBps < 0 || taxBps > 3000) return fail("Enter a tax rate between 0 and 30 percent.");
  return ok({ ...j, items, taxBps, quote: j.quote ?? { status: "draft", version: 0 } });
}
export function sendQuote(j: Job, now: Date): Result<Job> {
  if (!canEditItems(j)) return fail("This estimate was already sent.");
  const problem = itemsProblem(j.items);
  if (problem) return fail(problem);
  return ok({ ...j, quote: { status: "sent", version: (j.quote?.version ?? 0) + 1, sentAt: now.toISOString() } });
}
export function acceptQuote(j: Job, now: Date): Result<Job> {
  if (j.quote?.status !== "sent") return fail("There is no estimate waiting for an answer.");
  return ok({ ...j, quote: { ...j.quote, status: "accepted", acceptedAt: now.toISOString(), note: undefined } });
}
export function requestRevision(j: Job, note: string): Result<Job> {
  if (j.quote?.status !== "sent") return fail("There is no estimate waiting for an answer.");
  const text = note.trim();
  if (text.length < 3) return fail("Say what you would like changed.");
  if (text.length > 400) return fail("Keep this under 400 characters.");
  return ok({ ...j, quote: { ...j.quote, status: "revision", note: text } });
}
/** Pulls a sent or approved estimate back for changes. A booked visit has to be removed first. */
export function reopenQuote(j: Job): Result<Job> {
  if (!j.quote || j.quote.status === "draft" || j.quote.status === "revision") return fail("This estimate is already open for changes.");
  if (j.doneAt || j.invoice) return fail("The work is finished. Start a new job for more work.");
  if (j.visit) return fail("Remove the booked visit before changing the estimate.");
  return ok({ ...j, quote: { ...j.quote, status: "draft", acceptedAt: undefined } });
}

/* Visit */
export const HOURS = [1, 1.5, 2, 3, 4, 5, 6, 8];
export function visitProblem(v: Visit, today: string): string | null {
  if (!isIsoDate(v.date)) return "Choose a date.";
  if (v.date < today) return "That date has passed. Choose today or later.";
  if (!/^\d{2}:\d{2}$/.test(v.start) || minutesOf(v.start) >= 24 * 60) return "Choose a start time.";
  if (minutesOf(v.start) < 6 * 60 || minutesOf(v.start) > 20 * 60) return "Choose a start between 6:00 am and 8:00 pm.";
  if (!(v.hours >= 0.5 && v.hours <= 12)) return "Choose how long the visit takes.";
  if (minutesOf(v.start) + v.hours * 60 > 24 * 60) return "That visit would run past midnight.";
  return null;
}
const overlaps = (a: Visit, b: Visit) => a.date === b.date && minutesOf(a.start) < minutesOf(b.start) + b.hours * 60 && minutesOf(b.start) < minutesOf(a.start) + a.hours * 60;
/** The open job, if any, whose visit overlaps this one. */
export const visitConflict = (v: Visit, jobs: Job[], exceptId: string) => jobs.find((o) => o.id !== exceptId && o.visit && !o.doneAt && overlaps(v, o.visit)) ?? null;
export function scheduleVisit(j: Job, v: Visit, jobs: Job[], today: string): Result<Job> {
  if (j.quote?.status !== "accepted") return fail("The customer has not approved the estimate yet.");
  if (j.doneAt) return fail("This work is already finished.");
  const problem = visitProblem(v, today);
  if (problem) return fail(problem);
  if (visitConflict(v, jobs, j.id)) return fail("That time overlaps another booked visit.");
  return ok({ ...j, visit: v });
}
export function removeVisit(j: Job): Result<Job> {
  if (j.doneAt) return fail("This work is already finished.");
  return ok({ ...j, visit: null });
}
export function finishJob(j: Job, now: Date): Result<Job> {
  if (j.doneAt) return fail("This work is already marked finished.");
  if (j.quote?.status !== "accepted" || !j.visit) return fail("Book the visit before marking the work finished.");
  return ok({ ...j, doneAt: now.toISOString() });
}

/* Invoice and payment */
export const METHODS = ["Card (simulated)", "E-transfer", "Cheque", "Cash"];
export function createInvoice(j: Job, number: number, now: Date): Result<Job> {
  if (j.invoice) return fail("This job already has an invoice.");
  if (!j.doneAt) return fail("Mark the work finished before invoicing.");
  if (j.quote?.status !== "accepted" || itemsProblem(j.items)) return fail("There is no approved estimate to invoice from.");
  return ok({ ...j, invoice: { number: `INV-${number}`, issuedAt: now.toISOString(), items: j.items.map((i) => ({ ...i })), taxBps: j.taxBps } });
}
/** One payment per invoice, for the invoice total. A second call is refused. */
export function recordPayment(j: Job, method: string, now: Date): Result<Job> {
  if (!j.invoice) return fail("Create the invoice first.");
  if (j.payment) return fail("This invoice is already paid. No second payment was recorded.");
  if (!METHODS.includes(method)) return fail("Choose how it was paid.");
  return ok({ ...j, payment: { receipt: j.invoice.number.replace("INV", "R"), method, amountCents: totals(j.invoice.items, j.invoice.taxBps).total, paidAt: now.toISOString() } });
}

/* Requests and customers */
export interface RequestInput { customerId?: string; name: string; phone: string; email: string; area: string; service: string; question?: string; answer?: string; details: string; photoId?: string | null; samplePhoto?: string | null; source: "site" | "manual"; taxBps: number; sample?: boolean }
export type RequestErrors = Partial<Record<"name" | "contact" | "area" | "service" | "details", string>>;
const digits = (s: string) => s.replace(/\D/g, "");
const ADDRESS = "Leave out the street address. A neighbourhood is enough for an estimate.";
export function requestErrors(r: RequestInput): RequestErrors {
  const e: RequestErrors = {};
  if (!r.customerId) {
    const name = r.name.trim();
    if (name.length < 2) e.name = "Enter a name."; else if (name.length > 60) e.name = "Keep the name under 60 characters.";
    const phone = digits(r.phone), email = r.email.trim();
    if (!phone && !email) e.contact = "Enter a phone number or an email.";
    else if (r.phone.trim() && (phone.length < 7 || phone.length > 15)) e.contact = "That phone number looks incomplete.";
    else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) e.contact = "That email address looks incomplete.";
    if (r.area.trim().length > 60) e.area = "Keep this under 60 characters."; else if (hasStreetAddress(r.area)) e.area = ADDRESS;
  }
  if (r.service.trim().length < 2) e.service = "Choose a service.";
  const details = r.details.trim();
  if (details.length < 10) e.details = "Describe the job in a sentence or two."; else if (details.length > 600) e.details = "Keep this under 600 characters.";
  else if (hasStreetAddressInProse(details)) e.details = ADDRESS;
  return e;
}
/** Adds a job at the request stage. A known phone or email reuses that customer, so a return visit stays on one record. */
export function addRequest(book: Book, r: RequestInput, now: Date, id: () => string = newId): Result<{ book: Book; jobId: string }> {
  if (Object.keys(requestErrors(r)).length) return fail("Some details are missing.");
  if (book.jobs.length >= LIMITS.jobs) return fail(`This demo holds ${LIMITS.jobs} jobs. Reset it to add more.`);
  const phone = digits(r.phone), email = r.email.trim().toLowerCase();
  let customer = r.customerId ? book.customers.find((c) => c.id === r.customerId)
    : book.customers.find((c) => (email && c.email.toLowerCase() === email) || (phone.length >= 7 && digits(c.phone) === phone));
  let customers = book.customers;
  if (!customer) {
    if (r.customerId) return fail("That customer is no longer in the list.");
    if (customers.length >= LIMITS.customers) return fail(`This demo holds ${LIMITS.customers} customers. Reset it to add more.`);
    customer = { id: id(), name: r.name.trim(), phone: r.phone.trim(), email: r.email.trim(), area: r.area.trim(), sample: r.sample };
    customers = [customer, ...customers];
  }
  const job: Job = { id: id(), customerId: customer.id, service: r.service.trim(), question: r.question, answer: r.answer, details: r.details.trim(), photoId: r.photoId ?? null, samplePhoto: r.samplePhoto ?? null,
    source: r.source, createdAt: now.toISOString(), items: [], taxBps: r.taxBps, quote: null, visit: null, doneAt: null, invoice: null, payment: null, sample: r.sample };
  return ok({ book: { ...book, customers, jobs: [job, ...book.jobs] }, jobId: job.id });
}
export const replaceJob = (book: Book, job: Job): Book => ({ ...book, jobs: book.jobs.map((j) => (j.id === job.id ? job : j)) });
export const customerOf = (book: Book, j: Job) => book.customers.find((c) => c.id === j.customerId);

/* What Today shows. Every figure is worked out from the same jobs. */
export function queues(book: Book, today: string) {
  const at = (...s: Stage[]) => book.jobs.filter((j) => s.includes(stageOf(j)));
  const booked = at("scheduled").sort((a, b) => `${a.visit!.date}${a.visit!.start}`.localeCompare(`${b.visit!.date}${b.visit!.start}`));
  return {
    requests: at("request"), toSend: at("estimate", "revision"), waiting: at("sent"), toBook: at("approved"),
    today: booked.filter((j) => j.visit!.date <= today), upcoming: booked.filter((j) => j.visit!.date > today),
    toInvoice: at("done"), unpaid: at("invoiced"), paid: at("paid"),
  };
}
export function figures(book: Book) {
  const sum = (list: Job[]) => list.reduce((s, j) => s + jobTotal(j), 0);
  const by = (...s: Stage[]) => book.jobs.filter((j) => s.includes(stageOf(j)));
  return { unpaid: sum(by("invoiced")), approved: sum(by("approved", "scheduled", "done")), waiting: sum(by("sent")), collected: book.jobs.reduce((s, j) => s + (j.payment?.amountCents ?? 0), 0) };
}

/* Website */
export type SiteErrors = Partial<Record<"name" | "trade" | "city" | "services" | "about", string>>;
export function siteErrors(s: Site): SiteErrors {
  const e: SiteErrors = {};
  const name = s.name.trim();
  if (name.length < 2) e.name = "Enter your business name."; else if (name.length > 60) e.name = "Keep the name under 60 characters.";
  if (!isTradeKey(s.trade)) e.trade = "Choose your trade.";
  if (!cityOf(s.city)) e.city = "Choose your area.";
  const list = s.services.map((x) => x.trim()).filter(Boolean);
  if (list.length === 0) e.services = "List at least one service.";
  else if (list.length > LIMITS.services) e.services = `Keep the list to ${LIMITS.services} services.`;
  else if (list.some((x) => x.length > 40)) e.services = "Keep each service under 40 characters.";
  else if (new Set(list.map((x) => x.toLowerCase())).size !== list.length) e.services = "Two services have the same name.";
  if (s.about.length > 160) e.about = "Keep this under 160 characters.";
  else if (hasStreetAddressInProse(s.about)) e.about = "Leave out the street address.";
  return e;
}
export const isTheme = (v: unknown): v is ThemeKey => THEMES.some((t) => t.key === v);

/* Calculators */
export function jobPrice(i: { materialsCents: number; hours: number; hourlyCostCents: number; overheadPct: number; marginPct: number }) {
  if (i.marginPct < 0 || i.marginPct >= 90 || i.overheadPct < 0 || i.hours < 0) return null;
  const labour = Math.round(i.hours * i.hourlyCostCents);
  const overhead = Math.round(((i.materialsCents + labour) * i.overheadPct) / 100);
  const cost = i.materialsCents + labour + overhead;
  const price = Math.round(cost / (1 - i.marginPct / 100));
  return { labour, overhead, cost, price, profit: price - cost, markupPct: cost > 0 ? Math.round(((price - cost) / cost) * 1000) / 10 : 0 };
}
export function hourlyRate(i: { takeHomeCents: number; costsCents: number; hoursPerWeek: number; weeks: number }) {
  const billable = i.hoursPerWeek * i.weeks;
  if (!(billable > 0) || i.hoursPerWeek > 100 || i.weeks > 52) return null;
  return { billable, rate: Math.ceil((i.takeHomeCents + i.costsCents) / billable), breakEven: Math.ceil(i.costsCents / billable) };
}
