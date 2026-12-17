import type { Order, PlanId } from "./types";
import { isActive } from "./orders";

/** Growth includes this many standard Boosts each calendar month. */
export const GROWTH_CREDITS = 2;

const monthOf = (iso: string) => iso.slice(0, 7);
const paidAt = (o: Order) => o.events.find((e) => e.status === "paid")?.at;

/** Credits used this month: Boosts paid with a credit that were not refunded. */
export function creditsUsed(orders: Order[], now: Date): number {
  const month = monthOf(now.toISOString());
  return orders.filter((o) => !o.sample && o.credit && o.status !== "draft" && o.status !== "refunded" && monthOf(paidAt(o) ?? "") === month).length;
}

export interface GrowthSummary {
  onGrowth: boolean;
  creditsTotal: number;
  creditsUsed: number;
  creditsLeft: number;
  /** Paid for and not finished, soonest first. */
  upcoming: Order[];
  month: { key: string; boosts: number; adSpentCents: number; paidCents: number; reached: number; clicks: number; requests: number; validRequests: number; costPerValidCents: number | null };
}

/** What the Growth view shows. Only this business's own orders count: samples never do. */
export function growthSummary(plan: PlanId, orders: Order[], now: Date, planFeeCents = 0): GrowthSummary {
  const mine = orders.filter((o) => !o.sample);
  const key = monthOf(now.toISOString());
  const used = creditsUsed(mine, now);
  const thisMonth = mine.filter((o) => o.status !== "draft" && o.status !== "refunded" && monthOf(paidAt(o) ?? "") === key);
  const sum = (pick: (o: Order) => number) => thisMonth.reduce((n, o) => n + pick(o), 0);
  // What the month cost: the Growth fee, plus any Boost paid for separately. Credit Boosts add nothing.
  const paidCents = (plan === "growth" ? planFeeCents : 0) + sum((o) => (o.credit ? 0 : o.totalCents - o.refundCents)), validRequests = sum((o) => o.metrics?.validRequests ?? 0);
  return {
    onGrowth: plan === "growth", creditsTotal: GROWTH_CREDITS, creditsUsed: used, creditsLeft: plan === "growth" ? Math.max(0, GROWTH_CREDITS - used) : 0,
    upcoming: mine.filter((o) => isActive(o.status)).sort((a, b) => a.startDate.localeCompare(b.startDate)),
    month: {
      key, boosts: thisMonth.length, adSpentCents: sum((o) => o.adSpentCents), paidCents, reached: sum((o) => o.metrics?.reached ?? 0), clicks: sum((o) => o.metrics?.clicks ?? 0),
      requests: sum((o) => o.metrics?.requests ?? 0), validRequests, costPerValidCents: validRequests > 0 ? Math.round(paidCents / validRequests) : null,
    },
  };
}
