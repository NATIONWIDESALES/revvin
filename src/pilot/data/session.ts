/** Who this browser is acting as in the pilot. A pilot actor token only: it is not a REVVIN account and opens nothing outside /pilot. */
import type { OwnerSession } from "./server";

/** Draft fixtures. These tokens match rows that exist only in a draft's example data. */
export const FIXTURES = {
  tester: "pilot-fixture-tester",
  operator: "pilot-fixture-operator",
  owners: [
    { label: "Saguaro Sample Roofing (fictional)", token: "pilot-fixture-owner-saguaro", business: { id: "a0000000-0000-4000-8000-000000000001", slug: "saguaro-sample-roofing", name: "Saguaro Sample Roofing (fictional)" } },
    { label: "Example Pavers of Plano (fictional)", token: "pilot-fixture-owner-pavers", business: { id: "a0000000-0000-4000-8000-000000000002", slug: "example-pavers-of-plano", name: "Example Pavers of Plano (fictional)" } },
  ],
} as const;

const KEY = "revvin-pilot-actor";
type Listener = () => void;
const listeners = new Set<Listener>();
let cached: OwnerSession | null | undefined;

function read(): OwnerSession | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as OwnerSession;
    return typeof v?.token === "string" && typeof v?.business?.id === "string" ? v : null;
  } catch { return null; }
}
export function getSession(): OwnerSession | null {
  if (cached === undefined) cached = read();
  return cached;
}
export function setSession(next: OwnerSession | null) {
  cached = next;
  try { if (next) window.localStorage.setItem(KEY, JSON.stringify(next)); else window.localStorage.removeItem(KEY); } catch { /* memory only */ }
  listeners.forEach((l) => l());
}
export function subscribeSession(l: Listener) { listeners.add(l); return () => { listeners.delete(l); }; }
/** Test helper. */
export function resetSessionCache() { cached = undefined; }

/** An anonymous random id for this browser, used only inside the pilot to count steps. It is not an account and holds nothing a person typed. */
const VISITOR_KEY = "revvin-pilot-visitor";
let memory: string | null = null;

export function visitorId(): string {
  if (memory) return memory;
  try {
    const saved = window.localStorage.getItem(VISITOR_KEY);
    if (saved && /^[0-9a-f-]{36}$/.test(saved)) { memory = saved; return saved; }
  } catch { /* memory only */ }
  memory = crypto.randomUUID();
  try { window.localStorage.setItem(VISITOR_KEY, memory); } catch { /* memory only */ }
  return memory;
}
/** Tester helper: the next step is counted as a new visitor. */
export function resetVisitor() {
  memory = null;
  try { window.localStorage.removeItem(VISITOR_KEY); } catch { /* nothing stored */ }
}
/** Where a business visitor came from. A fixed list read from the address, never typed text. */
export function businessSource(raw: string | null): "ad" | "organic" | "referral" {
  return raw === "ad" || raw === "referral" ? raw : "organic";
}
