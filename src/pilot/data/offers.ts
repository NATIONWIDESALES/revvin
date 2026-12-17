import type { OfferId } from "./types";

/** Money is whole cents. The price is always the ad budget plus the fee. */
export interface Offer { id: OfferId; priceCents: number; adsCents: number; feeCents: number; activeDays: number }

export const OFFERS: Record<OfferId, Offer> = {
  A: { id: "A", priceCents: 39900, adsCents: 24500, feeCents: 15400, activeDays: 7 },
  B: { id: "B", priceCents: 59900, adsCents: 35000, feeCents: 24900, activeDays: 7 },
};
export const DEFAULT_OFFER: OfferId = "B";

export const isOfferId = (v: unknown): v is OfferId => v === "A" || v === "B";

export function formatUsd(cents: number): string {
  const dollars = cents / 100;
  const text = Number.isInteger(dollars) ? String(dollars) : dollars.toFixed(2);
  return `US$${text.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}
