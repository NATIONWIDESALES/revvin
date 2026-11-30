import { loadSupabase } from "@/lib/supabaseLazy";
import { isLikelyBot } from "@/lib/botCheck";

const seen = new Set<string>();
/** Counts one real visit to a business's profile, referral page or website. The server rechecks bots, skips the owner and dedupes per visitor; only a daily count is stored. */
export function recordBusinessView(slug: string | null | undefined, kind: "profile" | "referral" | "site") {
  if (!slug || typeof window === "undefined" || isLikelyBot()) return;
  const key = `${kind}:${slug}`;
  if (seen.has(key)) return;
  seen.add(key);
  void loadSupabase().then((db) => db.rpc("fn_record_business_view", { p_slug: slug, p_kind: kind })).catch(() => {});
}
