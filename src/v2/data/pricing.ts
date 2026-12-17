import type { Currency, PlanId, ProductId } from "./types";

/** Whole cents everywhere. A split always adds up to its total. */
export interface Split { totalCents: number; adsCents: number; feeCents: number }

export interface Product {
  id: ProductId;
  name: string;
  days: number;
  summary: string;
  extras: string[];
  price: Record<Currency, Split>;
}

export const PRODUCTS: Record<ProductId, Product> = {
  boost: {
    id: "boost", name: "Boost", days: 7,
    summary: "One finished job as an ad on REVVIN's Facebook and Instagram for 7 days.",
    extras: [],
    price: {
      USD: { totalCents: 59900, adsCents: 35000, feeCents: 24900 },
      CAD: { totalCents: 79900, adsCents: 46700, feeCents: 33200 },
    },
  },
  "boost-plus": {
    id: "boost-plus", name: "Boost Plus", days: 14,
    summary: "The same ad for 14 days with more ad money behind it.",
    extras: ["Short video ad", "Printed job-site sign"],
    price: {
      USD: { totalCents: 99900, adsCents: 60000, feeCents: 39900 },
      CAD: { totalCents: 134900, adsCents: 81000, feeCents: 53900 },
    },
  },
};
export const PRODUCT_IDS = Object.keys(PRODUCTS) as ProductId[];
export const isProductId = (value: string): value is ProductId => value in PRODUCTS;

export interface Plan {
  id: PlanId;
  name: string;
  summary: string;
  includes: string[];
  boostsPerMonth: number;
  /** Per month. Free is zero. */
  price: Record<Currency, Split>;
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free", name: "Free", summary: "A company page for your finished jobs.", boostsPerMonth: 0,
    includes: ["Your company page", "Finished jobs on your page", "Quote requests that go to you only"],
    price: { USD: { totalCents: 0, adsCents: 0, feeCents: 0 }, CAD: { totalCents: 0, adsCents: 0, feeCents: 0 } },
  },
  pro: {
    id: "pro", name: "Pro", summary: "Tools for answering requests faster.", boostsPerMonth: 0,
    includes: ["Everything in Free", "Instant Reply to new requests", "JobDrop: add a job by text"],
    price: { USD: { totalCents: 7900, adsCents: 0, feeCents: 7900 }, CAD: { totalCents: 10900, adsCents: 0, feeCents: 10900 } },
  },
  growth: {
    id: "growth", name: "Growth", summary: "Two Boosts every month, with Pro included.", boostsPerMonth: 2,
    includes: ["Two Boosts a month", "Pro included"],
    price: { USD: { totalCents: 119900, adsCents: 70000, feeCents: 49900 }, CAD: { totalCents: 159900, adsCents: 93400, feeCents: 66500 } },
  },
};
export const PLAN_IDS = Object.keys(PLANS) as PlanId[];
export const isPlanId = (value: string): value is PlanId => value in PLANS;

/** Shown wherever a Boost is sold. */
export const BOOST_TERMS = ["No contract.", "Unspent ad money is refunded.", "A Boost that never runs is refunded in full.", "No guaranteed leads."] as const;

export const CURRENCIES: Currency[] = ["USD", "CAD"];
const PREFIX: Record<Currency, string> = { USD: "US$", CAD: "C$" };

/** BC businesses pay in Canadian dollars; everyone else in US dollars. */
export const currencyForRegion = (region: string): Currency => (region === "BC" ? "CAD" : "USD");

/** 59900 becomes "US$599"; 8557 becomes "US$85.57". Throws on anything that is not whole cents. */
export function formatMoney(cents: number, currency: Currency): string {
  if (!Number.isInteger(cents)) throw new Error("Money must be whole cents.");
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const rest = abs % 100;
  return `${cents < 0 ? "-" : ""}${PREFIX[currency]}${dollars}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
}

export interface Quote extends Split { productId: ProductId; currency: Currency; days: number }

/** The exact price of one Boost. The split is checked here so no screen can show money that does not add up. */
export function quoteFor(productId: ProductId, currency: Currency): Quote {
  const product = PRODUCTS[productId];
  const split = product.price[currency];
  if (split.adsCents + split.feeCents !== split.totalCents) throw new Error("Price split does not add up.");
  return { productId, currency, days: product.days, ...split };
}

/** "US$350 goes to ads. US$249 is REVVIN's fee." */
export function splitLine(split: Split, currency: Currency): string {
  if (split.totalCents === 0) return "No charge.";
  if (split.adsCents === 0) return `No ad money in this plan. ${formatMoney(split.feeCents, currency)} is REVVIN's fee.`;
  return `${formatMoney(split.adsCents, currency)} goes to ads. ${formatMoney(split.feeCents, currency)} is REVVIN's fee.`;
}
