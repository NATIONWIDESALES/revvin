import { readFileSync } from "node:fs";
import { PRERENDER_ROUTES } from "@/content/seoRoutes";
import { ADVERTISING_MEASUREMENT_NOTICE } from "@/content/legal";
import { renderRoute, renderPrivateDoc, PRIVATE_DOCS, renderNotFoundDoc, renderLlmsFull } from "../../plugins/prerender";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
const auth = vi.hoisted(() => ({ user: null as null | { id: string }, loading: false }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));
import GoogleAdsTag from "@/components/GoogleAdsTag";
import { GOOGLE_TAG_ID, GOOGLE_ADS_SIGNUP_CONVERSION } from "@/config/brand";
import { captureGoogleSignupEligibility, pauseGoogleAds, trackGoogleSignup, trackGooglePageView } from "@/lib/googleAds";

const account = "11111111-1111-4111-8111-111111111111";
const script = () => document.querySelector('script[src*="googletagmanager.com/"]');
const calls = () => (window.dataLayer ?? []).filter(entry => typeof entry === "object" && entry !== null && "0" in entry)
  .map(entry => Array.from(entry as ArrayLike<unknown>));
const events = (name: string) => calls().filter(call => call[0] === "event" && call[1] === name);
const template = readFileSync("index.html", "utf8");
const defaults = { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" };
function staticBootstrap() {
  const doc = new DOMParser().parseFromString(template, "text/html");
  const inline = doc.head.querySelector("script");
  const loader = doc.head.querySelector("script#google-tag-loader");
  if (!inline?.textContent || !loader?.textContent) throw Error("Missing static Google bootstrap");
  window.dataLayer = [];
  new Function("window", "dataLayer", `${inline.textContent}; window.gtag = gtag;`)(window, window.dataLayer);
  // jsdom does not run markup scripts, so the loader is run the way the browser would on a normal page.
  document.head.appendChild(document.importNode(loader, true));
  runLoader(document, loader.textContent, "/");
}
function runLoader(target: Document, code: string, pathname: string) {
  new Function("document", "location", code)(target, { pathname });
}
const dropLoader = () => document.getElementById("google-tag-loader")?.remove();
function expectDenied() {
  expect(script()).not.toBeNull();
  expect(calls().filter(call => call[0] === "consent")).toEqual([["consent", "default", defaults]]);
  expect(calls().filter(call => call[0] === "event" || call[0] === "config")).toHaveLength(0);
}
let navigate: (path: string) => void = () => {};
function Navigation() { navigate = useNavigate(); return null; }
async function flush() { await act(async () => { vi.advanceTimersByTime(3100); }); }
async function mount(path = "/") {
  window.history.replaceState({}, "", path);
  const view = render(<MemoryRouter initialEntries={[path]}><Navigation /><GoogleAdsTag /></MemoryRouter>);
  await flush(); return view;
}
async function go(path: string) {
  await act(async () => { window.history.replaceState({}, "", path); navigate(path); }); await flush();
}
function region(country = "US") {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(`h=${location.hostname}\nloc=${country}\n`)));
}
beforeEach(() => {
  vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); auth.user = null; auth.loading = false;
  delete window.gtag; delete window.dataLayer; script()?.remove(); dropLoader(); staticBootstrap(); region();
  if (!AbortSignal.timeout) (AbortSignal as unknown as { timeout: () => AbortSignal }).timeout = () => new AbortController().signal;
  for (const [name, value] of Object.entries({ webdriver: false, userAgent: "Mozilla/5.0 Chrome/150.0.0.0 Safari/537.36", globalPrivacyControl: false, doNotTrack: null }))
    Object.defineProperty(navigator, name, { value, configurable: true });
});
afterEach(() => { cleanup(); delete window.gtag; delete window.dataLayer; script()?.remove(); dropLoader(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("Google tag permission and SPA page views", () => {
  it("discloses the always-loaded file separately from permission-gated measurement in every legal surface", () => {
    const disclosure = "The Google tag file itself loads on every page with measurement switched off by default, so Google receives a standard file request, including network IP address and browser request information, even where measurement is off; page views, click identifiers and the account-creation event are sent only when advertising measurement is allowed.";
    const privacy = PRERENDER_ROUTES.find(route => route.path === "/privacy");
    if (!privacy) throw Error("Missing privacy route");
    expect(ADVERTISING_MEASUREMENT_NOTICE).toContain(disclosure);
    expect(renderRoute(template, privacy)).toContain(disclosure);
    expect(renderLlmsFull()).toContain(disclosure);
    expect(readFileSync("public/llms.txt", "utf8")).toContain(disclosure);
    expect(readFileSync("src/pages/Privacy.tsx", "utf8")).toContain("{ADVERTISING_MEASUREMENT_NOTICE}");
  });
  it("uses the static container once with one page view per eligible navigation", async () => {
    expect(GOOGLE_TAG_ID).toBe("GTM-TX7W9QD3");
    await mount("/?gclid=click&gbraid=braid&wbraid=web"); const original = script();
    expect(original?.getAttribute("src")).toBe("https://www.googletagmanager.com/gtm.js?id=GTM-TX7W9QD3");
    expect(original?.parentElement).toBe(document.head);
    act(() => window.dispatchEvent(new Event("pointerdown"))); await flush();
    await go("/pricing"); await go("/signup");
    expect(script()).toBe(original); expect(calls().filter(call => call[0] === "js")).toHaveLength(1);
    expect(events("page_view").map(call => (call[2] as { page_path: string }).page_path)).toEqual(["/", "/pricing", "/signup"]);
    expect(events("page_view")[0][2]).toEqual({ page_location: `${location.origin}/?gclid=click&gbraid=braid&wbraid=web`, page_path: "/" });
    expect(calls().find(call => call[0] === "set")?.[1]).toMatchObject({ send_page_view: false, allow_enhanced_conversions: false, allow_google_signals: false });
    expect(calls().find(call => call[0] === "config")?.[2]).toMatchObject({
      send_page_view: false, allow_enhanced_conversions: false, ae_block_history: true, ae_block_form: true,
      user_data_settings: { enable_code: false, auto_detect: { email: false, phone: false, address: false } },
    });
    expect(calls().filter(call => call[0] === "consent").every(call => (call[2] as { ad_personalization: string }).ad_personalization === "denied")).toBe(true);
  });
  it("starts denied before React and keeps exactly one static tag", async () => {
    expectDenied();
    expect(calls()[0]).toEqual(["consent", "default", defaults]);
    const existing = script();
    await mount();
    expect(script()).toBe(existing);
    expect(document.querySelectorAll('script[src*="googletagmanager.com/"]')).toHaveLength(1);
    expect(calls().filter(call => call[0] === "consent" && call[1] === "update")).toEqual([
      ["consent", "update", { ad_storage: "granted", ad_user_data: "granted", ad_personalization: "denied" }],
    ]);
  });
  it("denies user data and personalization again when paused", async () => {
    await mount();
    act(() => pauseGoogleAds());
    expect(calls().filter(call => call[0] === "consent" && call[1] === "update").at(-1)).toEqual(["consent", "update", defaults]);
  });
  it("never injects a fallback when the static tag is absent", async () => {
    script()?.remove(); await mount();
    expect(script()).toBeNull();
    expect(calls().filter(call => call[0] === "event" || call[0] === "config" || call[1] === "update")).toHaveLength(0);
  });
  it("retains one denied-first tag loader in every public and private prerender document", () => {
    for (const html of [template, ...PRERENDER_ROUTES.map(route => renderRoute(template, route)),
      ...PRIVATE_DOCS.map(doc => renderPrivateDoc(template, doc)), renderNotFoundDoc(template)]) {
      const doc = new DOMParser().parseFromString(html, "text/html");
      // No measurement file is requested from markup; only the loader can add it.
      expect(doc.querySelectorAll("script[src]:not([type='module'])")).toHaveLength(0);
      const loaders = doc.querySelectorAll("script#google-tag-loader");
      expect(loaders).toHaveLength(1);
      expect(loaders[0].parentElement).toBe(doc.head);
      expect(html.match(/googletagmanager\.com/g)).toHaveLength(1);
      const bootstrap = doc.head.querySelector("script");
      expect(bootstrap?.textContent).toContain("analytics_storage: 'denied'");
      expect(bootstrap?.textContent).toContain("url_passthrough: false");
      expect(bootstrap?.textContent).toContain("ae_block_form: true");
      expect(bootstrap?.nextElementSibling).toBe(loaders[0]);
    }
  });
  it("adds the one tag right after the loader on normal pages and nothing on demo paths", () => {
    const fresh = (pathname: string) => {
      const doc = new DOMParser().parseFromString(template, "text/html");
      const loader = doc.head.querySelector("script#google-tag-loader")!;
      runLoader(doc, loader.textContent!, pathname);
      return { loader, tags: doc.querySelectorAll('script[src*="googletagmanager.com/"]') };
    };
    for (const path of ["/", "/pricing", "/signup", "/welcome", "/r/some-business", "/v2-previews", "/v2x", "/b/v2", "/x/v2-preview"]) {
      const { loader, tags } = fresh(path);
      expect(tags, path).toHaveLength(1);
      expect(tags[0].getAttribute("src"), path).toBe(`https://www.googletagmanager.com/gtm.js?id=${GOOGLE_TAG_ID}`);
      expect((tags[0] as HTMLScriptElement).async, path).toBe(true);
      expect(loader.nextElementSibling, path).toBe(tags[0]);
    }
    for (const path of ["/v2-preview", "/v2-preview/", "/v2-preview/promote", "/v2-preview/projects/original-tile-new-underlayment", "/v2-preview/companies/your-preview/add-job", "/v2", "/v2/", "/v2/explore", "/v2/pros/try", "/v2/pro/boost/abc"])
      expect(fresh(path).tags, path).toHaveLength(0);
  });
  it("blocks stored refusal", async () => { localStorage.setItem("revvin_advertising_choice", "denied"); await mount(); expectDenied(); });
  it.each(["globalPrivacyControl", "doNotTrack", "webdriver"])("blocks %s", async name => {
    Object.defineProperty(navigator, name, { value: name === "doNotTrack" ? "1" : true, configurable: true }); await mount(); expectDenied();
  });
  it("blocks bot user agents", async () => { Object.defineProperty(navigator, "userAgent", { value: "Googlebot", configurable: true }); await mount(); expectDenied(); });
  it.each(["DE", "GB", "CH", "NO", "XX", "T1", ""])("blocks excluded/unresolved region %s", async country => { region(country); await mount(); expectDenied(); });
  it("fails closed on unavailable region", async () => { vi.stubGlobal("fetch", vi.fn(async () => { throw Error("offline"); })); await mount(); expectDenied(); });
  it("rechecks withdrawal during region lookup", async () => {
    let resolve: (response: Response) => void = () => {};
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(done => { resolve = done; })));
    await mount(); localStorage.setItem("revvin_advertising_choice", "denied");
    await act(async () => { resolve(new Response(`h=${location.hostname}\nloc=US\n`)); }); expectDenied();
  });
  it.each(["/r/acme", "/dashboard", "/auth", "/__sa", "/partners", "/preview/x", "/sample", "/welcome", "/?demo=true", "/signup?email=private", "/?name=private"])("does not load on %s", async path => { await mount(path); expectDenied(); });
  it("remembers a demo visit on signup", async () => { await mount("/sample"); await go("/signup"); expectDenied(); expect(captureGoogleSignupEligibility()).toBeUndefined(); });
  it("waits for auth and blocks existing signed-in visitors", async () => { auth.loading = true; const view = await mount(); expectDenied(); auth.loading = false; auth.user = { id: account }; view.rerender(<MemoryRouter><Navigation /><GoogleAdsTag /></MemoryRouter>); await flush(); expectDenied(); });
  it("cleans validated preview handoff and retains all three Google click identifiers", async () => {
    await mount("/signup?name=Fixture&trade=roofing&reward=250&gclid=click&gbraid=braid&wbraid=web");
    expect(events("page_view")[0][2]).toEqual({ page_location: `${location.origin}/signup?gclid=click&gbraid=braid&wbraid=web`, page_path: "/signup" });
    expect(JSON.stringify(window.dataLayer)).not.toContain("Fixture");
  });
  it.each(["storage", "revvin:advertising-choice"])("immediately withdraws through %s and drops queued events", async event => {
    await mount("/signup"); const token = captureGoogleSignupEligibility();
    localStorage.setItem("revvin_advertising_choice", "denied"); act(() => window.dispatchEvent(new Event(event)));
    expect(events("page_view")).toHaveLength(0);
    expect(calls()).toEqual([["consent", "update", defaults]]);
    expect(await trackGoogleSignup(account, "Roofing", token)).toBe(false);
    await go("/pricing"); expect(events("page_view")).toHaveLength(0);
  });
  it("does not send on private navigation or replay it on return", async () => {
    await mount(); await go("/dashboard"); expect(trackGooglePageView("private")).toBe(false);
    await go("/pricing"); expect(events("page_view").map(call => (call[2] as { page_path: string }).page_path)).toEqual(["/", "/pricing"]);
  });
});

describe("Google new account reporting", () => {
  it("never gates account creation on trade or transmits an unrecognized value", async () => {
    await mount("/signup"); const token = captureGoogleSignupEligibility();
    await act(async () => { expect(await trackGoogleSignup(account, "private@example.test", token)).toBe(true); });
    expect(events("sign_up")).toEqual([["event", "sign_up", { method: "email" }]]);
  });
  it("reports a non-home-service signup once despite the auth race and allows welcome only once", async () => {
    const view = await mount("/signup"); const token = captureGoogleSignupEligibility(); expect(token).toBeDefined();
    auth.user = { id: account }; view.rerender(<MemoryRouter><Navigation /><GoogleAdsTag /></MemoryRouter>);
    await act(async () => { expect(await trackGoogleSignup(account, "Not a home-service business", token)).toBe(true); });
    expect(await trackGoogleSignup(account, "Roofing", token)).toBe(false);
    expect(events("sign_up")).toEqual([["event", "sign_up", { method: "email", signup_trade: "Not a home-service business" }]]);
    expect(events("conversion")).toEqual([["event", "conversion", { send_to: GOOGLE_ADS_SIGNUP_CONVERSION }]]);
    await go("/welcome"); expect(events("page_view").filter(call => (call[2] as { page_path: string }).page_path === "/welcome")).toHaveLength(1);
    await go("/dashboard"); await go("/welcome");
    expect(events("page_view").filter(call => (call[2] as { page_path: string }).page_path === "/welcome")).toHaveLength(1);
    expect(JSON.stringify(window.dataLayer)).not.toContain(account);
  });
  it("does not report welcome for an existing account even after permitted anonymous loading", async () => {
    const view = await mount(); auth.user = { id: account }; view.rerender(<MemoryRouter><Navigation /><GoogleAdsTag /></MemoryRouter>);
    await go("/welcome"); expect(events("page_view")).toHaveLength(1);
    expect(await trackGoogleSignup(account, "Roofing")).toBe(false);
  });
  it("sends one conversion per new account and never a second for the same account", async () => {
    await mount("/signup"); const first = captureGoogleSignupEligibility(); const second = captureGoogleSignupEligibility();
    await act(async () => { expect(await trackGoogleSignup(account, "Roofing", first)).toBe(true); });
    expect(events("conversion")).toEqual([["event", "conversion", { send_to: GOOGLE_ADS_SIGNUP_CONVERSION }]]);
    expect(await trackGoogleSignup(account, "Roofing", second)).toBe(false);
    expect(events("conversion")).toHaveLength(1);
    expect(events("sign_up")).toHaveLength(1);
    expect(JSON.stringify(window.dataLayer)).not.toContain(account);
  });
  it("sends no conversion when consent is refused or the eligibility token is missing", async () => {
    await mount("/signup"); const token = captureGoogleSignupEligibility();
    localStorage.setItem("revvin_advertising_choice", "denied"); act(() => window.dispatchEvent(new Event("revvin:advertising-choice")));
    expect(await trackGoogleSignup(account, "Roofing", token)).toBe(false);
    expect(await trackGoogleSignup("22222222-2222-4222-8222-222222222222", "Roofing")).toBe(false);
    expect(events("conversion")).toHaveLength(0);
    expect(events("sign_up")).toHaveLength(0);
  });
  it("sends no conversion when the supplied label is empty", async () => {
    await mount("/signup");
    vi.resetModules();
    vi.doMock("@/config/brand", async () => ({ ...(await vi.importActual<Record<string, unknown>>("@/config/brand")), GOOGLE_ADS_SIGNUP_CONVERSION: "" }));
    const fresh = await import("@/lib/googleAds");
    fresh.setGoogleAdPermission({ permitted: () => true, captureAllowed: () => true, consentAllowed: () => true, resolveConsent: async () => true });
    const token = fresh.captureGoogleSignupEligibility();
    await act(async () => { expect(await fresh.trackGoogleSignup(account, "Roofing", token)).toBe(true); });
    vi.doUnmock("@/config/brand");
    expect(events("sign_up")).toHaveLength(1);
    expect(events("conversion")).toHaveLength(0);
  });
  it("resolves permission for fast signup before the delayed tag starts", async () => {
    window.history.replaceState({}, "", "/signup"); render(<MemoryRouter initialEntries={["/signup"]}><Navigation /><GoogleAdsTag /></MemoryRouter>);
    const token = captureGoogleSignupEligibility();
    await act(async () => { expect(await trackGoogleSignup(account, "Roofing", token)).toBe(true); });
    expect(script()).not.toBeNull(); expect(events("sign_up")).toHaveLength(1);
  });
  it.each(["globalPrivacyControl", "doNotTrack"])("rechecks live %s for a signup snapshot", async name => {
    await mount("/signup"); const token = captureGoogleSignupEligibility();
    Object.defineProperty(navigator, name, { value: name === "doNotTrack" ? "1" : true, configurable: true });
    expect(await trackGoogleSignup(account, "Roofing", token)).toBe(false); expect(events("sign_up")).toHaveLength(0);
  });
});