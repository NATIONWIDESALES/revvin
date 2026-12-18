/**
 * REVVIN pilot: the Phase One purchase path, kept private. Everything under
 * src/pilot is tester-only: sample work, a simulated owner claim and a
 * browser-only test store. It mounts on preview and local hosts only.
 */
import { isPreviewHost } from "@/v2/config";

export const PILOT_ROOT = "/pilot";

/** /pilot and anything nested under it. "/pilots" and "/pilot-x" are not part of this tree. */
export function isPilotPath(pathname: string): boolean {
  return pathname === PILOT_ROOT || pathname.startsWith(`${PILOT_ROOT}/`);
}

/** The single gate used by the app entry: pilot path on a preview host. Fails closed everywhere else. */
export function shouldMountPilot(pathname: string, hostname: string): boolean {
  return isPilotPath(pathname) && isPreviewHost(hostname);
}

export const paths = {
  home: (section?: "product" | "website" | "trades") => `${PILOT_ROOT}${section ? `#${section}` : ""}`,
  /** The homeowner front door, moved off the home page. */
  homeowners: () => `${PILOT_ROOT}/homeowners`,
  pricing: () => `${PILOT_ROOT}/pricing`,
  tools: () => `${PILOT_ROOT}/tools`,
  /** The website builder. `trade` is one of the fixed trade keys, never typed text. */
  start: (trade?: string) => `${PILOT_ROOT}/start${trade ? `?trade=${trade}` : ""}`,
  /** A business website as a homeowner sees it. `ws` is "demo" or "mine". */
  site: (ws: string) => `${PILOT_ROOT}/site/${ws}`,
  customerQuote: (ws: string, jobId: string) => `${PILOT_ROOT}/site/${ws}/estimate/${jobId}`,
  desk: (ws: string, section?: "requests" | "customers" | "estimates" | "calendar" | "invoices" | "website" | "promotion") => `${PILOT_ROOT}/app/${ws}${section ? `/${section}` : ""}`,
  job: (ws: string, jobId: string, step?: string) => `${PILOT_ROOT}/app/${ws}/jobs/${jobId}${step ? `?step=${step}` : ""}`,
  jobNew: (ws: string, customerId?: string) => `${PILOT_ROOT}/app/${ws}/jobs/new${customerId ? `?customer=${customerId}` : ""}`,
  jobPromote: (ws: string, jobId: string) => `${PILOT_ROOT}/app/${ws}/jobs/${jobId}/promote`,
  work: (filter?: { trade?: string; metro?: string }) => {
    const q = new URLSearchParams();
    if (filter?.trade) q.set("trade", filter.trade);
    if (filter?.metro) q.set("metro", filter.metro);
    const s = q.toString();
    return `${PILOT_ROOT}/work${s ? `?${s}` : ""}`;
  },
  workDetail: (slug: string) => `${PILOT_ROOT}/work/${slug}`,
  pros: () => `${PILOT_ROOT}/pros`,
  roofersPhoenix: () => `${PILOT_ROOT}/roofers/phoenix`,
  newProject: (preset?: "phoenix-roofing") => `${PILOT_ROOT}/projects/new${preset ? `?for=${preset}` : ""}`,
  sample: () => `${PILOT_ROOT}/projects/sample`,
  preview: () => `${PILOT_ROOT}/projects/new?step=preview`,
  claim: (next: "save" | "review") => `${PILOT_ROOT}/claim?next=${next}`,
  review: (projectId?: string) => `${PILOT_ROOT}/review${projectId ? `?project=${projectId}` : ""}`,
  myPage: () => `${PILOT_ROOT}/my-page`,
  myProject: (id: string) => `${PILOT_ROOT}/my-page/${id}`,
  inbox: () => `${PILOT_ROOT}/inbox`,
  business: (slug: string) => `${PILOT_ROOT}/business/${slug}`,
  /** Private links carry their token after the #, which browsers never send to a server. */
  approve: (token: string) => `${PILOT_ROOT}/approve#${token}`,
  withdraw: (token: string) => `${PILOT_ROOT}/withdraw#${token}`,
  tester: () => `${PILOT_ROOT}/tester`,
  promoTest: () => `${PILOT_ROOT}/tester/promotion`,
  ops: () => `${PILOT_ROOT}/ops`,
  checkout: (orderId: string) => `${PILOT_ROOT}/checkout/${orderId}`,
  order: (orderId: string) => `${PILOT_ROOT}/orders/${orderId}`,
  results: (orderId: string) => `${PILOT_ROOT}/results/${orderId}`,
  report: () => `${PILOT_ROOT}/report`,
  guide: () => `${PILOT_ROOT}/guide`,
};
