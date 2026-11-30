// Team links: pure rules and backend calls for the dashboard Team tab and the member page.
import { FREE_TEAM_MEMBERS } from "@/config/planFeatures";
import { personalLink } from "@/lib/referrerLink";
import { loadSupabase } from "@/lib/supabaseLazy";

export interface TeamMember {
  id: string; name: string; email: string | null; phone: string | null; role: string | null;
  token: string; member_token: string | null; added_at: string;
  sent_month: number; sent_all: number; closed_month: number; closed_all: number;
  rewards_month: number; rewards_all: number;
}
export interface TeamBoard { plan: string; team_reward_amount: number | null; members: TeamMember[] }
export interface MemberPage { first_name: string; role: string | null; token: string; business_name: string; slug: string; logo_url: string | null; sent: number; closed: number }

/** Pro and the Pro trial add any number; Free can add one member to try it. */
export const canAddTeamMember = (plan: string, count: number) => plan === "pro" || count < FREE_TEAM_MEMBERS;

/** "via Mike, tech" in the lead inbox. */
export const teamCredit = (m: { name: string; role?: string | null }) => {
  const first = m.name.trim().split(/\s+/)[0] ?? "";
  const role = m.role?.trim();
  return role ? `via ${first}, ${role}` : `via ${first}`;
};

export const memberRefLink = (origin: string, slug: string, token: string) => personalLink(origin, slug, token);
export const memberPageLink = (origin: string, memberToken: string) => `${origin}/team/${memberToken}`;
export const isMemberToken = (t: unknown): t is string => typeof t === "string" && /^[a-f0-9]{64}$/.test(t);

export type Period = "month" | "all";
export function leaderboard(members: TeamMember[], period: Period) {
  const k = period === "month" ? "_month" : "_all";
  return members
    .map((m) => ({ id: m.id, name: m.name, role: m.role,
      sent: Number(m[`sent${k}` as keyof TeamMember]) || 0,
      closed: Number(m[`closed${k}` as keyof TeamMember]) || 0,
      rewards: Number(m[`rewards${k}` as keyof TeamMember]) || 0 }))
    .sort((a, b) => b.closed - a.closed || b.sent - a.sent || a.name.localeCompare(b.name));
}

export const TEAM_ERRORS: Record<string, string> = {
  team_limit: "Free includes 1 team member. Upgrade to Pro to add your whole team.",
  invalid_member: "Check the name, email and phone, then try again.",
  invalid_amount: "Enter a team reward above $1, or clear it.",
};
export const teamError = (msg: string | undefined) => {
  const key = Object.keys(TEAM_ERRORS).find((k) => msg?.includes(k));
  return key ? TEAM_ERRORS[key] : "Something went wrong. Please try again.";
};

export async function loadMemberPage(token: string): Promise<MemberPage | null> {
  if (!isMemberToken(token)) return null;
  const supabase = await loadSupabase();
  const { data, error } = await supabase.rpc("fn_team_member_page", { p_member_token: token });
  if (error || !data) return null;
  return data as unknown as MemberPage;
}
