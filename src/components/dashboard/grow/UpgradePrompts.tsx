import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/track";
import { FREE_CONTACT_LIMIT, PROFILE_LIMITS, PRO_FEATURES } from "@/config/planFeatures";
import { upgradePrompts, type UpgradeSignals } from "../../../../supabase/functions/_shared/upgrade-prompts";
import type { DashTab } from "@/lib/dashboardHome";

const KEY = "revvin.upgradePromptDismissed";
const dismissed = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };

/** Free only, and only for conditions that are true in the owner's own rows. No countdowns. */
export default function UpgradePrompts({ isPro, onGo }: { isPro: boolean; onGo: (t: DashTab) => void }) {
  const [sig, setSig] = useState<UpgradeSignals | null>(null);
  const [hidden, setHidden] = useState<string[]>(dismissed);
  const shown = useRef(new Set<string>());
  useEffect(() => {
    if (isPro) return;
    let live = true;
    supabase.rpc("fn_upgrade_signals").then(({ data }) => { if (live && data) setSig(data as unknown as UpgradeSignals); });
    return () => { live = false; };
  }, [isPro]);
  const prompts = upgradePrompts(isPro ? null : sig, { photos: PROFILE_LIMITS.free.photos, reviewsShown: PROFILE_LIMITS.free.reviewsShown, contacts: FREE_CONTACT_LIMIT })
    .filter((p) => !hidden.includes(p.label)).slice(0, 1);
  useEffect(() => {
    for (const p of prompts) if (!shown.current.has(p.label)) { shown.current.add(p.label); track("upgrade_prompt_shown", { prompt: p.label }); }
  });
  if (prompts.length === 0) return null;
  const p = prompts[0];
  const feature = PRO_FEATURES.find((f) => f.label === p.feature);
  const dismiss = () => { const next = [...hidden, p.label]; setHidden(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ } };
  return (
    <aside className="relative rounded-[14px] border border-primary/30 bg-primary/5 p-5 pr-12" data-testid="upgrade-prompt" data-prompt={p.label}>
      <button type="button" onClick={dismiss} className="absolute right-3 top-3 rounded-full p-2 text-muted-foreground hover:bg-muted" aria-label="Dismiss"><X className="h-4 w-4" /></button>
      <p className="font-semibold text-foreground">{p.text}</p>
      {feature && <p className="mt-1 text-sm text-muted-foreground">Pro: {feature.description}</p>}
      <Button className="mt-3 h-11" onClick={() => { track("upgrade_prompt_clicked", { prompt: p.label }); onGo("billing"); }}>See Revvin Pro</Button>
    </aside>
  );
}
