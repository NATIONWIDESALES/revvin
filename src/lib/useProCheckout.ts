import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSale } from "@/lib/useSale";
import { useBillingPlan } from "@/lib/useBillingPlan";
import { priceTextForSale, CHECKOUT_PRICE_VERSION } from "@/config/pricing";
import { reportFailure } from "@/lib/reportFailure";
import { useAuth } from "@/contexts/AuthContext";
import { loadSupabase } from "@/lib/supabaseLazy";
import { setPendingPlan } from "@/lib/pendingPlan";
import { friendlyError, friendlyInvokeError } from "@/lib/errors";
import { toast } from "@/hooks/use-toast";
import { track } from "@/lib/track";

/**
 * Shared Pro checkout logic: plan choice, the already-paying guard and the
 * create-business-checkout call. Used by ProCheckoutCard and GoProTodayCard.
 */
export function useProCheckout(cta: string) {
  const { user, userRole } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const saleLive = useSale(!!user);
  const [plan, setPlan] = useBillingPlan(saleLive);
  const prices = priceTextForSale(saleLive);
  // null = not checked yet / not applicable. Owners who already pay must never
  // be able to open a second subscription checkout.
  const [alreadyPro, setAlreadyPro] = useState<boolean | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const isBusinessOwner = !!user && userRole === "business";

  useEffect(() => {
    if (!isBusinessOwner || !user) {
      setAlreadyPro(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await (await loadSupabase())
        .from("businesses")
        .select("subscription_status, is_demo")
        .eq("user_id", user.id)
        .limit(1);
      const row = data?.[0] as { subscription_status?: string | null; is_demo?: boolean | null } | undefined;
      const status = (row?.subscription_status || "").toLowerCase();
      if (!cancelled) {
        setIsDemo(!!row?.is_demo);
        setAlreadyPro(!!status && !["none", "canceled"].includes(status));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isBusinessOwner, user?.id]);

  const canCheckOutHere = isBusinessOwner && alreadyPro === false;
  const checking = isBusinessOwner && alreadyPro === null;
  const priceLabel = plan === "annual" ? prices.annualPerYear : prices.monthlyPerMonth;

  const openPortal = async () => {
    setBusy(true);
    const { data, error } = await (await loadSupabase()).functions.invoke("customer-portal");
    setBusy(false);
    if (error || !data?.url) {
      toast({ title: "Could not open billing", description: friendlyError(error), variant: "destructive" });
      return;
    }
    window.location.href = data.url;
  };

  const start = async () => {
    track("cta_clicked", { cta });
    if (isBusinessOwner) {
      if (!canCheckOutHere) return;
    } else {
      setPendingPlan(plan);
      navigate(`/signup?plan=${plan}`);
      return;
    }
    setBusy(true);
    const { data, error } = await (await loadSupabase()).functions.invoke("create-business-checkout", {
      body: { includeLaunchPackage: false, plan, price_version: CHECKOUT_PRICE_VERSION },
    });
    setBusy(false);
    if (error || !data?.url) {
      const parsed = await friendlyInvokeError(error);
      if (parsed.alreadySubscribed) {
        setAlreadyPro(true);
        return;
      }
      toast({ title: "Could not start checkout", description: parsed.message, variant: "destructive" });
      reportFailure("checkout", { error: error ?? { code: "missing_checkout_url", message: "No checkout URL returned" } });
      return;
    }
    track("checkout_redirected");
    window.location.href = data.url;
  };

  return { plan, setPlan, saleLive, prices, priceLabel, busy, alreadyPro, isDemo, isBusinessOwner, canCheckOutHere, checking, start, openPortal };
}
