import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Repository } from "./repository";
import type { City, Contractor, Market, Project, ProjectFilter, Service, Trade } from "./types";

const RepoContext = createContext<Repository | null>(null);

export function RepoProvider({ repository, children }: { repository: Repository; children: ReactNode }) {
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
