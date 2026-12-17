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
};
