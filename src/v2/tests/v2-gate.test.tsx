import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { isLegacyPath, isPreviewHost, isV2Path, shouldMountV2, V2_ROOT } from "@/v2/config";
import { markDocumentPrivate } from "@/v2/mount";
import { paths } from "@/v2/lib/paths";

const PROJECT = "de0a9add-7588-4099-aa08-7ea656637857";
const PREVIEW_HOSTS = [
  "localhost", "127.0.0.1",
  `id-preview--${PROJECT}.lovable.app`,
  // Draft previews: a numbered or named draft sits between "preview" and the project.
  `id-preview-2--${PROJECT}.lovable.app`, `id-preview-6--${PROJECT}.lovable.app`, `id-preview-12--${PROJECT}.lovable.app`, `id-preview-ab3f--${PROJECT}.lovable.app`,
  "preview--revvin.lovable.app", "preview-2--revvin.lovable.app", "preview-17--revvin.lovable.app",
  `project--${PROJECT}-dev.lovable.app`, `${PROJECT}.lovableproject.com`, `live--${PROJECT}.acme.lovable.app`,
];
const PUBLISHED_HOSTS = [
  "revvin.co", "www.revvin.co", "revvin.lovable.app", `project--${PROJECT}.lovable.app`,
  "evil-id-preview--x.example.com", "id-preview--x.lovable.app.evil.com", "id-preview-2--x.lovable.app.evil.com", "id-preview-2.lovable.app", "xid-preview-2--x.lovable.app", "",
];
const ROUTES = [
  V2_ROOT, "/v2/", paths.explore(), paths.project("x"), paths.company("x"), paths.cityTrade("maple-ridge", "paver-patios"), paths.pros(), paths.prosTry(), paths.prosStart(),
  "/v2/pricing", paths.pro(), paths.proBoost("x"), paths.proResults("x"), paths.proRequests(), paths.admin(), paths.adminOrder("x"), paths.review("x"), paths.legal("refunds"), paths.howItWorks(), paths.embed("x"), "/v2/anything/else", "/v2-preview", "/v2-preview/promote",
];

describe("REVVIN 2.0 preview-only gate", () => {
  it("opens every /v2 route on local, preview and draft preview hosts", () => {
    for (const host of PREVIEW_HOSTS) {
      expect(isPreviewHost(host), host).toBe(true);
      for (const route of ROUTES) expect(shouldMountV2(route.split("?")[0], host), `${host}${route}`).toBe(true);
    }
    // The address reported as broken on 2026-12-17.
    expect(shouldMountV2("/v2", `id-preview-2--${PROJECT}.lovable.app`)).toBe(true);
  });

  it("shows page not found for every /v2 route on the published site and look-alike hosts", () => {
    for (const host of PUBLISHED_HOSTS) {
      expect(isPreviewHost(host), host).toBe(false);
      for (const route of ROUTES) expect(shouldMountV2(route.split("?")[0], host), `${host}${route}`).toBe(false);
    }
  });

  it("matches only /v2, the retired /v2-preview and their nested paths", () => {
    for (const path of ["/", "/pricing", "/v2x", "/v22", "/v2-previews", "/V2", "/b/v2", "/b/v2-preview"]) expect(isV2Path(path), path).toBe(false);
    expect(isLegacyPath("/v2-preview") && isLegacyPath("/v2-preview/report")).toBe(true);
    expect(isLegacyPath("/v2/explore")).toBe(false);
    expect(shouldMountV2("/pricing", "localhost")).toBe(false);
  });

  it("retires the old demo: its code is gone and the entry sends /v2-preview to /v2", () => {
    expect(existsSync("src/v2/legacy")).toBe(false);
    const mount = readFileSync("src/v2/mount.tsx", "utf8");
    expect(mount).toMatch(/isLegacyPath\(pathname\)\) window\.history\.replaceState\(null, "", V2_ROOT\)/);
    expect(mount).not.toMatch(/legacy\//);
    expect(readFileSync("src/main.tsx", "utf8")).toMatch(/import\("\.\/v2\/mount"\)/);
    expect(readFileSync("src/App.tsx", "utf8")).not.toMatch(/v2/i);
  });

  it("keeps every /v2 and /v2-preview path from loading the Google tag, and only those", () => {
    const html = readFileSync("index.html", "utf8");
    const doc = new DOMParser().parseFromString(html, "text/html");
    const code = doc.querySelector("script#google-tag-loader")!.textContent!;
    const loads = (pathname: string) => {
      const target = new DOMParser().parseFromString(html, "text/html");
      new Function("document", "location", code)(target, { pathname });
      return target.querySelectorAll('script[src*="googletagmanager"]').length;
    };
    expect(doc.head.querySelector("script#google-tag-loader")).not.toBeNull();
    expect(doc.querySelectorAll("script[src]:not([type='module'])")).toHaveLength(0);
    expect(html).not.toMatch(/connect\.facebook|fbevents|oaistatic|plausible\.io/);
    for (const path of [...ROUTES.map((r) => r.split("?")[0]), "/", "/pricing", "/v2-previews", "/V2-PREVIEW", "/b/v2-preview", "/v2x", "/b/v2"]) {
      expect(loads(path), path).toBe(isV2Path(path) ? 0 : 1);
    }
    expect(loads("/v2")).toBe(0);
    expect(loads("/")).toBe(1);
  });

  it("marks the document noindex and drops the 1.0 canonical and structured data", () => {
    document.head.innerHTML = '<link rel="canonical" href="/"><script type="application/ld+json">{}</script><title>Revvin</title>';
    markDocumentPrivate(document);
    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain("noindex, nofollow");
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.querySelector('script[type="application/ld+json"]')).toBeNull();
  });
});
