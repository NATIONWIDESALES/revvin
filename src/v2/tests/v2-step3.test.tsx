import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { SEED, createLocalRepository, FormError, growthSummary, GROWTH_CREDITS, summarize, validateReview, validateLink, validateDomain, type JobInput, type ProfileInput } from "@/v2/data";
import { qrModules, SIGN_LAYOUTS, wrapLines } from "@/v2/features/sign";
import { v2SitemapPaths, V2_SITEMAP_PUBLISHED } from "@/v2/seo";
import { DRAFT_NOTICE, HOW_IT_WORKS, LEGAL_DOCS } from "@/v2/content/legal";
import V2Root from "@/v2/app";

let n = 0, clock = Date.parse("2026-12-17T12:00:00Z");
const repo = () => createLocalRepository(SEED, { now: () => new Date((clock += 1000)), code: () => `S${String(++n).padStart(5, "0")}` });
const photo = { src: "/sample.jpg", alt: "A patio" };
const job: JobInput = { serviceSlug: "paver-patios", citySlug: "phoenix", title: "Paver patio behind a ranch house", done: "We laid a herringbone patio over a new compacted base.", size: "420 sq ft", days: "4", stayed: "", photos: [photo, photo] };
const profile: ProfileInput = { name: "Test Paving", tradeSlugs: ["hardscaping-paving"], citySlug: "phoenix", otherCitySlugs: [], phone: "602-555-0100", email: "owner@test.example", initials: "TP", logo: "", about: "Patios in Phoenix." };
const ask = (projectId: string | undefined, source: "ad" | "project" | "profile" = "ad") => ({ contractorId: "me", projectId, name: "Sam Example", email: "sam@example.com", phone: "", postalCode: "85018", need: "A patio like this one please.", timeframe: "asap", photoCount: 0, consent: true, source });
const confirm = (projectId: string, confirmationId: string, productId = "boost") => ({ projectId, productId, confirmationId, ownsPhotos: true, homeownerAgreed: true });

