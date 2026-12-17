import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import PilotRoot from "@/pilot/app";
import { paths } from "@/pilot/config";
import { createPilotRepository, emptyDraft } from "@/pilot/data/repository";
import { createHttpServer, messageFor, ServerError, type InboxRequest, type OwnerBusiness, type OwnerProject, type PublicProject, type TakedownView } from "@/pilot/data/server";
import { setSession } from "@/pilot/data/session";
import { estimateCopy, isSource, normalizePostal, postalInMetro, projectLink, qrSvg } from "@/pilot/data/share";
import { validateDraft } from "@/pilot/data/validation";
import { estimateGroups } from "@/pilot/pages/Inbox";
import { statusOf, takedownLine } from "@/pilot/pages/MyPage";
import { fakeServer } from "./fakeServer";

const at = (path: string) => (({ children }: { children?: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>) as never;
const PUBLIC: PublicProject = { slug: "tile-roof-north-phoenix-abc123", trade: "roofing", metro: "greater-phoenix", area_label: "North Phoenix", project_type: "Tile roof underlayment replacement", problem: "Rain got in.",
  work: "We lifted the tiles and replaced the underlayment.", kept: "The original tiles.", duration_days: 3, completed_month: "2026-11", materials: "", business: { name: "Test Roofing", slug: "test-roofing", fixture: false, service_areas: [] }, assets: [], paid_ok: false };

beforeAll(() => { window.scrollTo = (() => undefined) as never; });
beforeEach(() => { setSession(null); });

describe("pilot location rules", () => {
  it("accepts US ZIP and Canadian postal codes and nothing else", () => {
    expect(normalizePostal(" 85032 ")).toBe("85032");
    expect(normalizePostal("85032-1234")).toBe("85032");
    expect(normalizePostal("v5k0a1")).toBe("V5K 0A1");
    expect(normalizePostal("V5K-0A1")).toBe("V5K 0A1");
    for (const bad of ["8503", "850321", "ABCDE", "D5K 0A1", "V5K 0A", ""]) expect(normalizePostal(bad), bad).toBeNull();
  });
  it("keeps each pilot region to its own codes and lets other regions use any valid code", () => {
    expect(postalInMetro("85032", "greater-phoenix")).toBe(true);
    expect(postalInMetro("75024", "greater-phoenix")).toBe(false);
    expect(postalInMetro("75024", "dallas-fort-worth")).toBe(true);
    expect(postalInMetro("V5K 0A1", "metro-vancouver")).toBe(true);
    expect(postalInMetro("M5V 2T6", "metro-vancouver")).toBe(false);
    expect(postalInMetro("10001", "other")).toBe(true);
  });
  it("checks an optional job code on the project form and never requires one", () => {
    const d = emptyDraft({ businessName: "Test Roofing", trade: "roofing", metro: "greater-phoenix", area: "North Phoenix", projectType: "Tile roof repair", work: "We replaced the underlayment.", photoId: "p" });
    expect(validateDraft(d).postal).toBeUndefined();
    expect(validateDraft({ ...d, postal: "75024" }).postal).toMatch(/outside the region/);
    expect(validateDraft({ ...d, postal: "nope" }).postal).toMatch(/ZIP code or a Canadian postal code/);
    expect(validateDraft({ ...d, postal: "85032" }).postal).toBeUndefined();
  });
});

describe("pilot share links", () => {
  it("stay under /pilot on the given host and carry only a fixed source", () => {
    expect(projectLink("https://id-preview-3--x.lovable.app", "abc", "qr")).toBe("https://id-preview-3--x.lovable.app/pilot/work/abc?src=qr");
    expect(projectLink("http://localhost:8080", "abc")).toBe("http://localhost:8080/pilot/work/abc");
    expect(isSource("qr")).toBe(true);
    for (const bad of ["", "QR", "jane@example.com", "constructor", null]) expect(isSource(bad as never), String(bad)).toBe(false);
    expect(paths.approve("tok")).toBe("/pilot/approve#tok");
    expect(paths.withdraw("tok")).toBe("/pilot/withdraw#tok");
  });
  it("makes a QR code and plain estimate copy that names only the business, the job and the link", () => {
    expect(qrSvg("http://localhost:8080/pilot/work/abc?src=qr")).toMatch(/^<svg/);
    expect(estimateCopy("Test Roofing", "Tile roof repair", "L")).toBe("Here is a recent job of ours that is close to yours: Tile roof repair.\nL\n\nTest Roofing");
  });
});

describe("pilot server client", () => {
  it("throws on a refusal or a dead connection and never reports success", async () => {
    const refused = createHttpServer("http://x", "k", (async () => new Response(JSON.stringify({ message: "pilot_save_failed" }), { status: 400 })) as never);
    await expect(refused.inbox("t")).rejects.toMatchObject({ code: "pilot_save_failed" });
    const dead = createHttpServer("http://x", "k", (async () => { throw new TypeError("offline"); }) as never);
    await expect(dead.publicList("", "")).rejects.toMatchObject({ code: "network" });
    const odd = createHttpServer("http://x", "k", (async () => new Response(JSON.stringify({ message: "relation \"secret\" does not exist" }), { status: 500 })) as never);
    await expect(odd.publicList("", "")).rejects.toMatchObject({ code: "server" });
    expect(messageFor(new ServerError("street_address:work"))).toMatch(/street address/);
    expect(messageFor(new ServerError("server"))).toBe("Something went wrong and nothing was saved. Try again.");
  });
  it("sends the publishable key only, with no sign-in header, and keeps tokens out of the address", async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    const s = createHttpServer("http://x", "pub", (async (url: string, init: RequestInit) => { seen = { url, init }; return new Response("[]"); }) as never);
    await s.inbox("secret-token");
    expect(seen!.url).toBe("http://x/rest/v1/rpc/pilot_inbox");
    expect(Object.keys(seen!.init.headers as object).sort()).toEqual(["Content-Type", "apikey"]);
    expect(seen!.url).not.toContain("secret-token");
  });
});

describe("pilot withdrawal wording", () => {
  const t = (provider_status: TakedownView["provider_status"], ack: string | null = null): TakedownView => ({ scope: "paid_promotion", provider_status, created_at: "2026-12-17T10:00:00Z", provider_ack_at: ack });
  it("says an ad stopped only after the provider confirmed", () => {
    for (const s of ["requested", "failed", "escalated", "not_applicable"] as const) expect(takedownLine(t(s)), s).not.toMatch(/confirmed the stop/);
    expect(takedownLine(t("failed"))).toMatch(/may still be showing/);
    expect(takedownLine(t("escalated"))).toMatch(/escalated/);
    expect(takedownLine(t("acknowledged", "2026-12-17T12:00:00Z"))).toMatch(/confirmed the stop/);
  });
});

describe("pilot owner status", () => {
  const base = (patch: Partial<OwnerProject["latest"]>, extra: Partial<OwnerProject> = {}): OwnerProject => ({ id: "p", slug: "p", status: "private", publish_free: false, public_version_id: null, paid_ok: false, review_link: null, permissions: [], promotion: null, takedown: null, ...extra,
    latest: { version_id: "v", version_no: 1, trade: "roofing", metro: "greater-phoenix", area_label: "A", postal_code: null, project_type: "T", problem: "", work: "W", kept: "", duration_days: null, completed_month: null, materials: "", screening: "not_submitted", screening_note: null, attested: false, assets: [], ...patch } });
  const biz = (identity_status: OwnerBusiness["identity_status"]) => ({ identity_status } as OwnerBusiness);
  it("never calls a project published or approved before it is", () => {
    expect(statusOf(base({}), biz("verified_test")).label).toBe("Private");
    expect(statusOf(base({ screening: "pending_review" }), biz("verified_test")).label).toBe("Waiting for photo review");
    expect(statusOf(base({ screening: "rejected" }), biz("verified_test")).label).toBe("Needs a correction");
    expect(statusOf(base({ screening: "cleared_test" }), biz("unverified")).label).toBe("Waiting for identity check");
    expect(statusOf(base({ screening: "cleared_test" }), biz("verified_test")).label).toBe("Needs property owner approval");
    expect(statusOf(base({ screening: "cleared_test" }, { status: "published" }), biz("verified_test")).label).toBe("Published");
    expect(statusOf(base({ screening: "cleared_test" }, { status: "withdrawn" }), biz("verified_test")).label).toBe("Taken down");
  });
});

describe("pilot inbox grouping", () => {
  const r = (name: string, postal_code: string, estimate_day: string | null, status: InboxRequest["status"] = "estimate_scheduled") => ({ name, postal_code, estimate_day, status } as InboxRequest);
  it("groups only scheduled estimates that share a day and a postal area", () => {
    expect(estimateGroups([r("A", "85032", "2026-12-22"), r("B", "85018", "2026-12-22"), r("C", "85210", "2026-12-22"), r("D", "85044", "2026-12-23"), r("E", "85099", "2026-12-22", "contacted")]))
      .toEqual([{ area: "850", day: "2026-12-22", names: ["A", "B"] }]);
  });
});

describe("pilot public pages", () => {
  it("shows an honest empty state for approved projects and keeps samples labelled apart", async () => {
    render(<PilotRoot Router={at(paths.work())} repository={createPilotRepository()} server={fakeServer()} />);
    expect(await screen.findByRole("heading", { level: 3, name: "No approved projects here yet." })).toBeInTheDocument();
    expect(screen.getByText(/Business listings alone are never shown as proof of work/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Sample work" })).toBeInTheDocument();
    expect(screen.getAllByText("Sample").length).toBeGreaterThan(5);
  });
  it("reports a failed load instead of showing an empty list", async () => {
    const server = fakeServer();
    server.publicList = async () => { throw new ServerError("network"); };
    render(<PilotRoot Router={at(paths.work())} repository={createPilotRepository()} server={server} />);
    expect(await screen.findByText("Approved projects could not be loaded. Reload the page to try again.")).toBeInTheDocument();
    expect(screen.queryByText("No approved projects here yet.")).toBeNull();
  });
  it("opens a short request to the one business, with consent unchecked and no account", async () => {
    const server = fakeServer({ publicProjects: [PUBLIC] });
    render(<PilotRoot Router={at(`${paths.workDetail(PUBLIC.slug)}?src=qr`)} repository={createPilotRepository()} server={server} />);
    fireEvent.click(await screen.findByRole("button", { name: "Request similar work from Test Roofing" }));
    const consent = screen.getByRole("checkbox", { name: /I allow Test Roofing to contact me/ });
    expect(consent).not.toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByText("Tick the box to allow Test Roofing to contact you.")).toBeInTheDocument();
    expect(server.state.requests).toHaveLength(0);
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Jordan Test" } });
    fireEvent.change(screen.getByLabelText("ZIP or postal code"), { target: { value: "75024" } });
    fireEvent.change(screen.getByLabelText("What work do you need?"), { target: { value: "Our tile roof leaks near the chimney." } });
    fireEvent.change(screen.getByLabelText("When?"), { target: { value: "within_month" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "jordan@example.com" } });
    fireEvent.click(consent);
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByText(/That code is outside it/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("ZIP or postal code"), { target: { value: "85032" } });
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByText("RV-TEST0001")).toBeInTheDocument();
    expect(server.state.requests).toHaveLength(1);
    expect(server.state.requests[0]).toMatchObject({ slug: PUBLIC.slug, source: "qr", authorized: true });
    expect(server.state.requests[0]).not.toHaveProperty("business");
  });
  it("shows no reference when the save fails and keeps what was typed", async () => {
    const server = fakeServer({ publicProjects: [PUBLIC], failSaves: true });
    render(<PilotRoot Router={at(paths.workDetail(PUBLIC.slug))} repository={createPilotRepository()} server={server} />);
    fireEvent.click(await screen.findByRole("button", { name: "Request similar work from Test Roofing" }));
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Jordan Test" } });
    fireEvent.change(screen.getByLabelText("ZIP or postal code"), { target: { value: "85032" } });
    fireEvent.change(screen.getByLabelText("What work do you need?"), { target: { value: "Our tile roof leaks near the chimney." } });
    fireEvent.change(screen.getByLabelText("When?"), { target: { value: "asap" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "jordan@example.com" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /I allow Test Roofing/ }));
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByText("The save failed. Nothing was stored. Try again.")).toBeInTheDocument();
    expect(screen.queryByText(/Reference/)).toBeNull();
    expect(screen.getByLabelText("Your name")).toHaveValue("Jordan Test");
  });
  it("labels a sponsored visit only while advertising is approved and hides other businesses", async () => {
    const paid = fakeServer({ publicProjects: [{ ...PUBLIC, paid_ok: true }] });
    const { unmount } = render(<PilotRoot Router={at(`${paths.workDetail(PUBLIC.slug)}?src=sponsored`)} repository={createPilotRepository()} server={paid} />);
    expect(await screen.findByText(/paid REVVIN to show you this project/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "More work like this" })).toBeNull();
    unmount();
    render(<PilotRoot Router={at(`${paths.workDetail(PUBLIC.slug)}?src=sponsored`)} repository={createPilotRepository()} server={fakeServer({ publicProjects: [PUBLIC] })} />);
    expect(await screen.findByText("This promotion is no longer running. The project page is still available.")).toBeInTheDocument();
    expect(screen.queryByText(/paid REVVIN to show you/)).toBeNull();
  });
  it("keeps a failed owner save on screen and does not move on", async () => {
    const repo = createPilotRepository();
    const id = await repo.putPhoto(new Blob(["x"]));
    await repo.saveDraft(emptyDraft({ businessName: "Test Roofing", trade: "roofing", metro: "greater-phoenix", area: "North Phoenix", projectType: "Tile roof repair", work: "We replaced the underlayment.", photoId: id }));
    render(<PilotRoot Router={at(paths.claim("save"))} repository={repo} server={fakeServer({ failSaves: true })} />);
    fireEvent.click(await screen.findByRole("button", { name: "Continue as the owner" }));
    expect(await screen.findByText("The save failed. Nothing was stored. Try again.")).toBeInTheDocument();
    await waitFor(async () => expect(await repo.getDraft()).not.toBeNull());
  });
  it("opens nothing for a private link with no token", async () => {
    render(<PilotRoot Router={at("/pilot/approve")} repository={createPilotRepository()} server={fakeServer()} />);
    expect(await screen.findByRole("heading", { level: 1, name: "This link does not open anything." })).toBeInTheDocument();
  });
});

