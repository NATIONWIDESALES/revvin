import type {
  City, CityTradePage, Contractor, Market, Project, ProjectFilter, QuoteRequest, QuoteRequestInput,
  Service, SimulatedNotification, Trade,
} from "./types";
import { TIMEFRAMES, type Timeframe } from "./types";
import type { Order } from "./types";
import { normalizePostalCode, validateQuoteRequest, type QuoteErrors } from "./validation";
import { createProStore, type ProRepository } from "./pro";

/**
 * Everything the pages may ask of the data. Every method is async so a hosted
 * database can stand in for the local fixtures without changing a page.
 */
export interface Repository extends ProRepository {
  listTrades(): Promise<Trade[]>;
  listServices(): Promise<Service[]>;
  listMarkets(): Promise<Market[]>;
  listCities(): Promise<City[]>;
  listProjects(filter?: ProjectFilter): Promise<Project[]>;
  getProject(slug: string): Promise<Project | null>;
  listContractors(): Promise<Contractor[]>;
  getContractor(slug: string): Promise<Contractor | null>;
  getContractorById(id: string): Promise<Contractor | null>;
  listCityTradePages(): Promise<CityTradePage[]>;
  getCityTradePage(citySlug: string, tradeSlug: string): Promise<CityTradePage | null>;
  createQuoteRequest(input: QuoteRequestInput): Promise<QuoteRequest>;
  listQuoteRequests(): Promise<QuoteRequest[]>;
  listNotifications(): Promise<SimulatedNotification[]>;
  /** Notifies when a request or notification is added. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /** Synchronous view for the dev panel. */
  snapshot(): DevSnapshot;
}

export interface DevSnapshot { requests: QuoteRequest[]; notifications: SimulatedNotification[] }

export class QuoteValidationError extends Error {
  constructor(public errors: QuoteErrors) { super("The quote request is not valid."); this.name = "QuoteValidationError"; }
}

export interface Seed {
  trades: Trade[]; services: Service[]; markets: Market[]; cities: City[];
  contractors: Contractor[]; projects: Project[];
  /** Finished sample Boosts. */
  orders?: Order[];
}

