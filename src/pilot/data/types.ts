import type { MarketSlug, TradeSlug } from "@/v2/data/types";

export type OfferId = "A" | "B";
export type MetroChoice = MarketSlug | "other";

/** One project a contractor is describing. Only what they typed is ever shown. */
export interface ProjectDraft {
  id: string;
  businessName: string;
  trade: TradeSlug | "";
  metro: MetroChoice | "";
  /** Neighbourhood or part of town. Never a street address. */
  area: string;
  projectType: string;
  problem: string;
  work: string;
  kept: string;
  durationDays: string;
  /** Completion month, YYYY-MM. */
  completed: string;
  materials: string;
  /** Keys of resized photos held in the test store. */
  photoId: string | null;
  beforeId: string | null;
  /** ZIP or postal code of the job. Optional, checked against the region, never shown. */
  postal?: string;
  /** The untouched files, kept in this browser until the owner saves. */
  photoOrigId?: string | null;
  beforeOrigId?: string | null;
  /** Set while editing a saved project: its server id and the photos that are unchanged. */
  serverProjectId?: string;
  keptPhotoId?: string | null;
  keptBeforeId?: string | null;
  /** Present only on the labelled illustration. It can be viewed, never saved. */
  sample?: { photoSrc: string; photoAlt: string };
  updatedAt: string;
}

export interface SavedProject extends ProjectDraft { savedAt: string }

/** A simulated owner claim. No real sign-in exists in the pilot. */
export interface TestAccount { businessName: string; claimedAt: string; test: true }

export type DraftErrors = Partial<Record<"photo" | "businessName" | "trade" | "metro" | "area" | "projectType" | "problem" | "work" | "kept" | "durationDays" | "completed" | "materials" | "postal", string>>;
