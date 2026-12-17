import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { isLegacyPath, isRootPath, isV2Path, shouldMountV2, V2_ROOT } from "@/v2/config";
import { SEED, createLocalRepository, normalizePostalCode, validatePhotos, validateQuoteRequest, QuoteValidationError, type QuoteRequestInput } from "@/v2/data";
import V2Root from "@/v2/app";

const fixedNow = () => new Date("2026-12-17T12:00:00Z");
const repo = (code?: () => string) => createLocalRepository(SEED, { now: fixedNow, code });
const valid: QuoteRequestInput = {
  contractorId: "c01", projectId: "p01", name: "Sam Example", email: "", phone: "604-555-0199", postalCode: "v2x1a4",
  need: "Our back lawn floods every winter.", timeframe: "1-3-months", photoCount: 0, consent: true,
};

describe("REVVIN 2.0 seed data", () => {
  it("holds 12 sample companies and 30 sample projects, 6 of them sponsored", () => {
    expect(SEED.contractors).toHaveLength(12);
    expect(SEED.projects).toHaveLength(30);
    expect(SEED.projects.filter((p) => p.sponsored)).toHaveLength(6);
    expect(SEED.contractors.every((c) => c.sample) && SEED.projects.every((p) => p.sample)).toBe(true);
  });

  it("covers every launch trade and market, with unique slugs and valid references", () => {
    const cityMarket = new Map(SEED.cities.map((c) => [c.slug, c.marketSlug]));
    expect(new Set(SEED.projects.map((p) => p.tradeSlug)).size).toBe(6);
    expect(new Set(SEED.projects.map((p) => cityMarket.get(p.citySlug))).size).toBe(3);
    expect(new Set(SEED.projects.map((p) => p.slug)).size).toBe(30);
    expect(new Set(SEED.contractors.map((c) => c.slug)).size).toBe(12);
    for (const p of SEED.projects) {
      const company = SEED.contractors.find((c) => c.id === p.contractorId)!;
      const service = SEED.services.find((s) => s.slug === p.serviceSlug)!;
      expect(company, p.slug).toBeTruthy();
      expect(service.tradeSlug, p.slug).toBe(p.tradeSlug);
      expect(company.tradeSlugs, p.slug).toContain(p.tradeSlug);
      expect(company.marketSlug, p.slug).toBe(cityMarket.get(p.citySlug));
      expect(p.hero.src, p.slug).toMatch(/^\//);
      expect(p.details.length, p.slug).toBeGreaterThanOrEqual(2);
      expect(p.details.length, p.slug).toBeLessThanOrEqual(4);
      expect(p.details.every((d) => d.src), p.slug).toBe(true);
      if (p.before) expect(p.before.src, p.slug).toMatch(/^\//);
    }
  });

  it("never stores a street address and uses placeholder phone numbers", () => {
    const street = /\b\d{2,5}\s+\w+(\s\w+)?\s(street|st|avenue|ave|road|rd|drive|dr|boulevard|blvd|lane|way|crescent|court)\b/i;
    for (const p of SEED.projects) expect(`${p.title} ${p.neighbourhood} ${p.wrong} ${p.done} ${p.stayed}`, p.slug).not.toMatch(street);
    for (const c of SEED.contractors) expect(c.phone, c.slug).toMatch(/^\d{3}-555-01\d{2}$/);
  });
});

describe("REVVIN 2.0 repository", () => {
  it("filters by trade, city, market and company", async () => {
    const r = repo();
    expect(await r.listProjects({ trade: "roofing" })).toHaveLength(6);
    expect((await r.listProjects({ city: "maple-ridge" })).map((p) => p.id)).toEqual(["p01", "p02"]);
    expect(await r.listProjects({ market: "greater-phoenix" })).toHaveLength(10);
    expect(await r.listProjects({ contractorId: "c01" })).toHaveLength(3);
    expect(await r.listProjects({ trade: "roofing", city: "maple-ridge" })).toEqual([]);
  });

  it("sorts most recent first by default and respects completed within", async () => {
    const r = repo();
    const recent = await r.listProjects();
    expect(recent[0].completed).toBe("2026-11");
    expect(recent.map((p) => p.completed)).toEqual([...recent.map((p) => p.completed)].sort().reverse());
    expect((await r.listProjects({ sort: "oldest" }))[0].completed).toBe("2025-12");
    const within3 = await r.listProjects({ withinMonths: 3 });
    expect(within3.length).toBeGreaterThan(0);
    expect(within3.every((p) => p.completed >= "2026-10")).toBe(true);
    expect(await r.listProjects({ withinMonths: 12 })).toHaveLength(29);
  });

  it("looks up projects and companies by slug and returns null for unknown ones", async () => {
    const r = repo();
    expect((await r.getProject("paver-patio-albion-maple-ridge"))?.id).toBe("p01");
    expect(await r.getProject("nope")).toBeNull();
    expect((await r.getContractor("alouette-stoneworks"))?.id).toBe("c01");
    expect(await r.getContractor("nope")).toBeNull();
  });

  it("builds a city and trade page only where projects exist", async () => {
    const r = repo();
    const page = await r.getCityTradePage("maple-ridge", "paver-patios");
    expect(page?.label).toBe("Paver patios");
    expect(page?.projects.map((p) => p.id)).toEqual(["p01"]);
    expect(page?.contractors.map((c) => c.id)).toEqual(["c01"]);
    expect((await r.getCityTradePage("dallas", "roofing"))?.projects).toHaveLength(1);
    expect(await r.getCityTradePage("maple-ridge", "roofing")).toBeNull();
    expect(await r.getCityTradePage("nowhere", "paver-patios")).toBeNull();
    expect(await r.getCityTradePage("maple-ridge", "not-a-trade")).toBeNull();
    const pages = await r.listCityTradePages();
    expect(pages.length).toBeGreaterThan(0);
    expect(pages.every((p) => p.projects.length > 0)).toBe(true);
  });

  it("saves a valid request for one company and simulates one notification", async () => {
    const r = repo(() => "ABC234");
    let pings = 0;
    r.subscribe(() => { pings += 1; });
    const saved = await r.createQuoteRequest(valid);
    expect(saved.reference).toBe("RV-ABC234");
    expect(saved.postalCode).toBe("V2X 1A4");
    expect(saved.contractorId).toBe("c01");
    expect(await r.listQuoteRequests()).toHaveLength(1);
    const notes = await r.listNotifications();
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ to: "Alouette Stoneworks", contractorId: "c01", reference: "RV-ABC234", delivered: false });
    expect(pings).toBe(1);
    expect(r.snapshot().requests).toHaveLength(1);
  });

  it("gives each request its own reference code", async () => {
    const codes = ["AAAAAA", "AAAAAA", "BBBBBB"];
    const r = repo(() => codes.shift()!);
    const a = await r.createQuoteRequest(valid);
    const b = await r.createQuoteRequest(valid);
    expect(a.reference).toBe("RV-AAAAAA");
    expect(b.reference).toBe("RV-BBBBBB");
  });

  it("refuses an invalid request, an unknown company and another company's project", async () => {
    const r = repo();
    await expect(r.createQuoteRequest({ ...valid, consent: false })).rejects.toBeInstanceOf(QuoteValidationError);
    await expect(r.createQuoteRequest({ ...valid, contractorId: "c99" })).rejects.toThrow();
    await expect(r.createQuoteRequest({ ...valid, contractorId: "c02", projectId: "p01" })).rejects.toThrow();
    expect(await r.listQuoteRequests()).toEqual([]);
    expect(await r.listNotifications()).toEqual([]);
  });
});

