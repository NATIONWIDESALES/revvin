import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { weekActivity, type WeekStats } from "@/lib/profileStrength";

const LINES: { key: keyof WeekStats; label: string }[] = [
  { key: "profile_views", label: "Marketplace profile views" },
  { key: "referral_views", label: "Referral page views" },
  { key: "site_views", label: "Website views" },
  { key: "quote_requests", label: "Quote requests" },
  { key: "referrals", label: "Referrals" },
  { key: "new_reviews", label: "New reviews" },
];

/** Last 7 days from real rows. Views count from when view counting started. */
export default function WeekCard({ businessId, nextStep }: { businessId: string; nextStep?: string | null }) {
  const [s, setS] = useState<WeekStats | null>(null);
  useEffect(() => {
    let live = true;
    supabase.rpc("fn_business_week_stats", { p_business_id: businessId }).then(({ data }) => { if (live && data) setS(data as unknown as WeekStats); });
    return () => { live = false; };
  }, [businessId]);
  if (!s) return null;
  return (
    <section className="rounded-[14px] border border-line bg-card p-5" data-testid="week-card" aria-labelledby="week-h">
      <h2 id="week-h" className="text-lg font-bold text-forest">Your profile this week</h2>
      <p className="text-sm text-muted-foreground">The last 7 days. Bots and your own visits are not counted.</p>
      {weekActivity(s) === 0 ? <p className="mt-3 text-sm">No activity in the last 7 days.</p> : (
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {LINES.map((l) => <div key={l.key}><dt className="text-xs text-muted-foreground">{l.label}</dt><dd className="text-xl font-bold">{Number(s[l.key] ?? 0)}</dd></div>)}
        </dl>
      )}
      {nextStep && <p className="mt-3 text-sm"><span className="font-semibold">Next step:</span> {nextStep}</p>}
    </section>
  );
}