describe("pilot data change", () => {
  const sql = readFileSync("db/pilot/step2.sql", "utf8");
  it("only adds pilot_ objects and locks every table", () => {
    const tables = [...sql.matchAll(/CREATE TABLE public\.(\w+)/g)].map((m) => m[1]);
    expect(tables.length).toBe(16);
    for (const t of tables) {
      expect(t.startsWith("pilot_"), t).toBe(true);
      expect(sql, t).toContain(`ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;`);
      expect(sql, t).toContain(`REVOKE ALL ON public.${t} FROM PUBLIC, anon, authenticated;`);
    }
    expect(sql).not.toMatch(/CREATE POLICY|ALTER TABLE public\.(?!pilot_)|DROP |TRUNCATE|auth\.users|storage\./i);
    for (const m of sql.matchAll(/CREATE FUNCTION public\.(\w+)/g)) expect(m[1].startsWith("pilot_"), m[1]).toBe(true);
    for (const m of sql.matchAll(/CREATE FUNCTION[^$]*?(?=AS\s*\$\$|AS\n\$\$)/g)) if (/SECURITY DEFINER/.test(m[0])) expect(m[0]).toMatch(/SET search_path = public/);
  });
  it("matches the recorded migration and ships no fixture or switch-on row with it", () => {
    expect(readFileSync("drizzle/migrations/0090_pilot_step2_sharing.sql", "utf8").trim()).toBe(sql.trim());
    expect(sql).not.toMatch(/INSERT INTO public\.pilot_(settings|actors|businesses) \([^)]*\) VALUES \('(enabled|tester)/);
    expect(sql).not.toContain("pilot-fixture");
  });
});
