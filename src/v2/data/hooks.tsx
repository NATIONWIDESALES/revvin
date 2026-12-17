import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Repository } from "./repository";
import type { City, Contractor, Market, Project, ProjectFilter, Service, Trade } from "./types";

const RepoContext = createContext<Repository | null>(null);

export function RepoProvider({ repository, children }: { repository: Repository; children: ReactNode }) {
  const client = useQueryClient();
  // Any write refreshes what the pages have read, so a new job or request shows up everywhere at once.
  useEffect(() => repository.subscribe(() => { void client.invalidateQueries({ queryKey: ["v2"] }); }), [repository, client]);
  return <RepoContext.Provider value={repository}>{children}</RepoContext.Provider>;
}

export function useRepo(): Repository {
  const repo = useContext(RepoContext);
  if (!repo) throw new Error("useRepo must be used within RepoProvider");
  return repo;
}

export interface Catalog {
  trades: Trade[]; services: Service[]; markets: Market[]; cities: City[]; contractors: Contractor[];
  trade(slug: string): Trade | undefined;
  service(slug: string): Service | undefined;
  market(slug: string): Market | undefined;
  city(slug: string): City | undefined;
  contractor(id: string): Contractor | undefined;
  /** "Maple Ridge, BC" */
  cityLabel(slug: string): string;
}

/** Reference data every page needs to label a project. */
export function useCatalog(): Catalog | undefined {
  const repo = useRepo();
  const { data } = useQuery({
    queryKey: ["v2", "catalog"],
    queryFn: async () => {
      const [trades, services, markets, cities, contractors] = await Promise.all([
        repo.listTrades(), repo.listServices(), repo.listMarkets(), repo.listCities(), repo.listContractors(),
      ]);
      return { trades, services, markets, cities, contractors };
    },
  });
  return useMemo(() => {
    if (!data) return undefined;
    const by = <T,>(list: T[], key: (item: T) => string) => new Map(list.map((i) => [key(i), i]));
    const trades = by(data.trades, (t) => t.slug), services = by(data.services, (s) => s.slug);
    const markets = by(data.markets, (m) => m.slug), cities = by(data.cities, (c) => c.slug), contractors = by(data.contractors, (c) => c.id);
    return {
      ...data,
      trade: (s) => trades.get(s as Trade["slug"]), service: (s) => services.get(s), market: (s) => markets.get(s as Market["slug"]),
      city: (s) => cities.get(s), contractor: (id) => contractors.get(id),
      cityLabel: (s) => { const c = cities.get(s); return c ? `${c.name}, ${markets.get(c.marketSlug)?.region ?? ""}` : ""; },
    };
  }, [data]);
}

export function useProjects(filter: ProjectFilter = {}, enabled = true) {
  const repo = useRepo();
  return useQuery<Project[]>({ queryKey: ["v2", "projects", filter], queryFn: () => repo.listProjects(filter), enabled });
}

export function useProject(slug: string | undefined) {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "project", slug], queryFn: () => repo.getProject(slug ?? ""), enabled: Boolean(slug) });
}

export function useContractor(slug: string | undefined) {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "contractor", slug], queryFn: () => repo.getContractor(slug ?? ""), enabled: Boolean(slug) });
}

export function useCityTradePage(city: string | undefined, trade: string | undefined) {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "city-trade", city, trade], queryFn: () => repo.getCityTradePage(city ?? "", trade ?? ""), enabled: Boolean(city && trade) });
}

export function useCityTradePages() {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "city-trade-pages"], queryFn: () => repo.listCityTradePages() });
}

/** The simulated signed-in business, or null when none has been set up in this tab. */
export function useAccount() {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "pro", "account"], queryFn: () => repo.getAccount() });
}
export function useJobDraft() {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "pro", "draft"], queryFn: () => repo.getDraft() });
}
export function useOwnProjects() {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "pro", "projects"], queryFn: () => repo.listOwnProjects() });
}
export function useOwnProject(id: string | undefined) {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "pro", "project", id], queryFn: () => repo.getOwnProject(id ?? ""), enabled: Boolean(id) });
}
export function useOrders() {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "pro", "orders"], queryFn: () => repo.listOrders() });
}
export function useOrder(id: string | undefined) {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "pro", "order", id], queryFn: () => repo.getOrder(id ?? ""), enabled: Boolean(id) });
}
export function useLeads() {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "pro", "leads"], queryFn: () => repo.listLeads() });
}

export function useReviews(filter: { contractorId?: string; projectId?: string }, enabled = true) {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "reviews", filter], queryFn: () => repo.listReviews(filter), enabled });
}
export function useReviewRequests() {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "pro", "review-requests"], queryFn: () => repo.listReviewRequests() });
}
export function useReviewPage(token: string | undefined) {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "review-page", token], queryFn: () => repo.getReviewPage(token ?? ""), enabled: Boolean(token) });
}
export function useAnalytics() {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "pro", "analytics"], queryFn: () => repo.getAnalytics() });
}
export function useAdminOrders() {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "admin", "orders"], queryFn: () => repo.adminListOrders() });
}
export function useAdminState() {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "admin", "state"], queryFn: () => repo.getAdminState() });
}
export function useAdminRequests() {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "admin", "requests"], queryFn: () => repo.adminListRequests() });
}
export function useAdminContractors() {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "admin", "contractors"], queryFn: () => repo.adminListContractors() });
}
export function useSocialQueue() {
  const repo = useRepo();
  return useQuery({ queryKey: ["v2", "admin", "social"], queryFn: () => repo.listSocialQueue() });
}
