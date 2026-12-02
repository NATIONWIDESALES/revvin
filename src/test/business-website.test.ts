import { describe, expect, it } from "vitest";
import { normalizeBusinessWebsite } from "@/lib/businessWebsite";
import { safeAnalyticsMeta, milestoneContext } from "@/lib/analyticsPrivacy";

describe("optional business website", () => {
  it.each([
    ["  YourBusiness.COM  ", "https://yourbusiness.com/"],
    ["HTTP://Example.COM/Contact", "http://example.com/Contact"],
    ["example.com?x=1", "https://example.com/?x=1"],
    ["www.example.com/work", "https://www.example.com/work"],
  ])("normalizes %s", (input, output) => expect(normalizeBusinessWebsite(input)).toBe(output));
  it.each(["", "not a website", "hello", "javascript:alert(1)", "https://user:pass@example.com", "https://localhost", "https://example.com:88", "https://127.0.0.1", "https://-example.com", "a".repeat(301)])("clears invalid optional input %s", input => expect(normalizeBusinessWebsite(input)).toBeNull());
});
it.each(["signup", "dashboard", "profile", "claim"])("allows only fixed request source %s without personal data", source => {
  const context = milestoneContext("https://revvin.co/dashboard?email=secret", "website_preview_requested", "signed-in");
  expect(context).toEqual({ path: "/dashboard", traffic: "product" });
  expect(safeAnalyticsMeta("website_preview_requested", { path: "/dashboard", traffic: "product" }, { source, email: "secret", website: "secret", cta: "hero_signup", surface: "onboarding", step: "publish" })).toEqual({ traffic: "product", is_demo: false, source });
});
it("drops unknown and unrelated preview sources", () => {
  expect(safeAnalyticsMeta("website_preview_requested", { path: "/signup", traffic: "product" }, { source: "landing" })).toEqual({ traffic: "product", is_demo: false });
});