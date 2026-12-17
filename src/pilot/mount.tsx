import { createRoot } from "react-dom/client";
import { markDocumentPrivate } from "@/v2/mount";

/** Entry for the private /pilot tree. Marks the document noindex before anything renders. */
export async function mountPilot(root: HTMLElement) {
  markDocumentPrivate();
  document.title = "REVVIN pilot";
  root.style.minHeight = "100vh";
  root.replaceChildren();
  const App = (await import("./app")).default;
  createRoot(root).render(<App />);
}
