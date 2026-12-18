import { describe, expect, it, beforeAll, beforeEach } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import PilotRoot from "@/pilot/app";
import { isPilotPath, paths, shouldMountPilot } from "@/pilot/config";
import { ILLUSTRATION } from "@/pilot/data/catalog";
import { adFromDraft, missingDetails, pageFromDraft } from "@/pilot/data/model";
import { DEFAULT_OFFER, formatUsd, OFFERS } from "@/pilot/data/offers";
import { fitWithin, photoProblem } from "@/pilot/data/photo";
import { createPilotRepository, emptyDraft, memoryStore, resilientStore, type PilotRepository } from "@/pilot/data/repository";
import type { ProjectDraft } from "@/pilot/data/types";
import { setSession } from "@/pilot/data/session";
import { fakeServer } from "./fakeServer";
import { asksMaterials, hasStreetAddress, isPaidEligible, isValidDraft, validateDraft } from "@/pilot/data/validation";

const PROJECT = "de0a9add-7588-4099-aa08-7ea656637857";
const ROUTES = [paths.home(), paths.work(), paths.workDetail("x"), paths.pros(), paths.roofersPhoenix(), paths.newProject(), paths.sample(), paths.claim("save"), paths.review(), paths.myPage(), paths.myProject("x")].map((r) => r.split("?")[0]);
const NOW = new Date("2026-12-17T12:00:00Z");

const roofDraft = (patch: Partial<ProjectDraft> = {}): ProjectDraft => emptyDraft({
  businessName: "Test Roofing", trade: "roofing", metro: "greater-phoenix", area: "North Phoenix", projectType: "Tile roof underlayment replacement",
  work: "We lifted the tiles, replaced the underlayment and reset the same tiles.", photoId: "photo-1", ...patch,
});