async function live() {
  const r = repo();
  await r.createAccount(profile);
  const project = await r.saveOwnProject(job, { visibility: "page" });
  const order = await r.startCheckout(confirm(project.id, "c1"));
  await r.payOrder(order.id, "c1");
  return { r, project, order };
}
const at = (path: string, r = repo()) => {
  const Router = ({ children }: { children?: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;
  return { r, ...render(<V2Root Router={Router as never} repository={r} />) };
};

describe("REVVIN 2.0 admin operations", () => {
  it("keeps the approved creative as it was at payment, with both confirmations on file", async () => {
    const { r, project, order } = await live();
    const paid = (await r.getOrder(order.id))!;
    expect(paid.creative).toMatchObject({ headline: job.title, businessName: "Test Paving", primary: "A 420 sq ft paver patio in Phoenix, finished in 4 days. Work by Test Paving." });
    expect(paid.creative!.photos).toHaveLength(2);
    expect(paid.confirmedAt).toBeTruthy();
    await r.saveOwnProject({ ...job, title: "A different title entirely" }, { id: project.id, visibility: "page" });
    expect((await r.getOrder(order.id))!.creative!.headline).toBe(job.title);
  });

  it("approves, syncs spend, pauses, resumes and stops with the unspent ad money refunded, logging each step", async () => {
    const { r, order } = await live();
    await expect(r.adminSyncSpend(order.id)).rejects.toThrow();
    await expect(r.adminAct(order.id, "pause")).rejects.toThrow();
    expect((await r.adminAct(order.id, "approve")).status).toBe("live");
    const synced = await r.adminSyncSpend(order.id);
    expect(synced.adSpentCents).toBe(5000);
    await r.adminSyncSpend(order.id);
    expect((await r.adminAct(order.id, "pause")).status).toBe("paused");
    expect((await r.adminAct(order.id, "resume")).status).toBe("live");
    const stopped = await r.adminAct(order.id, "stop");
    expect([stopped.status, stopped.adSpentCents, stopped.refundCents]).toEqual(["completed", 10000, 25000]);
    expect(summarize(stopped).paidCents).toBe(59900 - 25000);
    expect(stopped.activity!.map((a) => a.by)).toEqual(["contractor", "admin", "system", "system", "admin", "admin", "admin"]);
    await expect(r.adminAct(order.id, "refund")).rejects.toThrow();
    await expect(r.adminAct("sample-1", "pause")).rejects.toThrow("read only");
    expect((await r.listNotifications()).filter((x) => x.kind === "admin").every((x) => x.delivered === false)).toBe(true);
  });

  it("refunds in full an order that never ran", async () => {
    const { r, order } = await live();
    const refunded = await r.adminAct(order.id, "refund");
    expect([refunded.status, refunded.refundCents, refunded.adSpentCents]).toEqual(["refunded", 59900, 0]);
  });

  it("stops all ads at once and lets nothing go live until the stop is lifted", async () => {
    const { r, order } = await live();
    await r.adminAct(order.id, "approve");
    expect((await r.setAdsStopped(true)).adsStopped).toBe(true);
    expect((await r.getOrder(order.id))!.status).toBe("paused");
    await expect(r.adminAct(order.id, "resume")).rejects.toThrow("stopped");
    await expect(r.advanceOrder(order.id, "live")).rejects.toThrow("stopped");
    expect((await r.setAdsStopped(false)).adsStopped).toBe(false);
    expect((await r.getOrder(order.id))!.status).toBe("paused");
    expect((await r.adminAct(order.id, "resume")).status).toBe("live");
  });

  it("shows the admin requests without the homeowner's name, contact details or message", async () => {
    const { r, project } = await live();
    await r.createQuoteRequest(ask(project.id));
    const rows = await r.adminListRequests();
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toMatch(/Sam Example|sam@example\.com|85018|patio like this/);
    expect(rows[0]).toMatchObject({ contractorName: "Test Paving", source: "ad", stage: "new" });
    const contractors = await r.adminListContractors();
    expect(contractors).toHaveLength(13);
    expect(contractors.find((c) => c.contractor.id === "me")).toMatchObject({ projects: 1, boosts: 1, requests: 1 });
  });

  it("queues for social only jobs with a paid Boost and confirmations, never drafts or refunds", async () => {
    const { r, project, order } = await live();
    const queue = await r.listSocialQueue();
    expect(queue.map((i) => i.project.id)).toContain(project.id);
    expect(queue.filter((i) => i.project.sample)).toHaveLength(4);
    expect(queue.find((i) => i.project.id === project.id)!.caption).toContain("Project of the day");
    await r.setSocialStatus(project.id, "scheduled");
    expect((await r.listSocialQueue()).find((i) => i.project.id === project.id)!.status).toBe("scheduled");
    await r.adminAct(order.id, "refund");
    expect((await r.listSocialQueue()).map((i) => i.project.id)).not.toContain(project.id);
  });
});

describe("REVVIN 2.0 verified reviews", () => {
  it("allows a review only from a won request, once, and shows it on the job and the page", async () => {
    const { r, project } = await live();
    const request = await r.createQuoteRequest(ask(project.id));
    await expect(r.requestReview(request.id)).rejects.toThrow("Won");
    await r.setLeadStage(request.id, "won");
    const review = await r.requestReview(request.id);
    expect((await r.requestReview(request.id)).token).toBe(review.token);
    expect(await r.listReviews({ contractorId: "me" })).toHaveLength(0);
    await expect(r.submitReview(review.token, { rating: 6, comment: "Great work on the patio." })).rejects.toBeInstanceOf(FormError);
    await expect(r.submitReview("nope", { rating: 5, comment: "Great work on the patio." })).rejects.toThrow();
    const saved = await r.submitReview(review.token, { rating: 5, comment: "Great work on the patio." });
    expect(saved).toMatchObject({ status: "submitted", rating: 5, projectId: project.id, homeownerName: "Sam Example" });
    await expect(r.submitReview(review.token, { rating: 1, comment: "Changed my mind about it." })).rejects.toThrow("already");
    // A link for a request that is no longer Won is closed. The posted review stays.
    const other = await r.createQuoteRequest(ask(project.id));
    await r.setLeadStage(other.id, "won");
    const second = await r.requestReview(other.id);
    await r.setLeadStage(other.id, "lost");
    await expect(r.submitReview(second.token, { rating: 5, comment: "Great work on the patio." })).rejects.toThrow("no longer open");
    expect(await r.listReviews({ projectId: project.id })).toHaveLength(1);
    expect(await r.listReviews({ contractorId: "c01" })).toHaveLength(0);
    expect((await r.listNotifications()).find((x) => x.kind === "review")?.body).toContain(`/v2/review/${review.token}`);
  });

  it("validates ratings, comments, the Google link and the custom domain", async () => {
    expect(validateReview({ rating: 4, comment: "Tidy crew, done on time." })).toEqual({});
    expect(Object.keys(validateReview({ rating: 0, comment: "short" })).sort()).toEqual(["comment", "rating"]);
    expect(validateReview({ rating: 2.5, comment: "Tidy crew, done on time." }).rating).toBeTruthy();
    expect(validateLink("")).toBeUndefined();
    expect(validateLink("https://g.page/r/abc123/review")).toBeUndefined();
    for (const bad of ["http://g.page/r/abc", "javascript:alert(1)", "g.page/r/abc", "https://nodot"]) expect(validateLink(bad), bad).toBeTruthy();
    expect(validateDomain("www.testpaving.com")).toBeUndefined();
    for (const bad of ["https://testpaving.com", "testpaving", "test paving.com", "www.revvin.co", "a.com/path"]) expect(validateDomain(bad), bad).toBeTruthy();
    const { r } = await live();
    await expect(r.setGoogleReviewUrl("ftp://x.y")).rejects.toBeInstanceOf(FormError);
    expect((await r.setGoogleReviewUrl("https://g.page/r/abc123/review")).googleReviewUrl).toBe("https://g.page/r/abc123/review");
    expect((await r.setCustomDomain("WWW.TestPaving.com")).customDomain).toBe("www.testpaving.com");
  });

  it("takes a homeowner from the review link to a posted review, then offers the Google link", async () => {
    const { r, project } = await live();
    await r.setGoogleReviewUrl("https://g.page/r/abc123/review");
    const request = await r.createQuoteRequest(ask(project.id));
    await r.setLeadStage(request.id, "won");
    const review = await r.requestReview(request.id);
    const view = at(`/v2/review/${review.token}`, r);
    expect(await screen.findByRole("heading", { level: 1, name: "How did Test Paving do?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Post my review" }));
    expect(await screen.findByText("Choose a rating from 1 to 5.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /5/ }));
    fireEvent.change(screen.getByLabelText("Your review"), { target: { value: "They kept the old steps and the patio is dead level." } });
    fireEvent.click(screen.getByRole("button", { name: "Post my review" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Thank you, Sam." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Leave a Google review too" })).toHaveAttribute("href", "https://g.page/r/abc123/review");
    expect(screen.getByRole("link", { name: "Leave a Google review too" })).toHaveAttribute("rel", "noopener noreferrer");
    view.unmount();
    at(`/v2/projects/${project.slug}`, r);
    expect(await screen.findByText("They kept the old steps and the patio is dead level.")).toBeInTheDocument();
    expect(screen.getByText("Verified REVVIN job")).toBeInTheDocument();
    expect(screen.getByText("5 out of 5")).toBeInTheDocument();
  });

  it("shows no rating in structured data until a verified review exists", async () => {
    const view = at("/v2/companies/alouette-stoneworks");
    expect(await screen.findByText(/Reviews come from verified REVVIN jobs/)).toBeInTheDocument();
    const ld = JSON.parse(document.head.querySelector('script[type="application/ld+json"][data-r2]')!.textContent!);
    expect(ld).toMatchObject({ "@type": "LocalBusiness", name: "Alouette Stoneworks", telephone: "604-555-0112" });
    expect(ld.aggregateRating).toBeUndefined();
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toContain("Alouette Stoneworks");
    expect(document.head.querySelector('meta[property="og:image"]')?.getAttribute("content")).toMatch(/project-\d+\.jpg$/);
    view.unmount();
    expect(document.head.querySelector('script[type="application/ld+json"][data-r2]')).toBeNull();
  });
});

describe("REVVIN 2.0 signs, Growth, analytics and site", () => {
  it("lays out a letter sheet and an 18 by 24 inch yard sign at true size, with a scannable code", () => {
    expect([SIGN_LAYOUTS.letter.pageWidth, SIGN_LAYOUTS.letter.pageHeight]).toEqual([612, 792]);
    expect([SIGN_LAYOUTS.yard.pageWidth, SIGN_LAYOUTS.yard.pageHeight]).toEqual([18 * 72, 24 * 72]);
    for (const l of Object.values(SIGN_LAYOUTS)) expect(l.width / l.height).toBeCloseTo(l.pageWidth / l.pageHeight, 3);
    const modules = qrModules("/v2/projects/paver-patio-albion-maple-ridge");
    expect(modules.length).toBeGreaterThanOrEqual(21);
    expect(modules.every((row) => row.length === modules.length)).toBe(true);
    // The three finder squares that every QR code carries.
    expect([modules[0][0], modules[0][modules.length - 1], modules[modules.length - 1][0]]).toEqual([true, true, true]);
    expect(wrapLines("one two three four five six", 9, (s) => s.length, 2)).toEqual(["one two", "three..."]);
  });

  it("covers a standard Boost with a Growth credit, twice a month, and never Boost Plus", async () => {
    const r = repo();
    await r.createAccount(profile);
    await r.setPlan("growth");
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      const p = await r.saveOwnProject({ ...job, title: `Patio number ${i + 1} in Phoenix` }, { visibility: "page" });
      const o = await r.startCheckout(confirm(p.id, `g${i}`));
      await r.payOrder(o.id, `g${i}`);
      ids.push(o.id);
    }
    const orders = await r.listOrders();
    expect(ids.map((id) => orders.find((o) => o.id === id)!.credit)).toEqual([true, true, false]);
    const plus = await r.saveOwnProject({ ...job, title: "A fourth patio in Phoenix" }, { visibility: "page" });
    expect((await r.startCheckout(confirm(plus.id, "g9", "boost-plus"))).credit).toBe(false);
    const g = growthSummary("growth", await r.listOrders(), new Date(clock));
    expect([g.creditsTotal, g.creditsUsed, g.creditsLeft, g.month.boosts, g.upcoming.length]).toEqual([GROWTH_CREDITS, 2, 0, 3, 3]);
    expect(g.month.costPerValidCents).toBeNull();
    // The month costs the plan fee plus the one Boost paid for separately, never the credit Boosts.
    expect(growthSummary("growth", await r.listOrders(), new Date(clock), 119900).month.paidCents).toBe(119900 + 59900);
    // A credit Boost that never ran gives the credit back and refunds no money, because none was charged.
    const cancelled = await r.adminAct(ids[0], "refund");
    expect([cancelled.status, cancelled.refundCents]).toEqual(["refunded", 0]);
    expect(summarize(cancelled)).toMatchObject({ paidCents: 0, costPerValidCents: null, credit: true });
    await r.adminAct(ids[1], "approve");
    await r.adminSyncSpend(ids[1]);
    expect((await r.adminAct(ids[1], "stop")).refundCents).toBe(0);
    expect((await r.adminAct(ids[2], "refund")).refundCents).toBe(59900);
    expect(growthSummary("growth", await r.listOrders(), new Date(clock)).creditsLeft).toBe(1);
    expect(growthSummary("free", await r.listOrders(), new Date(clock))).toMatchObject({ onGrowth: false, creditsLeft: 0 });
    expect(growthSummary("growth", SEED.orders!, new Date(clock)).month.boosts).toBe(0);
  });

  it("counts views of this business's own page and jobs only, and requests by source", async () => {
    const { r, project } = await live();
    await r.recordView("profile", "me");
    await r.recordView("profile", "c01");
    await r.recordView("project", project.id);
    await r.recordView("project", project.id);
    await r.recordView("project", "p01");
    await r.createQuoteRequest(ask(project.id, "ad"));
    await r.createQuoteRequest(ask(project.id, "project"));
    await r.createQuoteRequest(ask(undefined, "profile"));
    expect(await r.getAnalytics()).toMatchObject({ profileViews: 1, projectViews: [{ projectId: project.id, views: 2 }], requestsBySource: { ad: 1, project: 1, profile: 1 }, totalRequests: 3 });
  });

  it("holds the 2.0 sitemap section back from the published sitemap", () => {
    const list = v2SitemapPaths(SEED);
    expect(V2_SITEMAP_PUBLISHED).toBe(false);
    expect(list).toContain("/v2/projects/paver-patio-albion-maple-ridge");
    expect(list).toContain("/v2/cities/maple-ridge/paver-patios");
    expect(list).toContain("/v2/legal/refunds");
    expect(new Set(list).size).toBe(list.length);
    expect(list.filter((p) => /\/(pro|admin|review|embed)(\/|$)/.test(p))).toEqual([]);
    for (const file of ["plugins/sitemap.ts", "plugins/prerender.ts", "src/content/seoRoutes.ts", "public/robots.txt"]) expect(readFileSync(file, "utf8"), file).not.toMatch(/["'`/]v2[/"'`]/);
  });

  it("marks every legal page as a draft for lawyer review and keeps the 1.0 legal pages apart", () => {
    expect(LEGAL_DOCS.map((d) => d.slug)).toEqual(["promotion-agreement", "photo-consent", "refunds"]);
    for (const d of [HOW_IT_WORKS, ...LEGAL_DOCS]) {
      expect(d.sections.length, d.slug).toBeGreaterThanOrEqual(4);
      expect(JSON.stringify(d), d.slug).not.toContain("\u2014");
    }
    expect(DRAFT_NOTICE).toMatch(/lawyer review/);
    expect(readFileSync("src/v2/content/legal.ts", "utf8")).not.toMatch(/from "@\//);
    expect(readFileSync("src/content/legal.ts", "utf8")).not.toMatch(/v2/);
  });
});

describe("REVVIN 2.0 step 3 pages", () => {
  it("shows the draft notice and the refund rules on the refund policy", async () => {
    at("/v2/legal/refunds");
    expect(await screen.findByRole("heading", { level: 1, name: "Refund policy" })).toBeInTheDocument();
    expect(screen.getByText(DRAFT_NOTICE)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "A Boost that never runs" })).toBeInTheDocument();
  });

  it("runs the admin console: filter the queue, approve an order and stop all ads after a confirmation", async () => {
    const { r, order } = await live();
    at("/v2/admin?state=in_review", r);
    expect(await screen.findByRole("heading", { level: 1, name: "Orders" })).toBeInTheDocument();
    expect((screen.getByLabelText("State") as HTMLSelectElement).value).toBe("in_review");
    expect(screen.queryByText("Sample")).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: /Test Paving: Paver patio behind a ranch house/ }));
    expect(await screen.findByRole("heading", { name: "Approved creative" })).toBeInTheDocument();
    expect(screen.getByText("A 420 sq ft paver patio in Phoenix, finished in 4 days. Work by Test Paving.")).toBeInTheDocument();
    expect(screen.getByText("The homeowner agreed to this job being shown")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Approve and go live" }));
    expect(await screen.findByRole("button", { name: "Sync spend (simulated)" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop all ads" }));
    const dialog = within(await screen.findByRole("alertdialog"));
    expect(dialog.getByText("Stop every live ad?")).toBeInTheDocument();
    expect((await r.getAdminState()).adsStopped).toBe(false);
    fireEvent.click(dialog.getByRole("button", { name: "Stop all ads" }));
    expect(await screen.findByText("All ads are stopped.")).toBeInTheDocument();
    await waitFor(async () => expect((await r.getOrder(order.id))!.status).toBe("paused"));
    fireEvent.click(await screen.findByRole("button", { name: "Resume" }));
    expect(await screen.findByText(/All ads are stopped\. Lift the stop/)).toBeInTheDocument();
  });

  it("offers a review request on a won lead, and the Growth view counts credits", async () => {
    const { r, project } = await live();
    const request = await r.createQuoteRequest(ask(project.id));
    await r.setLeadStage(request.id, "won");
    const view = at("/v2/pro/requests", r);
    fireEvent.click(await screen.findByRole("button", { name: "Send a review request" }));
    const link = await screen.findByRole("link", { name: "Open the homeowner's review page" });
    expect(link.getAttribute("href")).toMatch(/^\/v2\/review\/[a-z0-9]+$/);
    expect(screen.getByLabelText(/Your Google review link/)).toBeInTheDocument();
    view.unmount();
    await r.setPlan("growth");
    at("/v2/pro/growth", r);
    expect(await screen.findByText("2 of 2")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Use a credit on a job" })).toHaveAttribute("href", "/v2/pro");
  });
});
