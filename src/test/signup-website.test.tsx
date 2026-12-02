import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
const h = vi.hoisted(() => ({ signup: vi.fn(), track: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signUp: h.signup }, functions: { invoke: async () => ({ error: null }) } } }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/lib/track", () => ({ track: h.track }));
vi.mock("@/lib/metaRegistration", () => ({ registrationConsent: async () => ({ advertising_allowed: false }), registrationEventId: () => "fixture", reportRegistration: vi.fn() }));
vi.mock("@/lib/googleAds", () => ({ captureGoogleSignupEligibility: () => null, trackGoogleSignup: vi.fn() }));
import SignupForm from "@/components/signup/SignupForm";
beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear(); sessionStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
  window.history.replaceState({}, "", "/signup");
  h.signup.mockResolvedValue({ data: { user: { id: "fixture", identities: [{ id: "fixture" }] }, session: null }, error: null });
});
afterEach(cleanup);
async function showAndFill(website: string, tick = false) {
  render(<MemoryRouter><SignupForm showStickyMobileBar={false} /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Business name"), { target: { value: "Fixture Business" } });
  fireEvent.change(screen.getByLabelText(/Business website/), { target: { value: website } });
  fireEvent.change(screen.getByLabelText("Work email"), { target: { value: "fixture@example.test" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "fixture-password" } });
  fireEvent.keyDown(screen.getByRole("combobox", { name: "Your trade" }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("option", { name: "Not a home-service business" }));
  const checkbox = screen.getByRole("checkbox");
  expect(checkbox).not.toBeChecked();
  if (tick) fireEvent.click(checkbox);
  const form = document.querySelector("form"); if (!form) throw Error("Missing form");
  fireEvent.submit(form);
  await waitFor(() => expect(h.signup).toHaveBeenCalledTimes(1));
}
it("passes a normalized website and explicit preview opt-in through account creation", async () => {
  await showAndFill(" Example.COM/Work ", true);
  expect(h.signup.mock.calls[0][0].options.data).toMatchObject({ business_website: "https://example.com/Work", website_preview_requested: true });
  await waitFor(() => expect(h.track).toHaveBeenCalledWith("website_preview_requested", { source: "signup" }));
});
it.each(["", "obvious junk", "javascript:alert(1)"])("optional website %s never blocks signup and does not opt in", async website => {
  await showAndFill(website);
  expect(h.signup.mock.calls[0][0].options.data).toMatchObject({ business_website: null, website_preview_requested: false });
  expect(h.track).not.toHaveBeenCalledWith("website_preview_requested", expect.anything());
});
it("does not report a request for an obfuscated existing account", async () => {
  h.signup.mockResolvedValue({ data: { user: { id: "fixture", identities: [] }, session: null }, error: null });
  await showAndFill("example.com", true);
  expect(h.track).not.toHaveBeenCalledWith("website_preview_requested", expect.anything());
});