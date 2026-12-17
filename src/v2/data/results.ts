import type { Order } from "./types";

export interface Results {
  totalCents: number;
  refundCents: number;
  /** What the Boost cost in the end: the full price, fee included, less any refund. */
  paidCents: number;
  adSpentCents: number;
  reached: number;
  clicks: number;
  requests: number;
  validRequests: number;
  estimates: number | null;
  won: number | null;
  /** null when there were no valid requests. Never shown as zero or infinity. */
  costPerValidCents: number | null;
  /** Covered by a Growth credit: no separate price, so no cost per request is worked out for it alone. */
  credit: boolean;
}

export function summarize(order: Order): Results {
  const m = order.metrics ?? { reached: 0, clicks: 0, requests: 0, validRequests: 0 };
  // A Boost covered by a Growth credit cost nothing by itself: it is paid for by the monthly plan.
  const paidCents = order.credit ? 0 : order.totalCents - order.refundCents;
  return {
    totalCents: order.totalCents,
    refundCents: order.refundCents,
    paidCents,
    adSpentCents: order.adSpentCents,
    reached: m.reached,
    clicks: m.clicks,
    requests: m.requests,
    validRequests: m.validRequests,
    estimates: order.outcomes.estimates,
    won: order.outcomes.won,
    costPerValidCents: m.validRequests > 0 && !order.credit ? Math.round(paidCents / m.validRequests) : null,
    credit: Boolean(order.credit),
  };
}

/** Day 1 is the planned start date. Before it, this is zero or less. */
export function dayOf(order: Order, now: Date): number {
  const start = Date.parse(`${order.startDate}T00:00:00Z`);
  return Math.floor((now.getTime() - start) / 86_400_000) + 1;
}

/** From day 7, or once the Boost is done, ask the owner for estimates and wins they have not logged. */
export function needsOutcomes(order: Order, now: Date): boolean {
  if (order.sample || !["live", "paused", "completed"].includes(order.status)) return false;
  if (order.outcomes.estimates !== null && order.outcomes.won !== null) return false;
  return order.status === "completed" || dayOf(order, now) >= 7;
}

export type OutcomeErrors = Partial<Record<"estimates" | "won", string>>;
const count = (value: string) => (/^\d{1,4}$/.test(value.trim()) ? Number(value.trim()) : null);

export function validateOutcomes(input: { estimates: string; won: string }): { errors: OutcomeErrors; estimates: number; won: number } {
  const errors: OutcomeErrors = {};
  const estimates = count(input.estimates), won = count(input.won);
  if (estimates === null) errors.estimates = "Enter a whole number, 0 or more.";
  if (won === null) errors.won = "Enter a whole number, 0 or more.";
  else if (estimates !== null && won > estimates) errors.won = "Jobs won cannot be more than estimates given.";
  return { errors, estimates: estimates ?? 0, won: won ?? 0 };
}
