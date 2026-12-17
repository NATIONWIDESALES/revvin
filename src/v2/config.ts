/**
 * REVVIN 2.0 demo. Everything under src/v2 is a self-contained, unpublished
 * product preview: local fixtures, in-memory state, no backend, no tracking.
 */
/** Legacy single-flow demo (Project Boost walkthrough). Kept until the contractor side is rebuilt under /v2. */
export const V2_BASE = "/v2-preview";
/** REVVIN 2.0 route tree. */
export const V2_ROOT = "/v2";

export const PRICE = 399;
export const MEDIA = 245;
export const SERVICE = 154;
export const ACTIVE_DAYS = 7;

export function isV2Path(pathname: string): boolean {
  return isLegacyPath(pathname) || isRootPath(pathname);
}

export function isLegacyPath(pathname: string): boolean {
  return pathname === V2_BASE || pathname.startsWith(`${V2_BASE}/`);
}

/** /v2 and anything nested under it. "/v2x" and "/v2-preview" are not part of this tree. */
export function isRootPath(pathname: string): boolean {
  return pathname === V2_ROOT || pathname.startsWith(`${V2_ROOT}/`);
}

const STATIC_SUFFIXES = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];
const LIVE_ZONES = ["lovableproject.com", "lovableproject-dev.com"];
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/**
 * True only for local development and Lovable preview hosts. Anything else,
 * including the published site and custom domains, is treated as production,
 * so the demo fails closed there.
 */
export function isPreviewHost(hostname: string): boolean {
  const h = (hostname || "").toLowerCase();
  if (h === "localhost" || h === "127.0.0.1" || h === "[::1]") return true;
  for (const zone of LIVE_ZONES) {
    if (h.endsWith(`.${zone}`)) return true;
  }
  const suffix = STATIC_SUFFIXES.find((s) => h.endsWith(s));
  if (!suffix) return false;
  const labels = h.slice(0, -suffix.length).split(".");
  const first = labels[0];
  if (labels.length === 1) {
    if (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(first)) return true;
    if (new RegExp(`^project--${UUID}-dev$`).test(first)) return true;
    return false;
  }
  if (labels.length === 2) {
    if (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(first)) return true;
    return new RegExp(`^live--${UUID}(?:-thr[_-][a-z0-9]+)?$`).test(first);
  }
  return false;
}

/** The single gate used by the app entry: demo path on a preview host. */
export function shouldMountV2(pathname: string, hostname: string): boolean {
  return isV2Path(pathname) && isPreviewHost(hostname);
}
