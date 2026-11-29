import { beforeEach, describe, expect, it } from "vitest";
import { analyticsContext, isIgnoredAdKey, safeAnalyticsAttribution } from "@/lib/analyticsPrivacy";
import { parseAttribution } from "@/lib/attribution";
import { captureFirstTouch } from "@/lib/firstTouch";
import { acquisitionOf } from "@/lib/instantPreview";

const UTM = "utm_source=chatgpt&utm_medium=paid_ai&utm_campaign=free_signup";
const IGNORED = ["gad_source", "gad_campaignid", "gbraid", "wbraid", "gclsrc", "dclid", "msclkid", "ttclid", "twclid",
  "li_fat_id", "srsltid", "_gl", "mc_cid", "mc_eid", "igshid", "epik", "oaiclid", "oai_ref", "openai_click", "xyzclid"];

beforeEach(() => sessionStorage.clear());

describe("ad-platform click parameters", () => {
  it.each(IGNORED)("records a visit carrying %s with only the utm keys", key => {
    const href = `https://revvin.co/?${UTM}&${key}=abc123`;
    expect(analyticsContext(href, "anonymous")).toEqual({ path: "/", traffic: "marketing" });
    const stored = safeAnalyticsAttribution({ ...parseAttribution(new URL(href).search), [key]: "abc123" });
    expect(stored).toEqual({ utm_source: "chatgpt", utm_medium: "paid_ai", utm_campaign: "free_signup" });
  });
  it("still drops a visit with an unknown key such as token", () => {
    expect(analyticsContext(`https://revvin.co/?${UTM}&token=abc`, "anonymous")).toBeNull();
    expect(isIgnoredAdKey("token")).toBe(false);
    expect(isIgnoredAdKey("averyveryverylongkeyclid")).toBe(false);
  });
  it("carries the landing acquisition into signup despite oaiclid", () => {
    captureFirstTouch(`https://revvin.co/?${UTM}&oaiclid=abc`);
    expect(acquisitionOf(null, "https://revvin.co/signup")).toEqual({ landing_path: "/", utm_source: "chatgpt", utm_medium: "paid_ai", utm_campaign: "free_signup" });
  });
  it("silently drops a curly-brace utm_term but keeps the other keys", () => {
    const href = `https://revvin.co/?${UTM}&utm_term=%7Bkeyword%7D&gclid=abc`;
    expect(analyticsContext(href, "anonymous")).not.toBeNull();
    expect(safeAnalyticsAttribution(parseAttribution(new URL(href).search))).toEqual({ utm_source: "chatgpt", utm_medium: "paid_ai", utm_campaign: "free_signup", gclid: "abc" });
  });
});
