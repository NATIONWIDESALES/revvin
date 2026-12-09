import { Check, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import PlanPicker from "@/components/billing/PlanPicker";
import WebsitePreviewRequest from "@/components/dashboard/WebsitePreviewRequest";
import { useProCheckout } from "@/lib/useProCheckout";
import { track } from "@/lib/track";
import { GO_PRO_COPY, PITCH_FLAGS, pitchPerks, type PitchFlags } from "@/config/upgradePitch";

type GoProCta = "post_publish_pro" | "dash_go_pro" | "profile_go_pro";

/**
 * "Skip the trial, start Pro today" for signed-in owners who do not pay yet.
 * Checkout runs through useProCheckout, the same path as ProCheckoutCard.
 * Renders nothing for owners who already pay, for demo accounts and for
 * visitors who are not business owners.
 */
const GoProTodayCard = ({
  cta,
  compact = false,
  businessId,
  flags = PITCH_FLAGS,
  className = "",
}: {
  cta: GoProCta;
  compact?: boolean;
  businessId?: string;
  flags?: PitchFlags;
  className?: string;
}) => {
  const { plan, setPlan, saleLive, priceLabel, busy, alreadyPro, isDemo, isBusinessOwner, checking, start } = useProCheckout(cta);
  if (!isBusinessOwner || alreadyPro !== false || isDemo) return null;
  const perks = pitchPerks(flags);

  return (
    <section data-testid="go-pro-today" data-compact={compact ? "1" : "0"}
      className={`rounded-[14px] border-2 border-forest bg-card ${compact ? "p-5" : "p-6 sm:p-8"} ${className}`}>
      <p className="text-sm font-semibold text-primary">{GO_PRO_COPY.eyebrow}</p>
      <h2 className={`mt-1 font-display font-bold leading-tight text-forest dark:text-foreground ${compact ? "text-2xl" : "text-[28px] sm:text-[34px]"}`}>
        {GO_PRO_COPY.headline}
      </h2>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">{GO_PRO_COPY.trust}</p>
      <ul className={`mt-4 grid gap-2 ${compact ? "" : "sm:grid-cols-2"}`}>
        {perks.map((p) => (
          <li key={p} className="flex items-start gap-2 text-sm text-foreground">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> <span>{p}</span>
          </li>
        ))}
      </ul>
      {flags.customWebsite && businessId && <WebsitePreviewRequest businessId={businessId} source="dashboard" compact />}
      <PlanPicker plan={plan} onChange={setPlan} saleLive={saleLive} className="mt-5" />
      <Button size="lg" className="mt-4 h-12 w-full" onClick={() => { track("upgrade_prompt_clicked", { prompt: cta }); void start(); }} disabled={busy || checking}>
        {busy || checking ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : GO_PRO_COPY.button(priceLabel)}
      </Button>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Lock className="h-3 w-3" aria-hidden="true" /> {GO_PRO_COPY.secure}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">{GO_PRO_COPY.stayFree}</p>
    </section>
  );
};

export default GoProTodayCard;
