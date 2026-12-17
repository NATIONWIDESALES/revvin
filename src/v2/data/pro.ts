import type {
  CheckoutInput, City, Contractor, InstantReply, JobDraft, JobInput, LeadStage, Market, Order, OrderStatus, PlanId, Photo, ProAccount,
  ProfileInput, Project, QuoteRequest, Service, SimulatedNotification, Trade, TradeSlug,
} from "./types";
import { LEAD_STAGES } from "./types";
import { currencyForRegion, formatMoney, isPlanId, isProductId, PLANS, PRODUCTS, quoteFor } from "./pricing";
import { addDays, isActive, STATUS_LABEL, transition } from "./orders";
import { validateOutcomes, type OutcomeErrors } from "./results";
import { draftFromText } from "./jobdrop";
import { validateInstantReply, validateJob, validateProfile, type JobErrors, type Known, type ProfileErrors } from "./validation";

/** Thrown with field errors, so a form can show them next to the right input. */
export class FormError<E> extends Error {
  constructor(public errors: E) { super("Some fields need fixing."); this.name = "FormError"; }
}
export type CheckoutErrors = Partial<Record<"productId" | "ownsPhotos" | "homeownerAgreed" | "form", string>>;

export const ME = "me";
export const DEFAULT_INSTANT_REPLY = "Hi [first name], this is [company]. We got your request through REVVIN and will call you today. Reply here if a certain time works best.";

/** What the contractor side adds to the data layer. Same rules as the rest: async, swappable. */
export interface ProRepository {
  getAccount(): Promise<ProAccount | null>;
  /** Creates the simulated business and carries over a job started in the preview tool. Calling it twice returns the same account. */
  createAccount(input: ProfileInput): Promise<{ account: ProAccount; carried: Project | null; intent: JobDraft["intent"] }>;
  updateProfile(input: ProfileInput): Promise<ProAccount>;
  setPlan(plan: string): Promise<ProAccount>;
  setInstantReply(reply: InstantReply): Promise<ProAccount>;
  getDraft(): Promise<JobDraft | null>;
  saveDraft(draft: JobDraft | null): Promise<void>;
  listOwnProjects(): Promise<Project[]>;
  getOwnProject(id: string): Promise<Project | null>;
  /** clientKey makes a double submit update the job it just created, not add a second one. */
  saveOwnProject(job: JobInput, options: { id?: string; clientKey?: string; visibility: "page" | "draft"; origin?: "form" | "jobdrop" }): Promise<Project>;
  setProjectVisibility(id: string, visibility: "page" | "draft"): Promise<Project>;
  createJobDropDraft(text: string, photos: Photo[]): Promise<Project>;
  /** Makes or reuses the unpaid order for one confirmation. Nothing is charged. */
  startCheckout(input: CheckoutInput): Promise<Order>;
  /** Records the test payment once. Paying an order that is already paid changes nothing. */
  payOrder(orderId: string, confirmationId: string): Promise<Order>;
  advanceOrder(orderId: string, to: OrderStatus): Promise<Order>;
  listOrders(): Promise<Order[]>;
  getOrder(id: string): Promise<Order | null>;
  saveOutcomes(orderId: string, input: { estimates: string; won: string }): Promise<Order>;
  listLeads(): Promise<QuoteRequest[]>;
  setLeadStage(id: string, stage: string): Promise<QuoteRequest>;
  setLeadValid(id: string, valid: boolean): Promise<QuoteRequest>;
  addSampleLead(): Promise<QuoteRequest>;
}

export interface ProContext {
  trades: Trade[]; services: Service[]; markets: Market[]; cities: City[];
  /** Shared with the public side, so a published job and the business show up there. */
  projects: Project[];
  contractors: Contractor[];
  requests: QuoteRequest[];
  sampleOrders: Order[];
  now: () => Date;
  code: () => string;
  log: (entry: Pick<SimulatedNotification, "kind" | "to" | "subject" | "body"> & { reference?: string }) => void;
  emit: () => void;
}

const slugify = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "business";

