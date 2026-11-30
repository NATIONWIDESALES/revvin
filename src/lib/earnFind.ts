import { loadSupabase } from "@/lib/supabaseLazy";
import type { FunnelEvent } from "@/lib/track";

/** Required on every earn screen. */
export const DIRECT_PAY_LINE = "The business pays you directly when the job closes. Revvin tracks it and takes no cut.";
export { EARN_COPY } from "@/content/earnPage";

export interface EarnFindRow {
  slug: string; name: string; category: string; city: string | null; region: string | null;
  lat: number; lng: number; reward_text: string | null; reward_trigger: string | null;
  is_verified: boolean; paid_rewards: number; distance_km: number;
}
const rpc = async (fn: string, args?: Record<string, unknown>) => (await loadSupabase()).rpc(fn as never, args as never);

export async function earnFind(lat: number, lng: number, trade: string | null): Promise<EarnFindRow[]> {
  const { data, error } = await rpc("fn_earn_find", { p_lat: lat, p_lng: lng, p_category: trade || null, p_limit: 30 });
  if (error) throw new Error("search_failed");
  return (data ?? []) as EarnFindRow[];
}

export interface Trust { verified: boolean; paid_rewards: number; reward_trigger?: string | null }
export async function businessTrust(slug: string): Promise<Trust | null> {
  const { data } = await rpc("fn_business_trust", { p_slug: slug });
  return (data as Trust | null) ?? null;
}

/** Only signals backed by rows. Never a zero, never an estimate. */
export function trustBadges(t: Pick<Trust, "verified" | "paid_rewards"> | null | undefined): string[] {
  if (!t) return [];
  const out: string[] = [];
  if (t.verified) out.push("Verified owner");
  const n = Math.floor(Number(t.paid_rewards) || 0);
  if (n > 0) out.push(`Has paid rewards (${n})`);
  return out;
}

/** "Paid when ..." line from the business's own trigger text, or nothing. */
export const paidWhen = (trigger: string | null | undefined) => {
  const t = String(trigger ?? "").trim();
  return t ? `Paid ${/^(when|after|once|on)\b/i.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : `on: ${t}`}` : null;
};

export type ReferralStage = "received" | "contacted" | "quoted" | "closed" | "lost" | "reward_owed" | "reward_paid";
export function referralStage(r: { status: string; reward_status: "owed" | "paid" | null }): ReferralStage {
  if (r.reward_status === "paid") return "reward_paid";
  if (r.reward_status === "owed") return "reward_owed";
  if (r.status === "contacted" || r.status === "quoted" || r.status === "closed" || r.status === "lost") return r.status;
  return "received";
}
export const STAGE_LABEL: Record<ReferralStage, string> = {
  received: "Received", contacted: "Contacted", quoted: "Quoted", closed: "Closed",
  lost: "Did not go ahead", reward_owed: "Reward owed", reward_paid: "Reward paid",
};

/** Invites: Revvin never contacts the business; the visitor sends this from their own phone. */
export const INVITE_KEY = "revvin.inviteCode";
export const validInviteCode = (c: unknown): c is string => typeof c === "string" && /^[a-f0-9]{12}$/.test(c);
export function inviteClaimLink(origin: string, name: string, city: string | null, code: string): string {
  const q = new URLSearchParams({ q: name });
  if (city) q.set("city", city);
  q.set("invite", code);
  return `${origin}/claim?${q}`;
}
export const inviteMessage = (name: string, link: string) =>
  `Hi ${name}, I would happily send you customers. You can claim your free Revvin profile here and set a referral reward: ${link}`;

export async function createInvite(input: { listingSlug?: string | null; name?: string; city?: string; email?: string }) {
  const { data, error } = await rpc("fn_create_business_invite", {
    p_listing_slug: input.listingSlug || null, p_name: input.name?.trim() || null, p_city: input.city?.trim() || null, p_email: input.email?.trim() || null,
  });
  if (error) return { error: /rate_limited/.test(error.message) ? "That is a lot of invites in a short time. Try again later." : /invalid_email/.test(error.message) ? "Check your email, or leave it blank." : "Enter the business name.", data: null };
  return { error: null, data: data as { code: string; name: string; city: string | null } };
}

/** Called once on the dashboard after a business signs up through an invite link. */
export async function markInviteJoined(): Promise<void> {
  let code: string | null = null;
  try { code = sessionStorage.getItem(INVITE_KEY); } catch { return; }
  if (!validInviteCode(code)) return;
  try { sessionStorage.removeItem(INVITE_KEY); } catch { /* ignore */ }
  await rpc("fn_invite_mark_joined", { p_code: code }).catch(() => {});
}

export const EARN_EVENTS: FunnelEvent[] = ["earn_search", "earn_card_clicked", "earn_refer_started", "earn_link_created", "earn_invite_started", "earn_invite_shared", "me_viewed"];
