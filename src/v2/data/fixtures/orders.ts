import type { Order, OrderEvent, OrderStatus, Project } from "../types";
import { PRODUCTS } from "../pricing";

interface Seed {
  n: number; by: string; product: "boost" | "boost-plus"; currency: "USD" | "CAD"; area: string; start: string; end: string;
  events: [OrderStatus, string, string?][]; spent: number; reached: number; clicks: number; requests: number; valid: number; estimates: number; won: number;
}

/** Four invented, finished Boosts with different outcomes. Every screen that shows one labels it a sample. */
const SEED: Seed[] = [
  // Good: seven valid requests and two jobs won.
  { n: 1, by: "c01", product: "boost-plus", currency: "CAD", area: "Maple Ridge, BC and about 25 km around it", start: "2026-10-03", end: "2026-10-16",
    events: [["draft", "2026-10-01T16:02:00Z"], ["paid", "2026-10-01T16:05:00Z"], ["in_review", "2026-10-01T16:05:00Z"], ["live", "2026-10-03T15:00:00Z"], ["completed", "2026-10-17T15:00:00Z"]],
    spent: 81000, reached: 21400, clicks: 512, requests: 9, valid: 7, estimates: 5, won: 2 },
  // Average: two valid requests, one estimate, nothing won yet.
  { n: 2, by: "c05", product: "boost", currency: "USD", area: "Scottsdale, AZ and about 15 miles around it", start: "2026-10-19", end: "2026-10-25",
    events: [["draft", "2026-10-16T18:20:00Z"], ["paid", "2026-10-16T18:24:00Z"], ["in_review", "2026-10-16T18:24:00Z"], ["live", "2026-10-19T14:00:00Z"], ["completed", "2026-10-26T14:00:00Z"]],
    spent: 35000, reached: 9800, clicks: 188, requests: 3, valid: 2, estimates: 1, won: 0 },
  // Zero: the ad ran in full and nobody asked for a quote.
  { n: 3, by: "c09", product: "boost", currency: "USD", area: "Fort Worth, TX and about 15 miles around it", start: "2026-11-02", end: "2026-11-08",
    events: [["draft", "2026-10-30T21:10:00Z"], ["paid", "2026-10-30T21:12:00Z"], ["in_review", "2026-10-30T21:12:00Z"], ["live", "2026-11-02T15:00:00Z"], ["completed", "2026-11-09T15:00:00Z"]],
    spent: 35000, reached: 8900, clicks: 131, requests: 0, valid: 0, estimates: 0, won: 0 },
  // Partial delivery: stopped on day 9 of 14, unspent ad money refunded.
  { n: 4, by: "c06", product: "boost-plus", currency: "USD", area: "Phoenix, AZ and about 15 miles around it", start: "2026-11-09", end: "2026-11-22",
    events: [["draft", "2026-11-06T17:40:00Z"], ["paid", "2026-11-06T17:44:00Z"], ["in_review", "2026-11-06T17:44:00Z"], ["live", "2026-11-09T15:00:00Z"],
      ["paused", "2026-11-17T19:30:00Z", "Paused on day 9 at the company's request."], ["completed", "2026-11-18T16:00:00Z", "Ended early. Unspent ad money refunded."]],
    spent: 41230, reached: 11200, clicks: 240, requests: 4, valid: 3, estimates: 2, won: 1 },
];

export function sampleOrders(projects: Project[]): Order[] {
  return SEED.map((s) => {
    const project = projects.find((p) => p.contractorId === s.by && p.sponsored) ?? projects.find((p) => p.contractorId === s.by)!;
    const price = PRODUCTS[s.product].price[s.currency];
    const events: OrderEvent[] = s.events.map(([status, at, note]) => ({ status, at, ...(note ? { note } : {}) }));
    return {
      id: `sample-${s.n}`, reference: `RB-SAMPLE${s.n}`, contractorId: s.by, projectId: project.id, productId: s.product, currency: s.currency,
      ...price, days: PRODUCTS[s.product].days, areaLabel: s.area, startDate: s.start, endDate: s.end,
      status: "completed", events, confirmationId: `sample-${s.n}`, confirmedAt: events[0].at, createdAt: events[0].at,
      adSpentCents: s.spent, refundCents: price.adsCents - s.spent,
      metrics: { reached: s.reached, clicks: s.clicks, requests: s.requests, validRequests: s.valid },
      outcomes: { estimates: s.estimates, won: s.won }, sample: true, simulated: false,
    };
  });
}
