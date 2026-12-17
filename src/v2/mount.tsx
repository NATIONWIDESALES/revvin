import { createRoot } from "react-dom/client";
import { isLegacyPath } from "./config";

/** The demo must never be indexed, and must not inherit the v1 page identity. */
export function markDocumentPrivate(doc: Document = document) {
  let robots = doc.querySelector('meta[name="robots"]');
  if (!robots) { robots = doc.createElement("meta"); robots.setAttribute("name", "robots"); doc.head.appendChild(robots); }
  robots.setAttribute("content", "noindex, nofollow, noarchive");
  doc.querySelectorAll('link[rel="canonical"], script[type="application/ld+json"]').forEach((el) => el.remove());
  doc.title = "REVVIN 2.0 demo";
}

/**
 * Entry for both unpublished trees. /v2 is REVVIN 2.0; /v2-preview is the earlier
 * Project Boost walkthrough. Each loads only its own code and styles.
 */
export async function mountV2(root: HTMLElement, pathname: string = window.location.pathname) {
  markDocumentPrivate();
  root.replaceChildren();
  const App = (isLegacyPath(pathname) ? await import("./legacy/app") : await import("./app")).default;
  createRoot(root).render(<App />);
}