export interface LocalOptions {
  now?: () => Date;
  /** Six characters for the reference code. Injected in tests. */
  code?: () => string;
}

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function randomCode(length = 6): string {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

const monthIndex = (ym: string) => { const [y, m] = ym.split("-").map(Number); return y * 12 + (m - 1); };

export function createLocalRepository(seed: Seed, options: LocalOptions = {}): Repository {
  const now = options.now ?? (() => new Date());
  const code = options.code ?? (() => randomCode());
  const requests: QuoteRequest[] = [];
  const notifications: SimulatedNotification[] = [];
  const listeners = new Set<() => void>();
  let snap: DevSnapshot = { requests: [], notifications: [] };
  const emit = () => { snap = { requests: [...requests], notifications: [...notifications] }; listeners.forEach((l) => l()); };

  const cityBySlug = new Map(seed.cities.map((c) => [c.slug, c]));
  const marketBySlug = new Map(seed.markets.map((m) => [m.slug, m]));
  // The public side and the contractor side share these lists, so a published job shows up for homeowners.
  const projects: Project[] = [...seed.projects];
  const contractors: Contractor[] = [...seed.contractors];
  const contractorById = { get: (id: string) => contractors.find((c) => c.id === id) };
  const isPublic = (p: Project) => p.visibility !== "draft";
  const log = (entry: Pick<SimulatedNotification, "kind" | "to" | "subject" | "body"> & { reference?: string }) => {
    notifications.push({ id: `n${notifications.length + 1}`, at: now().toISOString(), reference: entry.reference ?? "", contractorId: "", delivered: false, ...entry });
  };
  const pro = createProStore({
    trades: seed.trades, services: seed.services, markets: seed.markets, cities: seed.cities,
    projects, contractors, requests, sampleOrders: seed.orders ?? [], now, code, log, emit: () => emit(),
  });

  const filterProjects = (f: ProjectFilter = {}): Project[] => {
    const current = now();
    const nowIndex = current.getFullYear() * 12 + current.getMonth();
    let list = projects.filter((p) => {
      if (!isPublic(p)) return false;
      if (f.trade && p.tradeSlug !== f.trade) return false;
      if (f.service && p.serviceSlug !== f.service) return false;
      if (f.city && p.citySlug !== f.city) return false;
      if (f.market && cityBySlug.get(p.citySlug)?.marketSlug !== f.market) return false;
      if (f.contractorId && p.contractorId !== f.contractorId) return false;
      if (f.withinMonths && nowIndex - monthIndex(p.completed) >= f.withinMonths) return false;
      return true;
    });
    const dir = f.sort === "oldest" ? 1 : -1;
    list = list.sort((a, b) => dir * (monthIndex(a.completed) - monthIndex(b.completed)) || a.id.localeCompare(b.id));
    return f.limit ? list.slice(0, f.limit) : list;
  };

  const buildPage = (citySlug: string, slug: string): CityTradePage | null => {
    const city = cityBySlug.get(citySlug);
    if (!city) return null;
    const service = seed.services.find((s) => s.slug === slug);
    const trade = seed.trades.find((t) => t.slug === slug);
    if (!service && !trade) return null;
    const projects = filterProjects(service ? { city: citySlug, service: slug } : { city: citySlug, trade: slug });
    if (projects.length === 0) return null;
    const ids = Array.from(new Set(projects.map((p) => p.contractorId)));
    return {
      city, market: marketBySlug.get(city.marketSlug)!, slug,
      label: service ? service.name : trade!.name,
      singular: service ? service.singular : `${trade!.name.toLowerCase()} job`,
      tradeSlug: service ? service.tradeSlug : trade!.slug,
      projects,
      contractors: ids.map((id) => contractorById.get(id)!).filter(Boolean),
    };
  };

  const { instantReplyFor: _unused, ...proMethods } = pro;
  void _unused;
  return {
    ...proMethods,
    listTrades: async () => seed.trades,
    listServices: async () => seed.services,
    listMarkets: async () => seed.markets,
    listCities: async () => seed.cities,
    listProjects: async (filter) => filterProjects(filter),
    getProject: async (slug) => projects.find((p) => p.slug === slug && isPublic(p)) ?? null,
    listContractors: async () => [...contractors],
    getContractor: async (slug) => contractors.find((c) => c.slug === slug) ?? null,
    getContractorById: async (id) => contractorById.get(id) ?? null,
    listCityTradePages: async () => {
      const seen = new Set<string>();
      const pages: CityTradePage[] = [];
      for (const p of projects.filter(isPublic)) {
        const key = `${p.citySlug}/${p.serviceSlug}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const page = buildPage(p.citySlug, p.serviceSlug);
        if (page) pages.push(page);
      }
      return pages;
    },
    getCityTradePage: async (citySlug, tradeSlug) => buildPage(citySlug, tradeSlug),

    createQuoteRequest: async (input) => {
      const errors = validateQuoteRequest(input);
      if (Object.keys(errors).length) throw new QuoteValidationError(errors);
      const contractor = contractorById.get(input.contractorId);
      if (!contractor) throw new Error("That company could not be found.");
      const project = input.projectId ? projects.find((p) => p.id === input.projectId && isPublic(p)) : undefined;
      // A request can only reference a project by the company receiving it.
      if (input.projectId && (!project || project.contractorId !== contractor.id)) throw new Error("That project does not belong to this company.");

      let reference = `RV-${code()}`;
      while (requests.some((r) => r.reference === reference)) reference = `RV-${code()}`;
      const at = now().toISOString();
      const request: QuoteRequest = {
        id: `q${requests.length + 1}`,
        reference,
        contractorId: contractor.id,
        projectId: project?.id,
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        postalCode: normalizePostalCode(input.postalCode),
        need: input.need.trim(),
        timeframe: input.timeframe as Timeframe,
        photoCount: input.photoCount,
        consentedAt: at,
        createdAt: at,
        status: "new",
        source: input.source === "ad" || input.source === "project" ? (project ? input.source : "profile") : project ? "project" : "profile",
        stage: "new",
        valid: true,
      };
      requests.push(request);
      const timeframe = TIMEFRAMES.find((t) => t.value === request.timeframe)!.label;
      notifications.push({
        id: `n${notifications.length + 1}`,
        at,
        reference,
        contractorId: contractor.id,
        to: contractor.name,
        subject: `New quote request ${reference}`,
        body: [
          `From ${request.name} in ${request.postalCode}.`,
          project ? `About: ${project.title}.` : "Sent from the company page.",
          `Timeframe: ${timeframe}.`,
          `Reply by: ${[request.email, request.phone].filter(Boolean).join(" or ")}.`,
          request.photoCount ? `${request.photoCount} photo${request.photoCount === 1 ? "" : "s"} attached (kept on the visitor's device in this step).` : "No photos.",
          `Need: ${request.need}`,
        ].join("\n"),
        delivered: false,
        kind: "request",
      });
      const reply = pro.instantReplyFor(contractor.id);
      if (reply) {
        log({ kind: "instant-reply", reference, to: request.phone || request.email, subject: `Instant Reply for ${reference} (simulated)`,
          body: reply.text.replace(/\[first name\]/gi, request.name.split(" ")[0]).replace(/\[company\]/gi, contractor.name) });
      }
      emit();
      return request;
    },
    listQuoteRequests: async () => [...requests],
    listNotifications: async () => [...notifications],
    subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    snapshot: () => snap,
  };
}
