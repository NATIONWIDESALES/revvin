/**
 * Pilot unit economics. Pure sums over what the server recorded and what the team entered.
 * A null means a figure nobody observed or entered; it stays unknown and makes anything built on it unknown.
 * Each cost entry belongs to one cohort and one kind, so nothing is counted twice.
 */
import type { Cohort, CostEntry, PilotReport, ReportOrder } from "./server";

export interface Scenario { priceCents: number; mediaCents: number; paymentPct: number; serviceCents: number; cacCents: number }
/** The labelled example: US$599 less $350 media, a 4% payment allowance, $29 service cost and $75 fully loaded CAC. */
export const EXAMPLE_SCENARIO: Scenario = { priceCents: 59900, mediaCents: 35000, paymentPct: 4, serviceCents: 2900, cacCents: 7500 };
export const CONTRIBUTION_SCREEN_CENTS = 10000;
export const COLD_CAC_SCREEN_CENTS = 7500;

export function scenarioResult(s: Scenario) {
  const allowanceCents = Math.round((s.priceCents * s.paymentPct) / 100);
  const beforeCacCents = s.priceCents - s.mediaCents - allowanceCents - s.serviceCents;
  // CAC is taken off once, here. Traffic, free signups that did not buy, sales time and overhead all sit inside it.
  const contributionCents = beforeCacCents - s.cacCents;
  return { allowanceCents, beforeCacCents, contributionCents, meetsContribution: contributionCents >= CONTRIBUTION_SCREEN_CENTS, cacWithinScreen: s.cacCents <= COLD_CAC_SCREEN_CENTS };
}

export interface BuyerInputs { jobValueCents: number; marginPct: number; winPct: number; sharePct: number }
/** Example inputs only. A contractor's own figures replace them. */
export const EXAMPLE_BUYER: BuyerInputs = { jobValueCents: 1200000, marginPct: 30, winPct: 15, sharePct: 20 };
/** What a buyer can afford per valid inquiry: job value x gross margin x share of inquiries won x share of profit they will spend. */
export const allowablePerInquiryCents = (b: BuyerInputs) => Math.round(b.jobValueCents * (b.marginPct / 100) * (b.winPct / 100) * (b.sharePct / 100));
export const inquiriesNeeded = (priceCents: number, allowableCents: number) => (allowableCents > 0 ? Math.ceil(priceCents / allowableCents) : null);
/** Net price divided by valid requests. Null when there were none: that is "No valid requests", never a zero cost. */
export const costPerValidCents = (netCents: number, valid: number) => (valid > 0 ? Math.round(netCents / valid) : null);

const ACQUISITION = ["contractor_traffic", "failed_free_signups", "sales_labour", "free_servicing", "overhead"] as const;
const sumOrNull = (values: (number | null)[]) => (values.some((v) => v === null) ? null : values.reduce<number>((a, v) => a + (v as number), 0));
const entered = (costs: CostEntry[], cohorts: string[], kinds: readonly string[], field: "amount_cents" | "minutes") => {
  const rows = costs.filter((c) => cohorts.includes(c.cohort) && kinds.includes(c.kind));
  return rows.length === 0 ? null : rows.reduce((a, c) => a + (c[field] ?? 0), 0);
};

export interface MoneyStats {
  orders: number; netRevenueCents: number; openRefundsCents: number; mediaCents: number | null; processorCents: number | null; serviceCents: number | null;
  acquisitionCents: number | null; contributionCents: number | null; perOrderCents: number | null; handlingMinutesPerOrder: number | null; hasExample: boolean;
}
export interface CohortStats extends MoneyStats { businesses: number; buyers: number; failedFree: number; cacCents: number | null; noPurchases: boolean; visitors: number | null; perVisitorCents: number | null }

function money(orders: ReportOrder[], costs: CostEntry[], cohorts: string[], withAcquisition: boolean): MoneyStats {
  const netRevenueCents = orders.reduce((a, o) => a + o.paid_cents - o.refunds_settled_cents, 0);
  const mediaCents = sumOrNull(orders.map((o) => o.spend_cents));
  const processorCents = sumOrNull(orders.map((o) => o.processor_fee_cents));
  // With no order there is nothing to service. Otherwise a service cost nobody entered is unknown.
  const serviceCents = entered(costs, cohorts, ["service_cost"], "amount_cents") ?? (orders.length === 0 ? 0 : null);
  const acquisitionCents = withAcquisition ? entered(costs, cohorts, ACQUISITION, "amount_cents") : 0;
  const contributionCents = mediaCents === null || processorCents === null || serviceCents === null || acquisitionCents === null ? null : netRevenueCents - mediaCents - processorCents - serviceCents - acquisitionCents;
  const minutes = entered(costs, cohorts, ["handling_minutes"], "minutes");
  return {
    orders: orders.length, netRevenueCents, openRefundsCents: orders.reduce((a, o) => a + o.refunds_open_cents, 0), mediaCents, processorCents, serviceCents, acquisitionCents, contributionCents,
    perOrderCents: contributionCents !== null && orders.length > 0 ? Math.round(contributionCents / orders.length) : null,
    handlingMinutesPerOrder: minutes !== null && orders.length > 0 ? Math.round((minutes / orders.length) * 10) / 10 : null,
    hasExample: costs.some((c) => c.is_example && cohorts.includes(c.cohort)),
  };
}

const COHORTS: Cohort[] = ["cold", "assisted", "organic", "unknown"];
/** First orders only, for one cohort or for all of them together. Repeat orders are reported on their own. */
export function cohortStats(report: PilotReport, cohort: Cohort | "blended"): CohortStats {
  const cohorts = cohort === "blended" ? COHORTS : [cohort];
  const businesses = report.businesses.filter((b) => cohorts.includes(b.cohort));
  const buyers = businesses.filter((b) => b.orders.length > 0);
  const m = money(buyers.map((b) => b.orders[0]), report.costs, cohorts, true);
  const visitors = cohort === "cold" ? report.visitors.ad ?? 0 : null;
  return {
    ...m, businesses: businesses.length, buyers: buyers.length, failedFree: businesses.length - buyers.length,
    cacCents: m.acquisitionCents !== null && buyers.length > 0 ? Math.round(m.acquisitionCents / buyers.length) : null, noPurchases: buyers.length === 0,
    visitors, perVisitorCents: visitors && m.contributionCents !== null ? Math.round(m.contributionCents / visitors) : null,
  };
}

export interface RepeatStats extends MoneyStats { buyers: number; repeatBuyers: number; ratePct: number | null; measured45: number; reordered45: number; notDue45: number }
export function repeatStats(report: PilotReport): RepeatStats {
  const buyers = report.businesses.filter((b) => b.orders.length > 0);
  const repeatBuyers = buyers.filter((b) => b.orders.length > 1);
  const checks = report.reminders.filter((r) => r.kind === "reorder_45");
  return {
    ...money(buyers.flatMap((b) => b.orders.slice(1)), report.costs, ["repeat"], false), buyers: buyers.length, repeatBuyers: repeatBuyers.length,
    ratePct: buyers.length > 0 ? Math.round((repeatBuyers.length / buyers.length) * 1000) / 10 : null,
    measured45: checks.filter((r) => r.reordered !== null).length, reordered45: checks.filter((r) => r.reordered === true).length, notDue45: checks.filter((r) => r.reordered === null).length,
  };
}