export function createProStore(ctx: ProContext): ProRepository & { instantReplyFor(contractorId: string): InstantReply | null } {
  let account: ProAccount | null = null;
  let draft: JobDraft | null = null;
  const orders: Order[] = [];
  const keys = new Map<string, string>();
  const known: Known = { services: ctx.services.map((s) => s.slug), cities: ctx.cities.map((c) => c.slug), trades: ctx.trades.map((t) => t.slug) };
  const iso = () => ctx.now().toISOString();
  const need = (): ProAccount => { if (!account) throw new Error("Set up your business first."); return account; };
  const own = () => ctx.projects.filter((p) => p.contractorId === ME);
  const cityOf = (slug: string) => ctx.cities.find((c) => c.slug === slug)!;
  const marketOf = (citySlug: string) => ctx.markets.find((m) => m.slug === cityOf(citySlug).marketSlug)!;

  const contractorFrom = (input: ProfileInput, slug: string): Contractor => {
    const market = marketOf(input.citySlug);
    const others = input.otherCitySlugs.filter((c) => c !== input.citySlug && ctx.cities.some((x) => x.slug === c && x.marketSlug === market.slug));
    return {
      id: ME, slug, name: input.name.trim(), initials: input.initials.trim().toUpperCase(), tradeSlugs: input.tradeSlugs as TradeSlug[],
      marketSlug: market.slug, citySlugs: [input.citySlug, ...others], phone: input.phone.trim(), about: input.about.trim(),
      verified: false, sample: false, ...(input.logo ? { logo: input.logo } : {}),
    };
  };
  const putContractor = (c: Contractor) => {
    const i = ctx.contractors.findIndex((x) => x.id === ME);
    if (i >= 0) ctx.contractors[i] = c; else ctx.contractors.push(c);
  };

  const projectFrom = (job: JobInput, base: Partial<Project>): Project => {
    const service = ctx.services.find((s) => s.slug === job.serviceSlug)!;
    const photos = job.photos.map((p, i) => ({ ...p, alt: p.alt || `${job.title.trim()}, photo ${i + 1}` }));
    const id = base.id ?? `mine-${ctx.code().toLowerCase()}`;
    return {
      id, slug: base.slug ?? `${slugify(job.title)}-${id.slice(5)}`, title: job.title.trim(), tradeSlug: service.tradeSlug, serviceSlug: service.slug,
      citySlug: job.citySlug, neighbourhood: "", completed: base.completed ?? iso().slice(0, 7), durationDays: Number(job.days.trim()),
      size: job.size.trim() || undefined, wrong: "", done: job.done.trim(), stayed: job.stayed.trim(), materials: [],
      hero: photos[0], details: photos.slice(1), contractorId: ME, sponsored: base.sponsored ?? false, sample: false,
      visibility: base.visibility ?? "draft", origin: base.origin ?? "form",
    };
  };
  const putProject = (p: Project) => {
    const i = ctx.projects.findIndex((x) => x.id === p.id);
    if (i >= 0) ctx.projects[i] = p; else ctx.projects.push(p);
    return p;
  };
  const patchProject = (id: string, patch: Partial<Project>) => {
    const p = ctx.projects.find((x) => x.id === id && x.contractorId === ME);
    if (!p) throw new Error("That job could not be found.");
    return putProject({ ...p, ...patch });
  };
  const putOrder = (o: Order) => { orders[orders.findIndex((x) => x.id === o.id)] = o; return o; };
  const ownOrder = (id: string) => {
    const o = orders.find((x) => x.id === id);
    if (!o) throw new Error("That Boost could not be found.");
    return o;
  };
  /** Requests are counted from the inbox, so the results page and the inbox can never disagree. */
  const withCounts = (o: Order): Order => {
    if (o.sample || o.status === "draft") return o;
    const paidAt = o.events.find((e) => e.status === "paid")?.at ?? "";
    // Once the run has ended its numbers are final: a later Boost of the same job gets its own requests.
    const endAt = o.events.find((e) => e.status === "completed" || e.status === "refunded")?.at;
    const leads = ctx.requests.filter((r) => r.contractorId === ME && r.projectId === o.projectId && r.source === "ad" && r.createdAt >= paidAt && (!endAt || r.createdAt <= endAt));
    return { ...o, metrics: { reached: o.metrics?.reached ?? 0, clicks: o.metrics?.clicks ?? 0, requests: leads.length, validRequests: leads.filter((l) => l.valid).length } };
  };
  const lead = (id: string) => {
    const i = ctx.requests.findIndex((r) => r.id === id && r.contractorId === ME);
    if (i < 0) throw new Error("That request could not be found.");
    return i;
  };

  return {
    instantReplyFor: (contractorId) => (account && contractorId === ME && account.instantReply.enabled ? account.instantReply : null),

    getAccount: async () => account,
    createAccount: async (input) => {
      if (account) return { account, carried: null, intent: null };
      const errors = validateProfile(input, known);
      if (Object.keys(errors).length) throw new FormError<ProfileErrors>(errors);
      const base = slugify(input.name);
      let slug = base;
      for (let n = 2; ctx.contractors.some((c) => c.slug === slug); n++) slug = `${base}-${n}`;
      const contractor = contractorFrom(input, slug);
      putContractor(contractor);
      account = {
        contractor, email: input.email.trim().toLowerCase(), plan: "free", currency: currencyForRegion(marketOf(input.citySlug).region),
        instantReply: { enabled: true, text: DEFAULT_INSTANT_REPLY }, jobDropNumber: "604-555-0190", createdAt: iso(),
      };
      ctx.log({ kind: "account", to: contractor.name, subject: "Simulated business created", body: `Free page at /v2/companies/${slug}. No real account exists and no welcome email was sent.` });
      let carried: Project | null = null;
      const intent = draft?.intent ?? null;
      if (draft && Object.keys(validateJob(draft.job, known)).length === 0) {
        carried = putProject(projectFrom(draft.job, { visibility: intent === "page" ? "page" : "draft" }));
      }
      draft = null;
      ctx.emit();
      return { account, carried, intent };
    },
    updateProfile: async (input) => {
      const current = need();
      const errors = validateProfile(input, known);
      if (Object.keys(errors).length) throw new FormError<ProfileErrors>(errors);
      const contractor = contractorFrom(input, current.contractor.slug);
      putContractor(contractor);
      account = { ...current, contractor, email: input.email.trim().toLowerCase(), currency: currencyForRegion(marketOf(input.citySlug).region) };
      ctx.emit();
      return account;
    },
    setPlan: async (plan) => {
      const current = need();
      if (!isPlanId(plan)) throw new Error("That plan does not exist.");
      if (plan === current.plan) return current;
      account = { ...current, plan: plan as PlanId };
      const price = PLANS[plan].price[current.currency].totalCents;
      ctx.log({ kind: "billing", to: current.contractor.name, subject: `Plan changed to ${PLANS[plan].name} (simulated)`, body: price ? `${formatMoney(price, current.currency)} a month would be billed. Nothing was charged.` : "No charge." });
      ctx.emit();
      return account;
    },
    setInstantReply: async (reply) => {
      const current = need();
      const problem = validateInstantReply(reply.text);
      if (problem) throw new FormError({ text: problem });
      account = { ...current, instantReply: { enabled: reply.enabled === true, text: reply.text.trim() } };
      ctx.emit();
      return account;
    },

    getDraft: async () => draft,
    saveDraft: async (next) => { draft = next; ctx.emit(); },

    listOwnProjects: async () => [...own()].reverse(),
    getOwnProject: async (id) => own().find((p) => p.id === id) ?? null,
    saveOwnProject: async (job, options) => {
      need();
      const errors = validateJob(job, known);
      if (Object.keys(errors).length) throw new FormError<JobErrors>(errors);
      const id = options.id ?? (options.clientKey ? keys.get(options.clientKey) : undefined);
      const existing = id ? own().find((p) => p.id === id) : undefined;
      if (options.id && !existing) throw new Error("That job could not be found.");
      // A job with a paid Boost stays on the page: the ad links to it.
      const locked = existing ? orders.some((o) => o.projectId === existing.id && isActive(o.status)) : false;
      const project = putProject(projectFrom(job, existing
        ? { id: existing.id, slug: existing.slug, completed: existing.completed, sponsored: existing.sponsored, origin: existing.origin, visibility: locked ? "page" : options.visibility }
        : { visibility: options.visibility, origin: options.origin }));
      if (options.clientKey) keys.set(options.clientKey, project.id);
      ctx.emit();
      return project;
    },
    setProjectVisibility: async (id, visibility) => {
      need();
      if (visibility === "draft" && orders.some((o) => o.projectId === id && isActive(o.status))) throw new Error("This job has a Boost running, so it stays on your page.");
      const project = own().find((p) => p.id === id);
      if (project && visibility === "page" && Object.keys(validateJob(jobFromProject(project), known)).length) throw new Error("Finish the job details before showing it on your page.");
      const next = patchProject(id, { visibility });
      ctx.emit();
      return next;
    },
    createJobDropDraft: async (text, photos) => {
      const current = need();
      const fallbackService = ctx.services.find((s) => current.contractor.tradeSlugs.includes(s.tradeSlug))!.slug;
      const job = draftFromText(text, photos, { services: ctx.services, cities: ctx.cities, fallbackService, fallbackCity: current.contractor.citySlugs[0] });
      // A texted job is only a draft, so it may be incomplete. It cannot be shown or boosted until it passes the job rules.
      const project = putProject({ ...projectFrom({ ...job, days: /^\d+$/.test(job.days) ? job.days : "0" }, { visibility: "draft", origin: "jobdrop" }) });
      ctx.log({ kind: "sms", to: current.jobDropNumber, subject: "JobDrop text (simulated)", body: `${photos.length} photo${photos.length === 1 ? "" : "s"} and: "${text.trim()}". No text message was sent or received.` });
      ctx.emit();
      return project;
    },

    startCheckout: async (input) => {
      const current = need();
      const errors: CheckoutErrors = {};
      if (!isProductId(input.productId)) errors.productId = "Choose Boost or Boost Plus.";
      if (input.ownsPhotos !== true) errors.ownsPhotos = "Confirm you may use these photos.";
      if (input.homeownerAgreed !== true) errors.homeownerAgreed = "Confirm the homeowner agreed.";
      if (Object.keys(errors).length) throw new FormError<CheckoutErrors>(errors);
      if (!input.confirmationId) throw new Error("This checkout has no confirmation.");
      // The same confirmation never makes a second order. Once paid, it is returned as it stands.
      const same = orders.find((o) => o.confirmationId === input.confirmationId);
      if (same && (same.status !== "draft" || same.projectId !== input.projectId)) return same;
      const project = own().find((p) => p.id === input.projectId);
      if (!project) throw new Error("That job could not be found.");
      if (Object.keys(validateJob(jobFromProject(project), known)).length) throw new FormError<CheckoutErrors>({ form: "Finish the job details before boosting it." });
      if (orders.some((o) => o.projectId === project.id && isActive(o.status))) throw new FormError<CheckoutErrors>({ form: "This job already has a Boost that is paid for or running." });
      const quote = quoteFor(input.productId as keyof typeof PRODUCTS, current.currency);
      const market = marketOf(project.citySlug);
      const at = iso();
      const startDate = addDays(at.slice(0, 10), 2);
      const fields = {
        productId: quote.productId, currency: quote.currency, totalCents: quote.totalCents, adsCents: quote.adsCents, feeCents: quote.feeCents, days: quote.days,
        areaLabel: `${cityOf(project.citySlug).name}, ${market.region} and about ${market.country === "CA" ? "25 km" : "15 miles"} around it`,
        startDate, endDate: addDays(startDate, quote.days - 1), confirmationId: input.confirmationId, confirmedAt: at,
      };
      const unpaid = orders.find((o) => o.projectId === project.id && o.status === "draft");
      if (unpaid) { const next = putOrder({ ...unpaid, ...fields }); ctx.emit(); return next; }
      let reference = `RB-${ctx.code()}`;
      while (orders.some((o) => o.reference === reference)) reference = `RB-${ctx.code()}`;
      const order: Order = {
        id: `o${orders.length + 1}`, reference, contractorId: ME, projectId: project.id, ...fields, status: "draft", events: [{ status: "draft", at }], createdAt: at,
        adSpentCents: 0, refundCents: 0, metrics: null, outcomes: { estimates: null, won: null }, sample: false, simulated: false,
      };
      orders.push(order);
      ctx.emit();
      return order;
    },
    payOrder: async (orderId, confirmationId) => {
      const current = need();
      const order = ownOrder(orderId);
      if (order.status !== "draft") return withCounts(order);
      if (!confirmationId || order.confirmationId !== confirmationId) throw new Error("This payment does not match the order you confirmed.");
      const at = iso();
      const paid = putOrder(transition(transition(order, "paid", at, { note: "Test payment. No card was charged." }), "in_review", at));
      patchProject(order.projectId, { visibility: "page" });
      ctx.log({ kind: "payment", to: current.contractor.name, reference: paid.reference, subject: `Test payment recorded ${paid.reference}`,
        body: `${PRODUCTS[paid.productId].name}: ${formatMoney(paid.totalCents, paid.currency)} (${formatMoney(paid.adsCents, paid.currency)} ads, ${formatMoney(paid.feeCents, paid.currency)} REVVIN fee). No card was charged and no ad was created.` });
      ctx.emit();
      return withCounts(paid);
    },
    advanceOrder: async (orderId, to) => {
      const current = need();
      const order = ownOrder(orderId);
      if (to === "paid") throw new Error("An order is paid only through checkout.");
      const at = iso();
      let next: Order;
      if (to === "completed") {
        // In this preview, ending from "paused" stands for a Boost stopped part way: 60% of the ad money was spent.
        const spent = order.status === "paused" ? Math.round(order.adsCents * 0.6) : order.adsCents;
        next = transition(order, to, at, { adSpentCents: spent, note: spent < order.adsCents ? "Ended early. Unspent ad money refunded." : undefined });
        const reached = Math.round((spent / 100) * 28);
        next = { ...next, simulated: true, metrics: { reached, clicks: Math.round(reached * 0.021), requests: 0, validRequests: 0 } };
      } else {
        next = transition(order, to, at, { note: to === "refunded" ? "Never ran. Refunded in full." : undefined });
      }
      putOrder(next);
      patchProject(order.projectId, { sponsored: to === "live" || to === "paused" });
      ctx.log({ kind: "campaign", to: current.contractor.name, reference: next.reference, subject: `Boost ${next.reference}: ${STATUS_LABEL[to].toLowerCase()} (simulated)`,
        body: next.refundCents ? `Refund of ${formatMoney(next.refundCents, next.currency)} recorded. No money moved.` : "Status changed by the preview controls. No ad exists." });
      ctx.emit();
      return withCounts(next);
    },
    listOrders: async () => [...orders.map(withCounts).reverse(), ...ctx.sampleOrders],
    getOrder: async (id) => {
      const o = orders.find((x) => x.id === id) ?? ctx.sampleOrders.find((x) => x.id === id);
      return o ? withCounts(o) : null;
    },
    saveOutcomes: async (orderId, input) => {
      need();
      const order = ownOrder(orderId);
      if (!["live", "paused", "completed"].includes(order.status)) throw new Error("Results can be logged once the Boost has run.");
      const { errors, estimates, won } = validateOutcomes(input);
      if (Object.keys(errors).length) throw new FormError<OutcomeErrors>(errors);
      const next = putOrder({ ...order, outcomes: { estimates, won } });
      ctx.emit();
      return withCounts(next);
    },

    listLeads: async () => ctx.requests.filter((r) => r.contractorId === ME).reverse(),
    setLeadStage: async (id, stage) => {
      if (!LEAD_STAGES.some((s) => s.value === stage)) throw new Error("That stage does not exist.");
      const i = lead(id);
      ctx.requests[i] = { ...ctx.requests[i], stage: stage as LeadStage };
      ctx.emit();
      return ctx.requests[i];
    },
    setLeadValid: async (id, valid) => {
      const i = lead(id);
      ctx.requests[i] = { ...ctx.requests[i], valid: valid === true };
      ctx.emit();
      return ctx.requests[i];
    },
    addSampleLead: async () => {
      need();
      const project = own().find((p) => p.visibility === "page");
      const at = iso();
      const n = ctx.requests.length + 1;
      const request: QuoteRequest = {
        id: `q${n}`, reference: `RV-${ctx.code()}`, contractorId: ME, projectId: project?.id, name: "Sample Homeowner", email: "", phone: "604-555-0171",
        postalCode: "V2X 1A4", need: "We would like something like this behind our house. The yard is about the same size.", timeframe: "1-3-months", photoCount: 0,
        consentedAt: at, createdAt: at, status: "new", source: project?.sponsored ? "ad" : project ? "project" : "profile", stage: "new", valid: true, sample: true,
      };
      ctx.requests.push(request);
      ctx.emit();
      return request;
    },
  };
}

/** The form values for a saved job, for editing it. */
export function jobFromProject(p: Project): JobInput {
  return { serviceSlug: p.serviceSlug, citySlug: p.citySlug, title: p.title, done: p.done, size: p.size ?? "", days: p.durationDays ? String(p.durationDays) : "", stayed: p.stayed, photos: [p.hero, ...p.details].filter(Boolean) };
}
