/** Turns a contractor's entries into the page and the ad. Only submitted facts are used; empty ones are left out. */
import { formatDays, formatMonth } from "@/v2/lib/format";
import { metroName, tradeName, type PageModel } from "./catalog";
import { asksMaterials } from "./validation";
import type { ProjectDraft } from "./types";

const clean = (s: string) => s.trim().replace(/\s+/g, " ");

export function slugify(text: string): string {
  return text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
}

export function placeLine(d: Pick<ProjectDraft, "area" | "metro">): string {
  const area = clean(d.area);
  const metro = d.metro && d.metro !== "other" ? metroName(d.metro) : "";
  return [area, metro].filter(Boolean).join(", ");
}

/** The first sentence, cut at a word when it runs long. */
export function firstSentence(text: string, max = 140): string {
  const t = clean(text);
  const end = t.search(/[.!?](\s|$)/);
  const sentence = end >= 0 ? t.slice(0, end + 1) : t;
  if (sentence.length <= max) return sentence;
  const cut = sentence.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 40 ? cut.lastIndexOf(" ") : max).replace(/[,;:]$/, "")}...`;
}

export function pageFromDraft(d: ProjectDraft, photoUrl: string | null, beforeUrl: string | null): PageModel {
  const facts: [string, string][] = [];
  if (d.trade) facts.push(["Trade", tradeName(d.trade)]);
  if (d.completed) facts.push(["Completed", formatMonth(d.completed)]);
  if (clean(d.durationDays)) facts.push(["Time on site", formatDays(Number(d.durationDays))]);
  const materials = asksMaterials(d.trade) ? d.materials.split(/[\n,;]+/).map(clean).filter(Boolean) : [];
  const src = d.sample?.photoSrc ?? photoUrl;
  const title = clean(d.projectType);
  return {
    title, business: clean(d.businessName), place: placeLine(d),
    photo: src ? { src, alt: d.sample?.photoAlt ?? `${title}, finished` } : null,
    before: beforeUrl ? { src: beforeUrl, alt: `${title}, before the work` } : null,
    problem: clean(d.problem) || undefined, work: clean(d.work), kept: clean(d.kept) || undefined,
    facts, materials, badge: d.sample ? "Illustration" : undefined,
  };
}

export interface AdModel { business: string; headline: string; body: string; destination: string; /** The job's general area, when the contractor gave one. */ area?: string }

export function adFromDraft(d: ProjectDraft): AdModel {
  const title = clean(d.projectType);
  const area = clean(d.area);
  return {
    business: clean(d.businessName),
    headline: area ? `${title} in ${area}` : title,
    body: firstSentence(d.work),
    area: placeLine(d) || undefined,
    destination: `/work/${slugify(d.businessName) || "your-business"}/${slugify(`${title} ${area}`) || "project"}`,
  };
}

/** Optional details the contractor has not given yet. The preview asks; it never fills them in. */
export function missingDetails(d: ProjectDraft): string[] {
  const out: string[] = [];
  if (!clean(d.problem)) out.push("what was wrong");
  if (!clean(d.kept)) out.push("what you kept");
  if (!clean(d.durationDays)) out.push("how long it took");
  if (!d.completed) out.push("the completion month");
  return out;
}

type Shown = { trade: string; metro: string; area_label: string; project_type: string; problem: string; work: string; kept: string; duration_days: number | null; completed_month: string | null; materials: string };
/** A page built from a stored version or an approved public project. */
export function pageFromStored(v: Shown, business: string, photoUrl: string | null, beforeUrl: string | null, badge?: string): PageModel {
  const facts: [string, string][] = [];
  if (tradeName(v.trade)) facts.push(["Trade", tradeName(v.trade)]);
  if (v.completed_month) facts.push(["Completed", formatMonth(v.completed_month)]);
  if (v.duration_days) facts.push(["Time on site", formatDays(v.duration_days)]);
  const title = clean(v.project_type);
  return {
    title, business, place: [v.area_label === "Region only" ? "" : clean(v.area_label), metroName(v.metro)].filter(Boolean).join(", "),
    photo: photoUrl ? { src: photoUrl, alt: `${title}, finished` } : null,
    before: beforeUrl ? { src: beforeUrl, alt: `${title}, before the work` } : null,
    problem: clean(v.problem) || undefined, work: clean(v.work), kept: clean(v.kept) || undefined,
    facts, materials: asksMaterials(v.trade as never) ? v.materials.split(/[\n,;]+/).map(clean).filter(Boolean) : [], badge,
  };
}
