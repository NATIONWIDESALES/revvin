import { V2_ROOT } from "../config";

const qs = (params: Record<string, string | undefined>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) s.set(k, v);
  const out = s.toString();
  return out ? `?${out}` : "";
};

export const paths = {
  home: () => V2_ROOT,
  explore: (params: { trade?: string; market?: string; city?: string; within?: string; sort?: string; view?: string } = {}) => `${V2_ROOT}/explore${qs(params)}`,
  project: (slug: string) => `${V2_ROOT}/projects/${slug}`,
  company: (slug: string) => `${V2_ROOT}/companies/${slug}`,
  cityTrade: (city: string, trade: string) => `${V2_ROOT}/cities/${city}/${trade}`,
  pros: () => `${V2_ROOT}/pros`,
  prosTry: () => `${V2_ROOT}/pros/try`,
  prosStart: () => `${V2_ROOT}/pros/start`,
  pricing: (currency?: string) => `${V2_ROOT}/pricing${qs({ currency })}`,
  pro: () => `${V2_ROOT}/pro`,
  proNewJob: () => `${V2_ROOT}/pro/projects/new`,
  proJob: (id: string) => `${V2_ROOT}/pro/projects/${id}`,
  proBoost: (projectId: string) => `${V2_ROOT}/pro/boost/${projectId}`,
  proBoosts: () => `${V2_ROOT}/pro/boosts`,
  proCampaign: (orderId: string) => `${V2_ROOT}/pro/boosts/${orderId}`,
  proResults: (orderId: string) => `${V2_ROOT}/pro/results/${orderId}`,
  proRequests: () => `${V2_ROOT}/pro/requests`,
  proProfile: () => `${V2_ROOT}/pro/profile`,
  proBilling: () => `${V2_ROOT}/pro/billing`,
  proSign: (id: string) => `${V2_ROOT}/pro/projects/${id}/sign`,
  proInsights: () => `${V2_ROOT}/pro/insights`,
  proAccount: () => `${V2_ROOT}/pro/account`,
  proWebsite: () => `${V2_ROOT}/pro/website`,
  proGrowth: () => `${V2_ROOT}/pro/growth`,
  admin: (state?: string) => `${V2_ROOT}/admin${qs({ state })}`,
  adminOrder: (id: string) => `${V2_ROOT}/admin/orders/${id}`,
  adminContractors: () => `${V2_ROOT}/admin/contractors`,
  adminRequests: () => `${V2_ROOT}/admin/requests`,
  adminSocial: () => `${V2_ROOT}/admin/social`,
  adminSite: () => `${V2_ROOT}/admin/site`,
  review: (token: string) => `${V2_ROOT}/review/${token}`,
  legal: (slug: string) => `${V2_ROOT}/legal/${slug}`,
  howItWorks: () => `${V2_ROOT}/how-it-works`,
  embed: (slug: string) => `${V2_ROOT}/embed/${slug}`,
};
