import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { blockFramedPage } from "./lib/frameProtection";
import { installChunkRecovery } from "./lib/chunkRecovery";
import { captureFirstTouch } from "./lib/firstTouch";
import { shouldMountV2 } from "./v2/config";
import { shouldMountPilot } from "./pilot/config";
import { ResizeObserver as CompatibleResizeObserver } from "@juggle/resize-observer";

// Radix size measurement is used on pages that never load the slider.
if (typeof window !== "undefined" && typeof window.ResizeObserver !== "function") {
  window.ResizeObserver = CompatibleResizeObserver;
}

installChunkRecovery();

const root = document.getElementById("root");

// Unpublished REVVIN 2.0 demo: preview and local hosts only. It loads its own
// module and router, so no v1 layout, auth, analytics or pixel code mounts.
// On the published site this is false and /v2-preview falls through to 404.
if (root && shouldMountV2(window.location.pathname, window.location.hostname)) {
  void import("./v2/mount").then((m) => m.mountV2(root));
} else if (root && shouldMountPilot(window.location.pathname, window.location.hostname)) {
  // Private pilot under /pilot: same preview-only rule, its own module, nothing from 1.0 mounted.
  void import("./pilot/mount").then((m) => m.mountPilot(root));
} else {
  captureFirstTouch(window.location.href);

  // Prerendered pages ship the real page markup (data-ssr), so React attaches to
  // it instead of replacing it. Anything else renders from scratch.
  if (blockFramedPage(window.location.pathname)) {
    root?.replaceChildren();
  } else if (root?.dataset.ssr === "1") {
    hydrateRoot(root, <App />);
  } else if (root) {
    createRoot(root).render(<App />);
  }
}
