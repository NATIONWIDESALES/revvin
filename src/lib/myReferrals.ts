import { supabase } from "@/integrations/supabase/client";

export interface MyReferral {
  lead_first_name: string;
  created_at: string;
  updated_at?: string | null;
  status: "new" | "contacted" | "quoted" | "closed" | "lost";
  reward_amount: number | null;
  reward_status: "owed" | "paid" | null;
}
export interface MyBusiness {
  business_name: string;
  slug: string;
  reward: string | null;
  token: string;
  referrals: MyReferral[];
}

/** Every business the signed-in, confirmed email refers for. Read-only. */
export async function loadMyReferrals(): Promise<{ data: MyBusiness[]; error: string | null }> {
  const { data, error } = await supabase.rpc("fn_my_referrals" as never);
  if (error) return { data: [], error: "We could not load your referrals. Try again in a moment." };
  return { data: ((data as unknown) as MyBusiness[]) ?? [], error: null };
}

/** Email sign-in link back to /me. */
export async function sendMeSignInLink(email: string) {
  await supabase.functions.invoke("referrer-signin", { body: { email: email.trim().toLowerCase() } });
  return { error: null };
}

export interface JoinedInvite { business_name: string; slug: string; joined_at: string; has_reward: boolean }
export async function loadJoinedInvites(): Promise<JoinedInvite[]> {
  const { data } = await supabase.rpc("fn_my_joined_invites" as never);
  return ((data as unknown) as JoinedInvite[]) ?? [];
}
export async function rewardAlerts(on?: boolean): Promise<{ total: number; active: number } | null> {
  const { data, error } = await supabase.rpc("fn_my_reward_alerts" as never, (on === undefined ? {} : { p_on: on }) as never);
  return error ? null : ((data as unknown) as { total: number; active: number });
}