describe("REVVIN 2.0 quote request validation", () => {
  const check = (patch: Partial<QuoteRequestInput>) => validateQuoteRequest({ ...valid, ...patch });

  it("accepts a complete request with either an email or a phone number", () => {
    expect(check({})).toEqual({});
    expect(check({ phone: "", email: "sam@example.com" })).toEqual({});
  });

  it("needs an email or a phone number, and checks whichever is given", () => {
    expect(check({ phone: "", email: "" }).contact).toBeTruthy();
    expect(check({ email: "sam@example" }).email).toBeTruthy();
    expect(check({ phone: "555-01" }).phone).toBeTruthy();
    expect(check({ phone: "call me maybe" }).phone).toBeTruthy();
  });

  it("needs a name, a real postal or ZIP code, a description and a timeframe", () => {
    expect(check({ name: " " }).name).toBeTruthy();
    expect(check({ postalCode: "" }).postalCode).toBeTruthy();
    expect(check({ postalCode: "12" }).postalCode).toBeTruthy();
    expect(check({ postalCode: "85018" })).toEqual({});
    expect(check({ postalCode: "75201-1234" })).toEqual({});
    expect(check({ need: "patio" }).need).toBeTruthy();
    expect(check({ need: "x".repeat(1001) }).need).toBeTruthy();
    expect(check({ timeframe: "" }).timeframe).toBeTruthy();
    expect(check({ timeframe: "tomorrow" }).timeframe).toBeTruthy();
  });

  it("requires the consent box, which is never assumed", () => {
    expect(check({ consent: false }).consent).toBeTruthy();
    expect(check({ consent: "yes" as unknown as boolean }).consent).toBeTruthy();
  });

  it("normalizes postal codes and limits photos", () => {
    expect(normalizePostalCode(" v2x1a4 ")).toBe("V2X 1A4");
    expect(normalizePostalCode("85018")).toBe("85018");
    expect(normalizePostalCode("hello")).toBe("");
    expect(check({ photoCount: 5 }).photos).toBeTruthy();
    const img = { type: "image/jpeg", size: 1000 };
    expect(validatePhotos([img, img, img, img])).toBeUndefined();
    expect(validatePhotos([img, img, img, img, img])).toBeTruthy();
    expect(validatePhotos([{ type: "application/pdf", size: 10 }])).toBeTruthy();
    expect(validatePhotos([{ type: "image/png", size: 11 * 1024 * 1024 }])).toBeTruthy();
  });
});

