import type { Order, OrderEvent, OrderStatus } from "./types";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  draft: "Draft, not paid", paid: "Paid", in_review: "In review", live: "Live", paused: "Paused", completed: "Completed", refunded: "Refunded",
};

/** Every move an order may make. Completed and refunded are final. */
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  draft: ["paid"],
  paid: ["in_review", "refunded"],
  in_review: ["live", "refunded"],
  live: ["paused", "completed"],
  paused: ["live", "completed"],
  completed: [],
  refunded: [],
};

export const nextStatuses = (status: OrderStatus): OrderStatus[] => NEXT[status];
export const canTransition = (from: OrderStatus, to: OrderStatus): boolean => NEXT[from].includes(to);
/** Paid for and not finished. A job can hold only one of these at a time. */
export const isActive = (status: OrderStatus): boolean => status === "paid" || status === "in_review" || status === "live" || status === "paused";
export const isFinal = (status: OrderStatus): boolean => NEXT[status].length === 0;

export class OrderTransitionError extends Error {
  constructor(public from: OrderStatus, public to: OrderStatus) { super(`An order cannot go from ${from} to ${to}.`); this.name = "OrderTransitionError"; }
}

export interface TransitionOptions { note?: string; /** Ad money actually spent, for a completed order. Defaults to all of it. */ adSpentCents?: number }

/**
 * Returns the order in its next state. Money follows the two refund rules:
 * a Boost that never ran is refunded in full, and a finished one returns unspent ad money.
 */
export function transition(order: Order, to: OrderStatus, at: string, options: TransitionOptions = {}): Order {
  if (!canTransition(order.status, to)) throw new OrderTransitionError(order.status, to);
  const event: OrderEvent = { status: to, at, ...(options.note ? { note: options.note } : {}) };
  const next: Order = { ...order, status: to, events: [...order.events, event] };
  // A Boost covered by a Growth credit was never charged, so there is no money to send back: the credit returns only if it never ran.
  if (to === "refunded") { next.adSpentCents = 0; next.refundCents = order.credit ? 0 : order.totalCents; }
  if (to === "completed") {
    const spent = options.adSpentCents ?? order.adsCents;
    if (!Number.isInteger(spent) || spent < 0 || spent > order.adsCents) throw new Error("Ad money spent must be whole cents within the ad budget.");
    next.adSpentCents = spent;
    next.refundCents = order.credit ? 0 : order.adsCents - spent;
  }
  return next;
}

export interface TimelineStep { status: OrderStatus; label: string; at?: string; note?: string; state: "done" | "current" | "upcoming" }
const MAIN: OrderStatus[] = ["draft", "paid", "in_review", "live", "completed"];

/** What has happened, in order, followed by the steps still to come. */
export function timeline(order: Order): TimelineStep[] {
  const steps: TimelineStep[] = order.events.map((e, i) => ({
    status: e.status, label: STATUS_LABEL[e.status], at: e.at, note: e.note, state: i === order.events.length - 1 ? "current" : "done",
  }));
  if (isFinal(order.status)) return steps;
  const from = order.status === "paused" ? MAIN.indexOf("live") : MAIN.indexOf(order.status);
  for (const status of MAIN.slice(from + 1)) steps.push({ status, label: STATUS_LABEL[status], state: "upcoming" });
  return steps;
}

/** "2026-12-17" plus 2 days is "2026-12-19". */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
