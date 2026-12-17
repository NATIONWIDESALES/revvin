import { V2_ROOT } from "./config";
import { HOW_IT_WORKS, LEGAL_DOCS } from "./content/legal";
import type { Seed } from "./data/repository";

/**
 * 2.0 pages are held out of the published sitemap until launch. Nothing reads this
 * flag outside src/v2 yet: turning it on is a launch step, together with adding these
 * paths to the site's sitemap and prerender list.
 */
export const V2_SITEMAP_PUBLISHED = false;

/** Every indexable 2.0 address, from the same data the pages use. App, admin, review and embed pages are left out. */
export function v2SitemapPaths(seed: Seed): string[] {
  const cityPages = new Set(seed.projects.map((p) => `${V2_ROOT}/cities/${p.citySlug}/${p.serviceSlug}`));
  return [
    V2_ROOT, `${V2_ROOT}/explore`, `${V2_ROOT}/pros`, `${V2_ROOT}/pros/try`, `${V2_ROOT}/pricing`,
    `${V2_ROOT}/${HOW_IT_WORKS.slug}`, ...LEGAL_DOCS.map((d) => `${V2_ROOT}/legal/${d.slug}`),
    ...seed.projects.map((p) => `${V2_ROOT}/projects/${p.slug}`),
    ...seed.contractors.map((c) => `${V2_ROOT}/companies/${c.slug}`),
    ...cityPages,
  ];
}