describe("REVVIN 2.0 routing guards", () => {
  it("mounts /v2 only on preview and local hosts", () => {
    expect(V2_ROOT).toBe("/v2");
    for (const host of ["localhost", "id-preview--de0a9add-7588-4099-aa08-7ea656637857.lovable.app", "id-preview-2--de0a9add-7588-4099-aa08-7ea656637857.lovable.app"]) {
      expect(shouldMountV2("/v2", host), host).toBe(true);
      expect(shouldMountV2("/v2/projects/x", host), host).toBe(true);
    }
    for (const host of ["revvin.co", "www.revvin.co", "revvin.lovable.app", "evil-localhost.com", ""]) {
      expect(shouldMountV2("/v2", host), host).toBe(false);
      expect(shouldMountV2("/v2/explore", host), host).toBe(false);
    }
  });

  it("matches only /v2 and its nested paths", () => {
    expect(isRootPath("/v2")).toBe(true);
    expect(isRootPath("/v2/")).toBe(true);
    expect(isRootPath("/v2/cities/maple-ridge/paver-patios")).toBe(true);
    for (const path of ["/", "/v2x", "/v22", "/v2-preview", "/v", "/pricing", "/b/v2", "/V2"]) expect(isRootPath(path), path).toBe(false);
    expect(isLegacyPath("/v2-preview/promote")).toBe(true);
    expect(isLegacyPath("/v2/explore")).toBe(false);
    expect(isV2Path("/v2") && isV2Path("/v2-preview")).toBe(true);
    expect(shouldMountV2("/pricing", "localhost")).toBe(false);
  });

  const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return name === "legacy" || name === "tests" || name === "images" || name === "fonts" ? [] : files(full);
    return /\.(ts|tsx|css)$/.test(name) ? [full] : [];
  });

  it("stays out of the 1.0 router and imports nothing from 1.0 except shared interface parts", () => {
    expect(readFileSync("src/App.tsx", "utf8")).not.toMatch(/v2/i);
    for (const file of files("src/v2")) {
      const src = readFileSync(file, "utf8");
      const aliased = [...src.matchAll(/from "(@\/[^"]+)"/g)].map((m) => m[1]);
      for (const spec of aliased) expect(spec, file).toMatch(/^@\/(components\/ui\/|lib\/utils$)/);
      expect(src, file).not.toMatch(/fetch\(|supabase|localStorage|sessionStorage|gtag|fbq|dataLayer|track\(|sendBeacon|https?:\/\/(?!www\.w3\.org)/);
      expect(src, file).not.toContain("\u2014");
    }
  });
});

