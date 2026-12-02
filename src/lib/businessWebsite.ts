import { z } from "zod";

const websiteSchema = z.string().max(300).url();
export function normalizeBusinessWebsite(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (!websiteSchema.safeParse(candidate).success) return null;
  try {
    const url = new URL(candidate);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port || !/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i.test(url.hostname)) return null;
    return url.toString();
  } catch { return null; }
}

export const WEBSITE_REQUEST_SOURCES = ["signup", "dashboard", "profile", "claim"] as const;
export type WebsiteRequestSource = typeof WEBSITE_REQUEST_SOURCES[number];
export const WEBSITE_REQUEST_STATUSES = ["new", "contacted", "preview_sent", "won", "lost"] as const;
export type WebsiteRequestStatus = typeof WEBSITE_REQUEST_STATUSES[number];