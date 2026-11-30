import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ city: vi.fn(), search: vi.fn() }));
vi.mock("@/lib/directory", async (original) => ({
  ...await original<typeof import("@/lib/directory")>(),
  cityLocation: mocks.city, searchMap: mocks.search,
  visibleTrades: async () => new Set(), directoryClusters: async () => [],
  earnSearch: async () => ({ rows: [], total: 0 }),
}));
vi.mock("@/lib/track", () => ({ track: vi.fn() }));
vi.mock("@/lib/quotes", async (original) => ({ ...await original<typeof import("@/lib/quotes")>(), nearestCity: async () => null }));
vi.mock("@/components/SEOHead", () => ({ default: () => null }));
vi.mock("@/components/marketplace/GetQuotes", () => ({ default: () => null }));
vi.mock("@/components/marketplace/DirectoryMap", () => ({ default: () => null }));
import Marketplace from "@/pages/Marketplace";

beforeEach(() => {
  mocks.city.mockReset().mockResolvedValue(null);
  mocks.search.mockReset().mockResolvedValue({ rows: [], total: 0 });
  window.history.replaceState({}, "", "/marketplace");
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const mount = () => render(<MemoryRouter><Marketplace /></MemoryRouter>);
const searched = (q: string) => expect(mocks.search).toHaveBeenCalledWith(expect.objectContaining({ q, offset: 0 }));

describe("marketplace business-name search", () => {
  it("searches a typed business name after a city miss and searches subsequent names", async () => {
    mount();
    fireEvent.change(screen.getByPlaceholderText("Business name or city"), { target: { value: "Smith Plumbing" } });
    await waitFor(() => searched("Smith Plumbing"));
    fireEvent.change(screen.getByPlaceholderText("Business name or city"), { target: { value: "Jones Electric" } });
    await waitFor(() => searched("Jones Electric"));
  });
  it("searches a business name loaded from the URL", async () => {
    window.history.replaceState({}, "", "/marketplace?q=Smith%20Plumbing");
    mount();
    await waitFor(() => searched("Smith Plumbing"));
  });
  it("falls back to business-name search if city lookup fails", async () => {
    mocks.city.mockRejectedValue(new Error("City lookup unavailable"));
    mount();
    fireEvent.change(screen.getByPlaceholderText("Business name or city"), { target: { value: "Smith Plumbing" } });
    await waitFor(() => searched("Smith Plumbing"));
  });
  it("keeps known cities as map searches without a business-name filter", async () => {
    mocks.city.mockResolvedValue({ lat: 33.45, lng: -112.07 });
    mount();
    fireEvent.change(screen.getByPlaceholderText("Business name or city"), { target: { value: "Phoenix" } });
    await waitFor(() => expect(mocks.city).toHaveBeenCalledWith("Phoenix"));
    await waitFor(() => expect(mocks.search).toHaveBeenCalledWith(expect.objectContaining({ q: "", bounds: expect.objectContaining({ minLat: expect.any(Number) }) })));
    expect(mocks.search.mock.calls.some(([opts]) => opts.q === "Phoenix")).toBe(false);
  });
});