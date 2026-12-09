import { Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import PlanPicker from "@/components/billing/PlanPicker";
import { useProCheckout } from "@/lib/useProCheckout";
import type { ToolkitCta } from "@/lib/toolkit/analytics";

/**
 * Real Pro checkout on a public page.
 *
 * Signed-in business owners go straight to Stripe Checkout on the plan they
 * picked. Everyone else needs an account first, so we remember the plan for
 * this browser session and send them to signup. Publishing a referral page
 * stays free either way, and that stays visible here.
 */
const ProCheckoutCard = ({
  heading,
  body,
  cta,
  className = "",
}: {
  heading: string;
  body: string;
  cta: ToolkitCta;
  className?: string;
}) => {
  const { plan, setPlan, saleLive, prices, busy, alreadyPro, isBusinessOwner, canCheckOutHere, checking, start, openPortal } = useProCheckout(cta);

  // Owners who already pay for Pro see their status and a way to manage
  // billing, never a second checkout.
  if (isBusinessOwner && alreadyPro) {
    return (
      <div className={`rounded-2xl border border-primary/30 bg-primary/5 p-6 ${className}`}>
        <h3 className="text-base font-bold text-foreground">You are already on Revvin Pro</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          Nothing to buy here. You can change your billing period or cancel anytime.
        </p>
        <Button
          size="lg"
          variant="outline"
          className="mt-4 h-12 w-full"
          onClick={openPortal}
          disabled={busy}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Manage billing"}
        </Button>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border border-primary/30 bg-primary/5 p-6 ${className}`}>
      <h3 className="text-base font-bold text-foreground">{heading}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>

      <PlanPicker plan={plan} onChange={setPlan} saleLive={saleLive} className="mt-4" />

      <Button size="lg" className="mt-4 h-12 w-full" onClick={start} disabled={busy || checking}>
        {busy || checking ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : canCheckOutHere ? (
          `Start Revvin Pro, ${plan === "annual" ? prices.annualPerYear : prices.monthlyPerMonth}`
        ) : (
          `Create my account and start Pro, ${plan === "annual" ? prices.annualPerYear : prices.monthlyPerMonth}`
        )}
      </Button>

      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Lock className="h-3 w-3" aria-hidden="true" />
        {canCheckOutHere
          ? "Secure checkout powered by Stripe. Cancel anytime."
          : "Secure checkout powered by Stripe. Publishing your referral page stays free, with no card."}
      </p>
    </div>
  );
};

export default ProCheckoutCard;
