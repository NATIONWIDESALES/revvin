import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ChevronDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { isRestrictedCategory } from "@/lib/offerUtils";
import { profileStrength, type StrengthInput, type StrengthLine } from "@/lib/profileStrength";
import type { DashTab } from "@/lib/dashboardHome";

/** Loads everything the strength meter needs from real rows. Shared by Home, the profile tab and the weekly card. */
export function useStrength(businessId: string, isPro: boolean, reloadKey = 0) {
  const [input, setInput] = useState<StrengthInput | null>(null);
  useEffect(() => {
    let live = true;
    void (async () => {
      const [{ data: b }, { data: sig }] = await Promise.all([
        supabase.from("businesses").select("logo_url,services,hours,service_area,offer_amount,ownership_status,category,site_opened_at").eq("id", businessId).limit(1),
        supabase.rpc("fn_upgrade_signals"),
      ]);
      const row = b?.[0];
      const s = (sig ?? {}) as Record<string, number>;
      if (live && row) setInput({ ...row, restricted: isRestrictedCategory(row.category ?? ""), photos: Number(s.photos ?? 0), contacts: Number(s.contacts ?? 0), reviews: Number(s.published_reviews ?? 0), isPro });
    })();
    return () => { live = false; };
  }, [businessId, isPro, reloadKey]);
  return input ? profileStrength(input) : null;
}

export default function ProfileStrength({ businessId, isPro, onGo, reloadKey }: { businessId: string; isPro: boolean; onGo: (t: DashTab) => void; reloadKey?: number }) {
  const navigate = useNavigate();
  const s = useStrength(businessId, isPro, reloadKey);
  const [showDone, setShowDone] = useState(false);
  if (!s) return null;
  const go = (l: StrengthLine) => {
    if (l.key === "reward") { navigate("/welcome"); return; }
    const el = l.anchor ? document.getElementById(l.anchor) : null;
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    onGo(l.tab as DashTab);
    if (l.anchor) window.setTimeout(() => document.getElementById(l.anchor!)?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
  };
  const open = s.lines.filter((l) => !l.done);
  const done = s.lines.filter((l) => l.done);
  return (
    <section className="rounded-[14px] border border-line bg-card p-5" data-testid="profile-strength" aria-labelledby="strength-h">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="strength-h" className="text-lg font-bold text-forest">Profile strength</h2>
        <span className="text-sm font-semibold">{s.done} of {s.total}</span>
      </div>
      <Progress value={s.percent} className="mt-3 h-2" aria-label="Profile strength" />
      {open.length === 0 ? <p className="mt-3 text-sm">Everything on the list is done.</p> : (
        <ul className="mt-4 grid gap-2">
          {open.map((l) => (
            <li key={l.key}>
              <button type="button" onClick={() => go(l)} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-left hover:bg-muted" data-testid={`strength-${l.key}`}>
                <span className="min-w-0">
                  <span className="block font-semibold text-foreground">{l.label}</span>
                  <span className="block text-sm text-muted-foreground">{l.payoff}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-primary">Do it</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {done.length > 0 && (
        <div className="mt-3">
          <Button variant="ghost" size="sm" className="px-0" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone}>
            <ChevronDown className={`mr-1 h-4 w-4 transition-transform ${showDone ? "rotate-180" : ""}`} aria-hidden />{done.length} done
          </Button>
          {showDone && <ul className="mt-1 grid gap-1 text-sm text-muted-foreground">{done.map((l) => <li key={l.key} className="flex gap-2"><Check className="h-4 w-4 text-green" aria-hidden />{l.label}</li>)}</ul>}
        </div>
      )}
    </section>
  );
}