describe("REVVIN 2.0 pages", () => {
  const at = (path: string) => {
    const Router = ({ children }: { children?: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;
    return render(<V2Root Router={Router as never} repository={repo(() => "TEST23")} />);
  };

  it("shows the homepage headline, search and sample labels", async () => {
    at("/v2");
    expect(await screen.findByRole("heading", { level: 1, name: "See who did the work." })).toBeInTheDocument();
    expect(screen.getByLabelText("What are you planning?")).toBeInTheDocument();
    expect(screen.getByLabelText("City or area")).toBeInTheDocument();
    expect(screen.getAllByText("Sample photo").length).toBeGreaterThan(5);
    expect(screen.getByRole("heading", { name: "How REVVIN works" })).toBeInTheDocument();
  });

  it("reads filters from the address and shows an honest empty state", async () => {
    at("/v2/explore?trade=roofing&city=maple-ridge");
    expect(await screen.findByRole("heading", { name: "No projects match these filters yet" })).toBeInTheDocument();
    expect((screen.getByLabelText("Trade") as HTMLSelectElement).value).toBe("roofing");
  });

  it("shows Featured by REVVIN only with sponsored=1, and Verified only for verified companies", async () => {
    const first = at("/v2/projects/paver-patio-albion-maple-ridge?sponsored=1");
    expect(await screen.findByText("Featured by REVVIN")).toBeInTheDocument();
    expect(screen.getByText("Verified on REVVIN")).toBeInTheDocument();
    first.unmount();
    at("/v2/projects/shingle-roof-lynn-valley-north-vancouver");
    expect(await screen.findByRole("heading", { level: 1, name: "Shingle re-roof after years of moss" })).toBeInTheDocument();
    expect(screen.queryByText("Featured by REVVIN")).toBeNull();
    expect(screen.queryByText("Verified on REVVIN")).toBeNull();
  });

  it("shows not found for unknown projects, companies, city pages and paths", async () => {
    for (const [path, title] of [["/v2/projects/nope", "Project not found"], ["/v2/companies/nope", "Company not found"], ["/v2/cities/maple-ridge/roofing", "No page for that city and trade"], ["/v2/anything", "Page not found"]]) {
      const view = at(path);
      expect(await screen.findByRole("heading", { level: 1, name: title })).toBeInTheDocument();
      view.unmount();
    }
  });

  it("requires consent, then saves the request for that company only and logs the simulated notice", async () => {
    at("/v2/companies/alouette-stoneworks");
    expect(await screen.findByText(/Reviews come from verified REVVIN jobs/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Request a quote from Alouette Stoneworks" })[0]);
    const dialog = await screen.findByRole("dialog");
    const d = within(dialog);
    expect(d.getByText("Only Alouette Stoneworks receives this request.")).toBeInTheDocument();
    expect(d.getByRole("checkbox")).toHaveAttribute("aria-checked", "false");
    fireEvent.change(d.getByLabelText("Your name"), { target: { value: "Sam Example" } });
    fireEvent.change(d.getByLabelText("Email"), { target: { value: "sam@example.com" } });
    fireEvent.change(d.getByLabelText("Postal or ZIP code"), { target: { value: "85018" } });
    fireEvent.change(d.getByLabelText("When do you want the work done?"), { target: { value: "asap" } });
    fireEvent.change(d.getByLabelText("What do you need?"), { target: { value: "A new patio behind the house." } });
    fireEvent.click(d.getByRole("button", { name: "Send request" }));
    expect(await d.findByText("Tick the box so the company may contact you.")).toBeInTheDocument();
    fireEvent.click(d.getByRole("checkbox"));
    fireEvent.click(d.getByRole("button", { name: "Send request" }));
    expect(await d.findByText("RV-TEST23")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Dev panel (1)", hidden: true })).toBeInTheDocument());
  });
});