function at(path: string) {
  return (({ children }: { children?: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>) as never;
}

beforeEach(() => { setSession(null); });

beforeAll(() => {
  URL.createObjectURL = () => "blob:test";
  URL.revokeObjectURL = () => undefined;
  window.scrollTo = (() => undefined) as never;
});

describe("pilot gate", () => {
  it("opens /pilot on local and preview hosts, including numbered drafts, and nowhere else", () => {
    for (const host of ["localhost", `id-preview--${PROJECT}.lovable.app`, `id-preview-3--${PROJECT}.lovable.app`]) for (const r of ROUTES) expect(shouldMountPilot(r, host), `${host}${r}`).toBe(true);
    for (const host of ["revvin.co", "www.revvin.co", "revvin.lovable.app", "id-preview-3--x.lovable.app.evil.com", ""]) for (const r of ROUTES) expect(shouldMountPilot(r, host), `${host}${r}`).toBe(false);
    for (const p of ["/", "/pricing", "/pilots", "/pilot-x", "/Pilot", "/b/pilot", "/v2", "/v2/pros"]) expect(isPilotPath(p), p).toBe(false);
  });

  it("is wired only through the entry gate, never the main app, sitemap or prerender", () => {
    expect(readFileSync("src/main.tsx", "utf8")).toMatch(/shouldMountPilot\(window\.location\.pathname, window\.location\.hostname\)\) \{\s*\/\/[^\n]*\n\s*void import\("\.\/pilot\/mount"\)/);
    for (const file of ["src/App.tsx", "plugins/sitemap.ts", "plugins/prerender.ts", "src/components/Navbar.tsx", "src/v2/app.tsx", "src/v2/Shell.tsx"]) expect(readFileSync(file, "utf8"), file).not.toMatch(/pilot/i);
  });

  it("keeps the Google tag from loading on /pilot paths and leaves other paths alone", () => {
    const html = readFileSync("index.html", "utf8");
    const code = new DOMParser().parseFromString(html, "text/html").querySelector("script#google-tag-loader")!.textContent!;
    const loads = (pathname: string) => {
      const target = new DOMParser().parseFromString(html, "text/html");
      new Function("document", "location", code)(target, { pathname });
      return target.querySelectorAll('script[src*="googletagmanager"]').length;
    };
    for (const r of ROUTES) expect(loads(r), r).toBe(0);
    for (const p of ["/", "/pricing", "/signup", "/pilots", "/pilot-x", "/b/pilot", "/r/pilot"]) expect(loads(p), p).toBe(1);
    for (const p of ["/v2", "/v2/pros", "/v2-preview"]) expect(loads(p), p).toBe(0);
  });

  it("has no em dash, 1.0 backend client, sign-in or tracking call in pilot source", () => {
    const files: string[] = [];
    const walk = (dir: string) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) { if (f !== "tests") walk(p); } else files.push(p); } };
    walk("src/pilot");
    for (const f of files) {
      const text = readFileSync(f, "utf8");
      expect(text, f).not.toMatch(/\u2014|\u2013/);
      expect(text, f).not.toMatch(/sessionStorage|document\.cookie|sendBeacon|\bgtag\b|\bfbq\b|plausible|@\/integrations|supabase-js|\.auth\./i);
      // The backend address, the actor store and network calls each live in one named file.
      if (!f.endsWith("data/server.ts")) expect(text, f).not.toMatch(/supabase/i);
      if (!f.endsWith("data/session.ts")) expect(text, f).not.toMatch(/localStorage/);
      if (!/data\/(server|photo)\.ts$/.test(f)) expect(text, f).not.toMatch(/(?<![\w.])fetch\(/);
      expect(text, f).not.toMatch(/from "@\/(?!v2\/(config|mount|lib\/format|data\/types|data\/fixtures\/))/);
    }
  });
});

describe("pilot offers", () => {
  it("defaults to pilot B at $599 and keeps A at $399, each the ad budget plus the fee", () => {
    expect(DEFAULT_OFFER).toBe("B");
    expect(OFFERS.B).toMatchObject({ priceCents: 59900, adsCents: 35000, feeCents: 24900, activeDays: 7 });
    expect(OFFERS.A).toMatchObject({ priceCents: 39900, adsCents: 24500, feeCents: 15400, activeDays: 7 });
    for (const o of Object.values(OFFERS)) expect(o.adsCents + o.feeCents).toBe(o.priceCents);
    expect(formatUsd(59900)).toBe("US$599");
  });

  it("gives a visitor one offer and keeps it", async () => {
    const repo = createPilotRepository();
    expect(await repo.getOffer()).toBe("B");
    await repo.setOffer("A");
    expect(await repo.getOffer()).toBe("A");
    await repo.setOffer("C" as never);
    expect(await repo.getOffer()).toBe("A");
  });
});

describe("pilot project rules", () => {
  it("needs a photo, a name, a trade, a region, an area, a job and the work, and nothing else", () => {
    expect(Object.keys(validateDraft(emptyDraft(), NOW)).sort()).toEqual(["area", "businessName", "metro", "photo", "projectType", "trade", "work"]);
    expect(isValidDraft(roofDraft(), NOW)).toBe(true);
  });

  it("refuses a street address and accepts a neighbourhood", () => {
    for (const bad of ["4821 E Cactus Rd", "12 Main Street", "Near 300 W Camelback Road"]) expect(hasStreetAddress(bad), bad).toBe(true);
    for (const ok of ["North Phoenix", "Arcadia", "85th percentile hill", "Lynn Valley"]) expect(hasStreetAddress(ok), ok).toBe(false);
    expect(validateDraft(roofDraft({ area: "4821 E Cactus Rd" }), NOW).area).toMatch(/street address/);
    expect(validateDraft(roofDraft({ work: "We replaced the roof at 4821 East Cactus Road in three days." }), NOW).work).toMatch(/street address/);
    expect(validateDraft(roofDraft({ work: "We spent 3 days on the tile and 2 more on the road side slope." }), NOW).work).toBeUndefined();
  });

  it("rejects a future month and a bad duration", () => {
    expect(validateDraft(roofDraft({ completed: "2027-01" }), NOW).completed).toBeTruthy();
    expect(validateDraft(roofDraft({ completed: "2026-12" }), NOW).completed).toBeUndefined();
    expect(validateDraft(roofDraft({ durationDays: "0" }), NOW).durationDays).toBeTruthy();
    expect(validateDraft(roofDraft({ durationDays: "3" }), NOW).durationDays).toBeUndefined();
  });

  it("offers paid review for Phoenix-area roofing only", () => {
    expect(isPaidEligible(roofDraft())).toBe(true);
    expect(isPaidEligible(roofDraft({ trade: "painting" }))).toBe(false);
    expect(isPaidEligible(roofDraft({ metro: "dallas-fort-worth" }))).toBe(false);
    expect(isPaidEligible(roofDraft({ metro: "other" }))).toBe(false);
    expect(asksMaterials("roofing")).toBe(true);
    expect(asksMaterials("painting")).toBe(false);
  });

  it("builds the page and the ad from submitted facts only", () => {
    const d = roofDraft();
    const page = pageFromDraft(d, "blob:x", null);
    expect(page).toMatchObject({ title: "Tile roof underlayment replacement", business: "Test Roofing", place: "North Phoenix, Greater Phoenix", problem: undefined, kept: undefined, materials: [], before: null });
    expect(page.facts).toEqual([["Trade", "Roofing"]]);
    expect(missingDetails(d)).toEqual(["what was wrong", "what you kept", "how long it took", "the completion month"]);
    const ad = adFromDraft(d);
    expect(ad.headline).toBe("Tile roof underlayment replacement in North Phoenix");
    expect(ad.body).toBe("We lifted the tiles, replaced the underlayment and reset the same tiles.");
    expect(ad.destination).toBe("/work/test-roofing/tile-roof-underlayment-replacement-north-phoenix");
    const edited = roofDraft({ work: "We replaced forty broken tiles. Then we resealed the ridge.", kept: "The gutters.", durationDays: "3", completed: "2026-10", materials: "Clay tile, Synthetic underlayment" });
    expect(adFromDraft(edited).body).toBe("We replaced forty broken tiles.");
    const full = pageFromDraft(edited, "blob:x", "blob:y");
    expect(full.kept).toBe("The gutters.");
    expect(full.materials).toEqual(["Clay tile", "Synthetic underlayment"]);
    expect(full.facts).toEqual([["Trade", "Roofing"], ["Completed", "October 2026"], ["Time on site", "3 days"]]);
    expect(full.before?.src).toBe("blob:y");
  });

  it("labels the private example as an illustration", () => {
    const page = pageFromDraft({ ...ILLUSTRATION, id: "i", updatedAt: "" }, null, null);
    expect(page.badge).toBe("Illustration");
    expect(page.work).toMatch(/lifted the original clay tiles/);
    expect(page.facts).toContainEqual(["Time on site", "3 days"]);
  });

  it("explains unusable photos and never enlarges one", () => {
    expect(photoProblem({ type: "image/heic", size: 10, name: "a.heic" })).toMatch(/HEIC/);
    expect(photoProblem({ type: "application/pdf", size: 10, name: "a.pdf" })).toMatch(/JPEG, PNG or WebP/);
    expect(photoProblem({ type: "image/jpeg", size: 21 * 1024 * 1024, name: "a.jpg" })).toMatch(/20 MB/);
    expect(photoProblem({ type: "image/jpeg", size: 0, name: "a.jpg" })).toMatch(/empty/);
    expect(photoProblem({ type: "image/jpeg", size: 1000, name: "a.jpg" })).toBeNull();
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe("pilot repository", () => {
  it("saves a draft to the free page once, keeps it across a double save, and never saves the illustration", async () => {
    const repo = createPilotRepository();
    const draft = roofDraft();
    await repo.saveDraft(draft);
    const first = await repo.saveDraftAsProject();
    expect(first?.id).toBe(draft.id);
    expect(await repo.saveDraftAsProject()).toBeNull();
    expect(await repo.listProjects()).toHaveLength(1);
    expect(await repo.getDraft()).toBeNull();
    await repo.saveDraft({ ...draft, work: "Edited work text for the same job." });
    await repo.saveDraftAsProject();
    expect((await repo.listProjects()).map((p) => p.work)).toEqual(["Edited work text for the same job."]);
    await repo.saveDraft({ ...ILLUSTRATION, id: "i", updatedAt: "" });
    expect(await repo.saveDraftAsProject()).toBeNull();
    expect(await repo.listProjects()).toHaveLength(1);
  });

  it("keeps one test owner, removes a project with its photos, and falls back when the browser store fails", async () => {
    const store = memoryStore();
    const repo = createPilotRepository(store);
    expect((await repo.claim(" Test Roofing ")).businessName).toBe("Test Roofing");
    expect((await repo.claim("Someone Else")).businessName).toBe("Test Roofing");
    const photo = await repo.putPhoto(new Blob(["x"]));
    await repo.saveDraft(roofDraft({ photoId: photo }));
    const saved = await repo.saveDraftAsProject();
    await repo.removeProject(saved!.id);
    expect(await repo.getPhoto(photo)).toBeNull();
    const broken = { get: () => Promise.reject(new Error("blocked")), set: () => Promise.reject(new Error("blocked")), del: () => Promise.reject(new Error("blocked")), clear: () => Promise.reject(new Error("blocked")) };
    const safe = createPilotRepository(resilientStore(broken as never));
    await safe.saveDraft(roofDraft());
    expect((await safe.getDraft())?.businessName).toBe("Test Roofing");
  });
});

describe("pilot pages", () => {
  const seeded = async (draft?: ProjectDraft): Promise<PilotRepository> => {
    const repo = createPilotRepository();
    if (draft) { const id = await repo.putPhoto(new Blob(["x"])); await repo.saveDraft({ ...draft, photoId: id }); }
    return repo;
  };

  it("shows the roofer headline, both actions and the whole price before any sign-in", async () => {
    render(<PilotRoot Router={at(paths.roofersPhoenix())} repository={await seeded()} server={fakeServer()} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Put your last roof to work." })).toBeInTheDocument();
    expect(screen.getByText("Show homeowners what you fixed, even when the roof looks the same.")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Preview my project" })[0]).toHaveAttribute("href", "/pilot/projects/new?for=phoenix-roofing");
    expect(screen.getByRole("link", { name: "See a sample project" })).toHaveAttribute("href", "/pilot/projects/sample");
    const offer = await screen.findByTestId("offer");
    expect(offer).toHaveTextContent("US$599once");
    expect(offer).toHaveTextContent("Ad budgetUS$350");
    expect(offer).toHaveTextContent("REVVIN feeUS$249");
    expect(offer).toHaveTextContent("7 days");
    expect(screen.getByText(/The project page is free/)).toBeInTheDocument();
    expect(document.documentElement.textContent).not.toMatch(/US\$399/);
  });

  it("shows pilot A to a tester assigned to it", async () => {
    const repo = await seeded();
    await repo.setOffer("A");
    render(<PilotRoot Router={at(paths.roofersPhoenix())} repository={repo} />);
    const offer = await screen.findByTestId("offer");
    expect(offer).toHaveTextContent("US$399once");
    expect(offer).toHaveTextContent("Ad budgetUS$245");
    expect(offer).toHaveTextContent("REVVIN feeUS$154");
  });

  it("opens the labelled illustration in one tap and offers no way to save it", async () => {
    render(<PilotRoot Router={at(paths.sample())} repository={await seeded()} server={fakeServer()} />);
    expect(await screen.findByRole("heading", { level: 1, name: "A sample project" })).toBeInTheDocument();
    expect(screen.getAllByText(/Illustration/).length).toBeGreaterThan(1);
    expect(screen.queryByRole("link", { name: "Save free project" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Review promotion" })).toBeNull();
  });

  it("restores a draft into the preview, then saves it free through the simulated claim", async () => {
    const repo = await seeded(roofDraft());
    const server = fakeServer();
    render(<PilotRoot Router={at(paths.preview())} repository={repo} server={server} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Here is your project" })).toBeInTheDocument();
    expect(screen.getAllByText("We lifted the tiles, replaced the underlayment and reset the same tiles.").length).toBe(1);
    // The same sentence in the ad is attributed to the contractor, not stated in REVVIN's voice.
    expect(document.querySelector(".pl-ad-body")).toHaveTextContent("Test Roofing says: “We lifted the tiles, replaced the underlayment and reset the same tiles.”");
    expect(screen.getByRole("link", { name: "Review promotion" })).toHaveAttribute("href", "/pilot/claim?next=review");
    expect(await screen.findByTestId("offer")).toHaveTextContent("US$599");
    fireEvent.click(screen.getByRole("link", { name: "Save free project" }));
    fireEvent.click(await screen.findByRole("button", { name: "Continue as the owner" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Tile roof underlayment replacement" })).toBeInTheDocument();
    expect(screen.getByText("Saved privately. No card was needed, and nothing is published yet.")).toBeInTheDocument();
    expect(screen.getByText("Private")).toBeInTheDocument();
    expect(server.state.projects).toHaveLength(1);
    expect(server.state.projects[0].fields.work).toBe("We lifted the tiles, replaced the underlayment and reset the same tiles.");
    expect(screen.queryByRole("link", { name: "View public page" })).toBeNull();
    expect(await repo.getDraft()).toBeNull();
  });

  it("gives other trades a free page and no price or paid action", async () => {
    render(<PilotRoot Router={at(paths.preview())} repository={await seeded(roofDraft({ trade: "painting", metro: "dallas-fort-worth", projectType: "Exterior repaint" }))} server={fakeServer()} />);
    expect(await screen.findByRole("link", { name: "Save free project" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Review promotion" })).toBeNull();
    expect(screen.queryByTestId("offer")).toBeNull();
    expect(screen.getByText(/open for Phoenix-area roofing first/)).toBeInTheDocument();
  });

  it("sends an incomplete draft back to the form and lists what is needed", async () => {
    render(<PilotRoot Router={at(paths.preview())} repository={await seeded()} server={fakeServer()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Preview my project" }));
    expect(await screen.findByText("7 things are needed before the preview:")).toBeInTheDocument();
  });
});

describe("pilot final visual pass", () => {
  const empty = () => createPilotRepository();

  it("shows REVVIN as proposed publisher, the business as payer and a separate contractor credit, outside-labelled as illustrative", async () => {
    render(<PilotRoot Router={at(paths.pros())} repository={empty()} server={fakeServer()} />);
    const ad = await screen.findByRole("figure", { name: "Proposed sponsored placement" });
    expect(within(ad).getByRole("img", { name: "REVVIN" })).toHaveClass("pl-wordmark");
    expect(within(ad).getByTestId("ad-disclosure")).toHaveTextContent("Sponsored · Paid for by Saguaro Line Pavers");
    expect(within(ad).getByTestId("ad-credit")).toHaveTextContent("Work by Saguaro Line PaversAgritopia, Gilbert, AZ");
    expect(within(ad).getByRole("link", { name: "See the job" })).toHaveAttribute("href", "/pilot/work/paver-driveway-agritopia-gilbert");
    expect(ad).not.toHaveTextContent(/Illustrative|\/pilot\//);
    expect(screen.getByText("Illustrative proposed placement")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Shown with REVVIN|approved by Meta|Meta approved/i);
    expect(screen.getByText(/No ad network has reviewed or approved this layout/)).toBeInTheDocument();
  });

  it("puts the assigned offer beside the first action on the roofer page, for B and for A", async () => {
    for (const [id, line, split] of [["B", "Optional 7-day promotion US$599 once", "$350 ad spend + $249 REVVIN fee. Seven active days."], ["A", "Optional 7-day promotion US$399 once", "$245 ad spend + $154 REVVIN fee. Seven active days."]] as const) {
      const repo = empty();
      await repo.setOffer(id);
      const view = render(<PilotRoot Router={at(paths.roofersPhoenix())} repository={repo} server={fakeServer()} />);
      const price = await screen.findByTestId("priceline");
      await waitFor(() => expect(price).toHaveTextContent(`Free project page · ${line}`));
      expect(price).toHaveTextContent(split);
      // It sits in the first block, before the photo.
      expect(price.compareDocumentPosition(document.querySelector(".pl-lead-fig")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      view.unmount();
    }
  });

  it("offers the labelled sample from the empty form without touching what was typed", async () => {
    const repo = empty();
    await repo.saveDraft(roofDraft({ photoId: null }));
    render(<PilotRoot Router={at(paths.newProject())} repository={repo} server={fakeServer()} />);
    fireEvent.click(await screen.findByRole("link", { name: "Open the labelled sample" }));
    expect(await screen.findByRole("heading", { level: 1, name: "A sample project" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Save free project" })).toBeNull();
    expect((await repo.getDraft())?.businessName).toBe("Test Roofing");
    expect((await repo.getDraft())?.sample).toBeUndefined();
  });

  it("searches with Find projects and tells a sample job's visitor plainly that it takes no requests", async () => {
    const view = render(<PilotRoot Router={at(paths.homeowners())} repository={empty()} server={fakeServer()} />);
    expect(await screen.findByRole("button", { name: "Find projects" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show work" })).toBeNull();
    view.unmount();
    render(<PilotRoot Router={at(paths.workDetail("paver-driveway-agritopia-gilbert"))} repository={empty()} server={fakeServer()} />);
    expect(await screen.findByText(/This is sample work, so it takes no estimate requests/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Request similar work/ })).toBeNull();
  });
});
