import { describe, expect, it } from "vitest";
import { brandInk, cleanDomain, contrastRatio, onBrand, siteDescription, siteJsonLd, siteLimits, siteShowsRefer, siteSitemapEligible, siteTitle } from "@/lib/site";
import { analyticsContext, analyticsEventAllowed } from "@/lib/analyticsPrivacy";
import { FUNNEL_EVENTS } from "@/lib/track";
import { FREE_FEATURES, PRO_FEATURES } from "@/config/planFeatures";
import fs from "node:fs";

const base = { slug: "summit-roofing", name: "Summit Roofing", category: "Roofing", description: null, city: "Boise", state: "US-ID", service_area: null, phone: null, services: null, logo_url: null, cover_image_url: null, founded_year: null, license_number: null };

describe("site plan limits", () => {
  it("Free shows 3 photos, 3 reviews and the Revvin footer link", () => expect(siteLimits(false)).toEqual({ photos: 3, reviews: 3, revvinFooter: true, ownDomain: false }));
  it("Pro shows the full gallery and all reviews, no footer, own domain", () => expect(siteLimits(true)).toEqual({ photos: 30, reviews: Infinity, revvinFooter: false, ownDomain: true }));
  it("plan config lists the website on both plans", () => {
    expect(FREE_FEATURES.some((f) => /website/i.test(f.label))).toBe(true);
    expect(PRO_FEATURES.some((f) => /own domain/i.test(f.label))).toBe(true);
  });
});

describe("regulated trades", () => {
  it.each(["Real Estate", "Mortgage", "Insurance"])("%s never shows the refer block", (c) => expect(siteShowsRefer(c, true)).toBe(false));
  it("other trades show it only with a reward", () => { expect(siteShowsRefer("Roofing", true)).toBe(true); expect(siteShowsRefer("Roofing", false)).toBe(false); });
});

describe("SEO from real fields only", () => {
  it("title and description come from name, trade and city", () => {
    expect(siteTitle(base)).toBe("Summit Roofing, Roofing in Boise, ID");
    expect(siteDescription(base)).toBe("Summit Roofing offers roofing in Boise, ID. Request a quote.");
  });
  it("LocalBusiness leaves out every missing field", () => {
    const ld = siteJsonLd(base);
    for (const k of ["telephone", "image", "aggregateRating", "openingHours", "makesOffer", "foundingDate", "geo", "description"]) expect(ld).not.toHaveProperty(k);
    expect(ld.url).toBe("https://revvin.co/site/summit-roofing");
  });
  it("rating appears only with real reviews", () => {
    expect(siteJsonLd({ ...base, reviews: { count: 0, avg: null } })).not.toHaveProperty("aggregateRating");
    expect(siteJsonLd({ ...base, reviews: { count: 4, avg: 4.5 } }).aggregateRating).toEqual({ "@type": "AggregateRating", ratingValue: "4.5", reviewCount: 4 });
  });
  it("sitemap needs a description or services, plus a phone", () => {
    expect(siteSitemapEligible({ description: "We fix roofs", services: null, phone: null })).toBe(false);
    expect(siteSitemapEligible({ description: null, services: ["Repairs"], phone: "208" })).toBe(true);
    expect(siteSitemapEligible({ description: " ", services: [], phone: "208" })).toBe(false);
  });
});

describe("brand color contrast", () => {
  it.each(["#ffeb3b", "#14532d", "#000", "not-a-color", "#3b82f6"])("text on %s meets 4.5:1", (c) => {
    expect(contrastRatio(c === "not-a-color" ? "#14532d" : c, onBrand(c))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(brandInk(c), "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });
});

describe("own domain input", () => {
  it("cleans and validates", () => {
    expect(cleanDomain("https://www.MyRoofs.com/home")).toBe("myroofs.com");
    expect(cleanDomain("not a domain")).toBeNull();
    expect(cleanDomain("bad_domain.com")).toBeNull();
  });
});

describe("site analytics", () => {
  const ctx = analyticsContext("https://revvin.co/site/summit-roofing", "anonymous");
  it("stores the path as /site/:business only", () => expect(ctx?.path).toBe("/site/:business"));
  it("public site events are allowed there", () => {
    for (const e of ["site_viewed", "site_call_clicked", "site_quote_started"]) expect(analyticsEventAllowed(e, ctx!)).toBe(true);
  });
  it("rejects malformed site paths", () => expect(analyticsContext("https://revvin.co/site/Summit%20Roofing", "anonymous")).toBeNull());
  it("all six events are in the client and database lists", () => {
    const sql = fs.readFileSync("drizzle/migrations/0087_business_mini_website.sql", "utf8");
    for (const e of ["site_viewed", "site_call_clicked", "site_quote_started", "site_share_clicked", "site_style_changed", "domain_request_submitted"]) {
      expect(FUNNEL_EVENTS).toContain(e as never);
      expect(sql).toContain(`''${e}''`);
    }
  });
});
