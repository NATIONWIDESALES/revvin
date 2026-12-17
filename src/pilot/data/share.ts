/** Share links, QR codes and estimate copy for an approved project. Links stay inside /pilot on the current preview host. */
import qrcode from "qrcode-generator";
import { paths } from "../config";
import type { RequestSource } from "./server";

export const SOURCES: Record<RequestSource, string> = { page: "Project page", business_page: "Business page", share: "Share link", qr: "QR code", estimate: "Sent with an estimate", own_ad: "Contractor's own ad", sponsored: "REVVIN promotion" };
export const isSource = (v: string | null): v is RequestSource => v !== null && Object.prototype.hasOwnProperty.call(SOURCES, v);

/** A full address on this preview host. The source is one of a fixed list, never typed text. */
export function projectLink(origin: string, slug: string, source?: RequestSource): string {
  return `${origin}${paths.workDetail(slug)}${source && source !== "page" ? `?src=${source}` : ""}`;
}

export function qrSvg(text: string): string {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true });
}

export function estimateCopy(business: string, projectType: string, link: string): string {
  return `Here is a recent job of ours that is close to yours: ${projectType}.\n${link}\n\n${business}`;
}

const US = /^\d{5}(-\d{4})?$/;
const CA = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/;
/** Mirrors the server check so the form can help early. The server decides. */
export function normalizePostal(input: string): string | null {
  const t = input.trim();
  if (US.test(t)) return t.slice(0, 5);
  const c = t.toUpperCase().replace(/[\s-]/g, "");
  return CA.test(c) ? `${c.slice(0, 3)} ${c.slice(3)}` : null;
}
export function postalInMetro(postal: string, metro: string): boolean {
  if (metro === "greater-phoenix") return /^85[0-3]\d\d$/.test(postal);
  if (metro === "dallas-fort-worth") return /^7(5[0-4]|6[0-2])\d\d$/.test(postal);
  if (metro === "metro-vancouver") return /^V[3-7][A-Z] /.test(postal);
  return true;
}
/** First three characters: a coarse area for grouping estimates. Not a route. */
export const postalArea = (postal: string) => postal.slice(0, 3);

export const TIMEFRAMES: [string, string][] = [["asap", "As soon as possible"], ["within_month", "Within a month"], ["one_to_three_months", "In one to three months"], ["planning", "Just planning"]];
export const STATUSES: [import("./server").RequestStatus, string][] = [["received", "Received"], ["contacted", "Contacted"], ["qualified", "Qualified"], ["estimate_scheduled", "Estimate scheduled"], ["estimate_issued", "Estimate issued"], ["won", "Won"], ["lost", "Lost"], ["duplicate", "Duplicate"], ["invalid", "Invalid"], ["unanswered", "Unanswered"]];
export const statusName = (s: string) => STATUSES.find(([k]) => k === s)?.[1] ?? s;

/** Order states in plain words. "Requested" states never read as done. */
export const ORDER_STATES: Record<import("./server").OrderState, string> = {
  draft: "Draft", awaiting_rights: "Waiting for permission", eligible: "Ready for checkout", payment_pending: "Payment not confirmed", paid: "Paid, waiting for launch", in_review: "In ad review",
  rejected: "Ad rejected", scheduled: "Approved, not started", delivering: "Running", pause_requested: "Pause or stop requested", paused: "Paused", completed: "Finished", stopped: "Stopped", reconciled: "Closed and reconciled",
};
export const REFUND_KINDS: Record<string, string> = { full_non_launch: "Full refund, not launched", full_rejection: "Full refund, ad rejected", partial_delivery: "Partial refund, stopped early", unused_media: "Unused ad budget" };
export const activeDaysText = (seconds: number, days: number) => `${(Math.min(seconds, days * 86400) / 86400).toFixed(1)} of ${days} active days`;
