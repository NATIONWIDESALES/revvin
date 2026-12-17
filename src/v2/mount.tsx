import { createRoot } from "react-dom/client";
import { isLegacyPath, V2_ROOT } from "./config";

/** The demo must never be indexed, and must not inherit the v1 page identity. */
export function markDocumentPrivate(doc: Document = document) {
  let robots = doc.querySelector('meta[name="robots"]');
  if (!robots) { robots = doc.createElement("meta"); robots.setAttribute("name", "robots"); doc.head.appendChild(robots); }
  robots.setAttribute("content", "noindex, nofollow, noarchive");
  doc.querySelectorAll('link[rel="canonical"], script[type="application/ld+json"]').forEach((el) => el.remove());
  doc.title = "REVVIN preview";
}

/**
 * Entry for the unpublished /v2 tree. The retired /v2-preview address is sent to /v2
 * before the app starts, so old links keep working in previews.
 */
export async function mountV2(root: HTMLElement, pathname: string = window.location.pathname) {
  markDocumentPrivate();
  // Keep the page full height while the 2.0 code loads, so nothing jumps when it arrives.
  root.style.minHeight = "100vh";
  root.replaceChildren();
  if (isLegacyPath(pathname)) window.history.replaceState(null, "", V2_ROOT);
  const App = (await import("./app")).default;
  createRoot(root).render(<App />);
}
