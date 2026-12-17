import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { isPreviewHost, isV2Path, shouldMountV2, PRICE, MEDIA, SERVICE } from "@/v2/config";
import { COMPANIES, PROJECTS } from "@/v2/data";
import {
  EMPTY_DRAFT, NO_APPROVALS, SCENARIOS, approvalsValid, draftHash, filterProjects, looksLikeStreetAddress,
  placeOrder, reportTotals, validateDraft, validateEstimate, type Draft,
} from "@/v2/logic";
import { V2App, markDocumentPrivate } from "@/v2/mount";

// jsdom has no scrolling; the demo scrolls to the top on each page change.
beforeAll(() => { window.scrollTo = () => {}; });

const draft: Draft = { source: "own", company: "Test Roofing", work: "Tile roof reset", city: "Mesa", scope: "Lifted and reset the tile over new underlayment.", photoUrl: "blob:one", photoLabel: "a.jpg" };

describe("v2 demo host gate", () => {
  it("never mounts on the published site or custom domains", () => {
    for (const host of ["revvin.co", "www.revvin.co", "revvin.lovable.app", "project--de0a9add-7588-4099-aa08-7ea656637857.lovable.app", "evil-id-preview--x.example.com", "id-preview--x.lovable.app.evil.com", ""]) {
      expect(isPreviewHost(host), host).toBe(false);
      expect(shouldMountV2("/v2-preview", host), host).toBe(false);
    }
  });

  it("mounts on local and Lovable preview hosts", () => {
    for (const host of [
      "localhost", "127.0.0.1",
      "id-preview--de0a9add-7588-4099-aa08-7ea656637857.lovable.app",
      "id-preview-6--de0a9add-7588-4099-aa08-7ea656637857.lovable.app",
      "preview--revvin.lovable.app",
      "project--de0a9add-7588-4099-aa08-7ea656637857-dev.lovable.app",
      "de0a9add-7588-4099-aa08-7ea656637857.lovableproject.com",
      "live--de0a9add-7588-4099-aa08-7ea656637857.acme.lovable.app",
    ]) expect(isPreviewHost(host), host).toBe(true);
  });

  it("matches only the demo path and its nested paths", () => {
    expect(isV2Path("/v2-preview")).toBe(true);
    expect(isV2Path("/v2-preview/promote")).toBe(true);
    expect(isV2Path("/v2-previews")).toBe(false);
    expect(isV2Path("/")).toBe(false);
    expect(shouldMountV2("/pricing", "localhost")).toBe(false);
  });

  it("keeps the demo out of the v1 router, sitemap and tracking", () => {
    expect(readFileSync("src/App.tsx", "utf8")).not.toMatch(/v2/i);
    expect(readFileSync("src/main.tsx", "utf8")).toMatch(/import\("\.\/v2\/mount"\)/);
    for (const file of ["mount.tsx", "ui.tsx", "state.tsx", "pages/Promote.tsx", "pages/Report.tsx", "pages/Discover.tsx", "pages/ProjectDetail.tsx", "pages/CompanyProfile.tsx", "pages/CreateProfile.tsx"]) {
      const src = readFileSync(`src/v2/${file}`, "utf8");
      expect(src, file).not.toMatch(/from "@\//);
      expect(src, file).not.toMatch(/fetch\(|supabase|localStorage|sessionStorage|gtag|fbq|track\(/);
      expect(src, file).not.toContain("\u2014");
    }
  });

  it("marks the document noindex and drops the v1 canonical", () => {
    document.head.innerHTML = '<link rel="canonical" href="https://revvin.co/"><title>Revvin</title>';
    markDocumentPrivate(document);
    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain("noindex, nofollow");
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
  });
});

describe("v2 demo fixtures and search", () => {
  it("has six or more projects across three companies, three cities and three roof types", () => {
    expect(PROJECTS.length).toBeGreaterThanOrEqual(6);
    expect(COMPANIES).toHaveLength(3);
    expect(new Set(PROJECTS.map((p) => p.city))).toEqual(new Set(["Phoenix", "Mesa", "Scottsdale"]));
    expect(new Set(PROJECTS.map((p) => p.materialKey))).toEqual(new Set(["tile", "shingle", "flat"]));
    expect(new Set(PROJECTS.map((p) => p.image)).size).toBe(PROJECTS.length);
    expect(PROJECTS[0]).toMatchObject({ title: "Original tile. New underlayment.", city: "Phoenix", duration: "4 days", companySlug: "arroyo-roofing" });
  });

  it("filters by city, roof, work and text, and can come back empty", () => {
    expect(filterProjects(PROJECTS, { city: "Mesa" }).every((p) => p.city === "Mesa")).toBe(true);
    expect(filterProjects(PROJECTS, { material: "flat", city: "Phoenix" }).map((p) => p.slug)).toEqual(["a-flat-roof-that-drains"]);
    expect(filterProjects(PROJECTS, { q: "arroyo" }, () => "Arroyo Roofing")).toHaveLength(PROJECTS.length);
    expect(filterProjects(PROJECTS, { q: "underlayment tile" })[0].slug).toBe("original-tile-new-underlayment");
    expect(filterProjects(PROJECTS, { city: "Scottsdale", material: "flat" })).toEqual([]);
  });
});

describe("v2 demo promotion rules", () => {
  it("prices Project Boost at $399 as $245 media plus $154 service", () => {
    expect(PRICE).toBe(399);
    expect(MEDIA + SERVICE).toBe(PRICE);
    expect([MEDIA, SERVICE]).toEqual([245, 154]);
  });

  it("requires a photo, company, work, area and scope, and refuses a street address", () => {
    expect(Object.keys(validateDraft(EMPTY_DRAFT)).sort()).toEqual(["city", "company", "photo", "scope", "work"]);
    expect(validateDraft(draft)).toEqual({});
    expect(validateDraft({ ...draft, city: "1234 E Main St" }).city).toBeTruthy();
    expect(looksLikeStreetAddress("Near 4821 N Central Ave")).toBe(true);
    expect(looksLikeStreetAddress("North Central Phoenix")).toBe(false);
  });

  it("needs both approvals and drops them when the ad changes", () => {
    const given = { business: true, homeowner: true, hash: draftHash(draft) };
    expect(approvalsValid(NO_APPROVALS, draft)).toBe(false);
    expect(approvalsValid({ ...given, homeowner: false }, draft)).toBe(false);
    expect(approvalsValid(given, draft)).toBe(true);
    expect(approvalsValid(given, { ...draft, scope: draft.scope + " And new flashing." })).toBe(false);
    expect(approvalsValid(given, { ...draft, photoUrl: "blob:two" })).toBe(false);
    expect(approvalsValid(given, null)).toBe(false);
  });

  it("places one order per ad and returns the first on a repeat", () => {
    const first = placeOrder([], draft, new Date("2026-12-16T00:00:00Z"));
    expect(first.duplicate).toBe(false);
    expect(first.order.id).toBe("DEMO-1001");
    const again = placeOrder(first.orders, draft, new Date("2026-12-16T00:01:00Z"));
    expect(again.duplicate).toBe(true);
    expect(again.orders).toHaveLength(1);
    expect(again.order).toBe(first.order);
    const other = placeOrder(first.orders, { ...draft, work: "Flat roof recoat" }, new Date());
    expect(other.orders.map((o) => o.id)).toEqual(["DEMO-1001", "DEMO-1002"]);
  });

  it("validates the estimate request, including permission", () => {
    const ok = { scope: "Tile underlayment", area: "Phoenix", timing: "Within a month", name: "Jordan Example", email: "jordan@example.com", permission: true };
    expect(validateEstimate(ok)).toEqual({});
    expect(validateEstimate({ ...ok, permission: false }).permission).toBeTruthy();
    expect(validateEstimate({ ...ok, email: "nope" }).email).toBeTruthy();
    expect(validateEstimate({ ...ok, timing: "" }).timing).toBeTruthy();
  });
});

describe("v2 demo report", () => {
  it("counts 5 submissions minus 1 duplicate and 1 outside area as 3 valid at $133", () => {
    const s = SCENARIOS.find((x) => x.key === "sample")!;
    expect([s.paid, s.mediaSpent, s.service, s.forms, s.duplicates, s.outsideArea, s.estimates]).toEqual([399, 245, 154, 5, 1, 1, 2]);
    expect(reportTotals(s)).toEqual({ refund: 0, netPaid: 399, valid: 3, costPerValid: 133 });
  });

  it("shows no cost per request with zero results and refunds unused media on partial delivery", () => {
    expect(reportTotals(SCENARIOS.find((x) => x.key === "zero")!)).toMatchObject({ valid: 0, costPerValid: null, refund: 0 });
    const partial = reportTotals(SCENARIOS.find((x) => x.key === "partial")!);
    expect(partial.refund).toBe(84);
    expect(partial.netPaid).toBe(315);
  });
});

describe("v2 demo pages", () => {
  const at = (entry: string) => render(<V2App Router={(({ children }: { children?: React.ReactNode }) => <MemoryRouter initialEntries={[entry]}>{children}</MemoryRouter>) as never} />);

  it("shows the discovery page with an empty state that resets", () => {
    at("/v2-preview?city=Scottsdale&material=flat");
    expect(screen.getByRole("heading", { level: 1, name: "See who did the work." })).toBeInTheDocument();
    expect(screen.getByText("No projects match that yet.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show all projects" }));
    expect(screen.getAllByRole("article")).toHaveLength(PROJECTS.length);
  });

  it("opens the featured project by direct link with what stayed, changed and why", () => {
    at("/v2-preview/projects/original-tile-new-underlayment");
    expect(screen.getByRole("heading", { level: 1, name: "Original tile. New underlayment." })).toBeInTheDocument();
    for (const h of ["What stayed", "What changed", "Why"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ask Arroyo Roofing for an estimate" })).toBeInTheDocument();
    expect(screen.getByText("4 days")).toBeInTheDocument();
  });

  it("labels the sponsor and hides other companies on a sponsored project", () => {
    at("/v2-preview/projects/original-tile-new-underlayment?sponsored=1");
    expect(screen.getByText("REVVIN Sponsored")).toBeInTheDocument();
    expect(screen.getByText("Paid for by Arroyo Roofing")).toBeInTheDocument();
    expect(screen.queryByText(/Palo Brea|Ocotillo/)).toBeNull();
  });

  it("sends a direct link to a later step back to the start of the flow", () => {
    at("/v2-preview/promote?step=confirm");
    expect(screen.getByRole("heading", { level: 1, name: "Start with one finished job." })).toBeInTheDocument();
  });

  it("carries the example job into the ad, requires approvals, and places a single order", async () => {
    at("/v2-preview/promote");
    fireEvent.click(screen.getAllByRole("button", { name: "Preview my ad" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Preview with the example job" }));
    expect(screen.getByText("Sponsored. Paid for by Arroyo Roofing")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue to terms" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Both approvals are needed");
    for (const box of screen.getAllByRole("checkbox")) fireEvent.click(box);
    fireEvent.click(screen.getByRole("button", { name: "Continue to terms" }));
    expect(screen.getByRole("heading", { level: 1, name: "Confirm the order." })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox"));
    const place = screen.getByRole("button", { name: /Place simulated order/ });
    fireEvent.click(place); fireEvent.click(place);
    expect(await screen.findByRole("heading", { level: 1, name: "Simulated order placed." }, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText(/DEMO-1001/)).toBeInTheDocument();
    expect(screen.queryByText(/DEMO-1002/)).toBeNull();
  });

  it("renders the sample statement with a working outcome update", () => {
    at("/v2-preview/report");
    expect(screen.getByText("Sample statement")).toBeInTheDocument();
    const requests = screen.getByRole("heading", { name: "Estimate requests" }).closest("section")!;
    expect(within(requests).getByText("$133")).toBeInTheDocument();
    expect(screen.getByText("Unknown", { selector: "td" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Jobs won"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Update outcome" }));
    expect(screen.getByText("Outcome updated for this demo session.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "No requests" }));
    expect(screen.getByText("Not applicable")).toBeInTheDocument();
  });
});
