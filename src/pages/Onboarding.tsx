import { TRIAL_LINE } from "@/config/planFeatures";
import { useEffect, useRef, useState } from "react";
import { reportFailure } from "@/lib/reportFailure";
import AuthSplit from "@/components/AuthSplit";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type BusinessUpdate = Database["public"]["Tables"]["businesses"]["Update"];
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SEOHead from "@/components/SEOHead";
import ServiceAreaAutocomplete, { type PlaceSelection } from "@/components/ServiceAreaAutocomplete";
import { Loader2, ArrowRight, Check } from "lucide-react";
import { track } from "@/lib/track";
import { BUSINESS_CATEGORIES, isRestrictedCategory, normalizeRewardAmount } from "@/lib/offerUtils";
import { rewardChips, rewardProblem, suggestedRewardFor } from "@/lib/rewardSuggest";
import { resolveAvailableSlug, suggestSlug, slugRejectionMessage, type SlugRejection } from "@/lib/slugRules";
import { friendlyError } from "@/lib/errors";
import { publishPage, PUBLISH_FAILED_MESSAGE } from "@/lib/publishPage";
import { publishFailure } from "@/lib/publishFailure";
import { copyText } from "@/lib/clipboard";
import { CHECKOUT_FALLBACK_TOAST, parsePlan, peekCheckoutIntent, startHeldCheckout } from "@/lib/proCheckoutIntent";
import { readPreview, previewCategory } from "@/lib/instantPreview";
import { claimProspectPage } from "@/lib/prospects";
import { claimListing, claimedListingSlug } from "@/lib/directory";
import { withSaleOffer } from "@/lib/salePresentation";
import WebsitePreviewRequest from "@/components/dashboard/WebsitePreviewRequest";
import GoProTodayCard from "@/components/billing/GoProTodayCard";
import { POST_PUBLISH_COPY } from "@/config/upgradePitch";
import { sendUsMailto } from "@/lib/customerIntake";

const Onboarding = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { toast } = useToast();

  useEffect(() => {
    track("onboarding_started");
  }, []);

  // Buyer who confirmed their email with Pro intent: pay first, build after.
  const heldPlanRef = useRef(
    params.get("checkout") === "success" ? null : parsePlan(params.get("plan")) ?? peekCheckoutIntent(),
  );
  const [redirectingToCheckout, setRedirectingToCheckout] = useState(!!heldPlanRef.current);
  useEffect(() => {
    const plan = heldPlanRef.current;
    if (!user || !plan) return;
    heldPlanRef.current = null;
    (async () => {
      const redirected = await startHeldCheckout(user.id, plan);
      if (redirected) return;
      toast(CHECKOUT_FALLBACK_TOAST);
      setRedirectingToCheckout(false);
    })();
  }, [user?.id, toast]);

  const [alreadyPublished, setAlreadyPublished] = useState(false);
  const [bizId, setBizId] = useState<string | null>(null);
  const [launchPackageStatus, setLaunchPackageStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  // One screen: the four things a referral page needs to go live.
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [serviceArea, setServiceArea] = useState("");
  const loadedAreaRef = useRef("");
  const [mobile, setMobile] = useState("");
  const [placeGeo, setPlaceGeo] = useState<PlaceSelection | null>(null);
  const [offerAmount, setOfferAmount] = useState("");
  const [existingSlug, setExistingSlug] = useState<string | null>(null);
  const [businessEmail, setBusinessEmail] = useState<string | null>(null);
  const [liveUrl, setLiveUrl] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [showReasons, setShowReasons] = useState(false);
  const [copied, setCopied] = useState(false);
  const [claimedWithoutWebsite, setClaimedWithoutWebsite] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLButtonElement>(null);
  const offerAmountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("businesses")
        .select("id,name,category,service_area,city,state,offer_amount,slug,business_email,launch_package_status,phone,is_published")
        .eq("user_id", user.id)
        .limit(1);
      const b = data?.[0];
      if (b) {
        const preview = readPreview(window.location.search);
        setBizId(b.id);
        setAlreadyPublished(b.is_published);
        // Claimed through a prebuilt prospect page: mark it claimed server-side.
        // The RPC verifies ownership, the acquisition snapshot and validity.
        if (preview?.prospect_code) {
          void claimProspectPage(preview.prospect_code, b.id);
        }
        // Claimed from an unclaimed marketplace profile (/b/:slug): link the listing.
        const listingSlug = claimedListingSlug(preview?.landing_path);
        if (listingSlug) void claimListing(listingSlug, b.id).then(async (ok) => {
          if (!ok) return;
          const { data: claimed } = await supabase.from("businesses").select("website").eq("id", b.id).limit(1);
          setClaimedWithoutWebsite(Boolean(claimed?.[0] && !claimed[0].website));
          if (b.service_area || b.city) return;
          // The claim copies the listing's city; show it so saving does not clear it.
          const { data: fresh } = await supabase.from("businesses").select("city,state").eq("id", b.id).limit(1);
          const f = fresh?.[0];
          if (!f?.city) return;
          const area = [f.city, f.state].filter(Boolean).join(", ");
          setServiceArea((cur) => {
            if (cur.trim() && cur.trim() !== area) return cur;
            loadedAreaRef.current = area;
            return area;
          });
        });
        setLaunchPackageStatus(b.launch_package_status || null);
        setName(b.name || preview?.name || "");
        setCategory(b.category || (preview ? previewCategory(preview.trade) : ""));
        const storedArea = b.service_area || (b.city ? [b.city, b.state].filter(Boolean).join(", ") : "");
        setServiceArea(storedArea || (preview?.city ? [preview.city, preview.region?.replace(/^(US|CA)-/i, "")].filter(Boolean).join(", ") : ""));
        // An area built from the stored city keeps the stored map location unless the owner edits it.
        loadedAreaRef.current = storedArea;
        {
          const cat = b.category || (preview ? previewCategory(preview.trade) : "");
          setOfferAmount(b.offer_amount || (cat && !isRestrictedCategory(cat) ? `$${suggestedRewardFor(cat)}` : preview ? `$${preview.reward}` : ""));
        }
        setMobile(b.phone || "");
        setExistingSlug(b.slug || null);
        setBusinessEmail(b.business_email || null);
      }
      setLoading(false);
    })();
  }, [user?.id]);

  const missingName = !name.trim();
  const missingCategory = !category;
  const restricted = isRestrictedCategory(category);
  const rewardError = restricted ? (offerAmount.trim() ? null : "Enter the reward you pay, for example $100.") : rewardProblem(offerAmount);
  const missingReward = Boolean(rewardError);
  const suggested = suggestedRewardFor(category);
  const pickCategory = (next: string) => {
    // Swap the prefilled suggestion along with the trade; never overwrite a reward the owner typed.
    const prev = `$${suggestedRewardFor(category)}`;
    setCategory(next);
    if (!isRestrictedCategory(next) && (!offerAmount.trim() || offerAmount.trim() === prev)) setOfferAmount(`$${suggestedRewardFor(next)}`);
  };

  /** Saves, picks a free link, publishes. One tap. */
  const publishNow = async () => {
    if (savingRef.current || authLoading) return;
    setPublishError(null);
    if (missingName || missingCategory || missingReward) {
      setShowReasons(true);
      const target = missingName ? nameRef.current : missingCategory ? categoryRef.current : offerAmountRef.current;
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      target?.focus({ preventScroll: true });
      return;
    }
    if (!bizId) {
      reportFailure("business_create", { error: { code: "no_business", message: "No business found after signup" } });
      track("publish_failed", { surface: "onboarding", reason: "no_business" });
      setPublishError("We lost track of your business. Refresh the page and try again.");
      return;
    }
    setSaving(true);
    savingRef.current = true;
    try {
      // Draft links follow the final business name. Published links must remain stable.
      let slug = alreadyPublished ? existingSlug : null;
      if (!slug) {
        slug = await resolveAvailableSlug(suggestSlug(name), async (candidate) => {
          const { data, error } = await supabase.rpc("fn_slug_status", { p_slug: candidate });
          return error ? "error" : (data as string);
        });
        if (!slug) { setPublishError("We could not find a free link for that name. Try a slightly different business name."); return; }
      }
      const trimmedArea = serviceArea.trim();
      const matchedPlace =
        placeGeo && placeGeo.label.trim().toLowerCase() === trimmedArea.toLowerCase() ? placeGeo : null;
      const patch: BusinessUpdate = {
        name: name.trim(),
        category,
        service_area: trimmedArea,
        city: trimmedArea.split(",")[0].trim() || null,
        offer_amount: normalizeRewardAmount(offerAmount),
        slug,
        phone: mobile.trim() || null,
      };
      if (!businessEmail && user?.email) patch.business_email = user.email;
      if (matchedPlace) {
        Object.assign(patch, {
          latitude: matchedPlace.latitude, longitude: matchedPlace.longitude,
          city: matchedPlace.city || patch.city, state: matchedPlace.state, country: matchedPlace.country,
          geocoded_at: new Date().toISOString(), geocode_status: "ok",
        });
      } else if (trimmedArea !== loadedAreaRef.current.trim()) {
        const region = trimmedArea.split(",")[1]?.trim();
        Object.assign(patch, {
          state: region && /^[A-Za-z]{2}$/.test(region) ? region.toUpperCase() : null,
          latitude: null, longitude: null, geocoded_at: null, geocode_status: null,
        });
      }
      const { data: saved, error } = await supabase.from("businesses").update(patch).eq("id", bizId)
        .select("id,slug,name,offer_amount").limit(1);
      if (error) {
        reportFailure("setup_save", { error, business_id: bizId });
        track("publish_failed", { surface: "onboarding", reason: publishFailure(error).reason });
        const match = /invalid_slug:(\w+)/.exec(error.message);
        setPublishError(match ? slugRejectionMessage(match[1] as SlugRejection) : friendlyError(error));
        return;
      }
      const row = saved?.[0];
      if (!row || !row.slug?.trim() || !row.name?.trim() || !row.offer_amount?.trim()) {
        reportFailure("setup_save", { error: { code: "incomplete_save", message: "Owner save returned no complete business" }, business_id: bizId });
        const reason = !row ? "no_business" : !row.slug?.trim() ? "missing_slug" : !row.name?.trim() ? "missing_name" : "missing_reward";
        track("publish_failed", { surface: "onboarding", reason });
        setPublishError(PUBLISH_FAILED_MESSAGE);
        return;
      }
      slug = row.slug;
      setExistingSlug(slug);
      loadedAreaRef.current = trimmedArea;
      // Never blocks: coordinates stay empty if this fails.
      if (!matchedPlace && trimmedArea) {
        supabase.functions.invoke("geocode-business", { body: { business_id: bizId } })
          .catch((err) => console.error("[onboarding] geocode fallback failed", err));
      }
      const result = await publishPage("onboarding");
      if (!result.ok) { setPublishError(result.message ?? "Could not publish your page."); return; }
      setAlreadyPublished(true);
      track("onboarding_step_completed", { step: "publish" });
      track("onboarding_completed");
      setLiveUrl(`${window.location.origin}/r/${slug}`);
    } catch (error) {
      reportFailure("setup_save", { error, business_id: bizId });
      const failure = publishFailure(error);
      track("publish_failed", { surface: "onboarding", reason: failure.reason });
      setPublishError(failure.safeMessage ?? PUBLISH_FAILED_MESSAGE);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const copyLive = async () => {
    if (!liveUrl) return;
    const ok = await copyText(liveUrl);
    if (!ok) {
      toast({ title: "Could not copy the link", description: "Select the link and copy it manually.", variant: "destructive" });
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (loading || authLoading || !user || redirectingToCheckout) {
    return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <>
      <SEOHead title="Set up your referral page · Revvin" description="Onboarding wizard" path="/welcome" noindex />
      <AuthSplit showWordmark={false}>
        <div className="w-full">
          {params.get("checkout") === "success" && !liveUrl && (
            launchPackageStatus && launchPackageStatus !== "none" ? (
              <div className="mb-6 rounded-lg border border-amber-500/40 bg-amber-50 dark:bg-amber-950/20 p-4 text-sm text-foreground">
                <div className="flex items-start gap-3">
                  <Check className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-foreground">Payment received, Pro + done-for-you launch ✨</p>
                    <p className="mt-1 text-muted-foreground">
                      Our team will reach out within 1 business day to schedule your 1:1 onboarding call.
                      In the meantime, get a head start by filling in the basics below.
                    </p>
                    <ul className="mt-3 space-y-1 text-xs text-muted-foreground list-disc pl-4">
                      <li>We'll build your offer with you on the call</li>
                      <li>We'll set up your referral page, QR code, and flyer</li>
                      <li>You'll get launch email + SMS templates and 30 days of priority support</li>
                    </ul>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mb-6 rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm text-foreground flex items-start gap-3">
                <Check className="h-4 w-4 text-primary mt-0.5" />
                <div>
                  <p className="font-semibold text-foreground">Payment received, subscription active</p>
                  <p className="mt-1 text-muted-foreground">
                    Let's set up your referral page, takes about 3 minutes. Want hands-on help?{" "}
                    <Link to="/pricing" className="underline text-foreground">Add the done-for-you launch</Link>.
                  </p>
                </div>
              </div>
            )
          )}

          <div>
            {!liveUrl && (
              <form onSubmit={(e) => { e.preventDefault(); void publishNow(); }} noValidate>
                <h1 className="text-4xl sm:text-5xl">{alreadyPublished ? "Edit your page" : "Your referral page, live in a minute"}</h1>
                <p className="mt-1 text-sm text-muted-foreground">Four answers and you are live. Publishing is free.</p>
                <p className="mt-2 text-sm text-muted-foreground">{TRIAL_LINE}</p>
                <div className="mt-6 space-y-4">
                  <div>
                    <Label htmlFor="biz-name">Business name</Label>
                    <Input id="biz-name" ref={nameRef} value={name} onChange={(e) => setName(e.target.value)}
                      aria-invalid={showReasons && missingName} autoComplete="organization" className="mt-1.5" />
                    {showReasons && missingName && <p role="alert" className="mt-1.5 text-sm font-medium text-destructive">Add your business name.</p>}
                  </div>
                  <div>
                    <Label htmlFor="biz-trade">Trade</Label>
                    <Select value={category} onValueChange={pickCategory}>
                      <SelectTrigger id="biz-trade" ref={categoryRef} className="mt-1.5" aria-invalid={showReasons && missingCategory}><SelectValue placeholder="Pick one" /></SelectTrigger>
                      <SelectContent>{BUSINESS_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                    {showReasons && missingCategory && <p role="alert" className="mt-1.5 text-sm font-medium text-destructive">Pick your trade.</p>}
                    {isRestrictedCategory(category) && (
                      <div className="mt-1.5 space-y-1.5 text-xs text-muted-foreground">
                        <p>Your referral page works fully. Real estate, mortgage and insurance pages are not listed in the public marketplace.</p>
                        <p>Rules on paying for referrals differ in your industry. In many US states, real estate, mortgage and insurance professionals cannot pay unlicensed people for referrals. Check your own rules before you publish a reward.</p>
                      </div>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="service-area">City</Label>
                    <ServiceAreaAutocomplete id="service-area" value={serviceArea} onChange={setServiceArea} onPlaceSelected={setPlaceGeo} placeholder="Dallas, TX" />
                  </div>
                  <div>
                    <Label htmlFor="payout-amount">Reward</Label>
                    <Input id="payout-amount" ref={offerAmountRef} value={offerAmount} onChange={(e) => setOfferAmount(e.target.value)}
                      aria-invalid={showReasons && missingReward} className="mt-1.5" placeholder="$100" />
                    {!restricted && category && (
                      <div className="mt-2 flex flex-wrap gap-2" data-testid="reward-chips">
                        {rewardChips(suggested).map((n) => (
                          <button key={n} type="button" onClick={() => setOfferAmount(`$${n}`)}
                            className={`min-h-9 rounded-full border px-3 text-sm font-semibold ${offerAmount.trim() === `$${n}` ? "border-forest bg-forest text-primary-foreground" : "border-line bg-card text-forest"}`}>
                            ${n}
                          </button>
                        ))}
                      </div>
                    )}
                    <p className="mt-1.5 text-xs text-muted-foreground">{!restricted && category ? `Suggested for ${category}: $${suggested}. Change it to anything you like. ` : ""}A fixed dollar amount or reward you pay when a referred job closes.</p>
                    {showReasons && rewardError && <p role="alert" className="mt-1.5 text-sm font-medium text-destructive">{rewardError}</p>}
                  </div>
                  <div>
                    <Label htmlFor="owner-mobile">Mobile number (optional)</Label>
                    <Input id="owner-mobile" type="tel" autoComplete="tel" value={mobile} onChange={e => setMobile(e.target.value)} placeholder="Optional" className="mt-1.5" />
                  </div>
                </div>
                {publishError && <p role="alert" className="mt-4 text-sm font-medium text-destructive">{publishError}</p>}
                <Button type="submit" disabled={saving} size="lg" className="mt-8 h-12 w-full">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : alreadyPublished ? "Save changes" : "Publish my page"}
                </Button>
              </form>
            )}

            {liveUrl && (
              <>
                <h1 className="text-3xl sm:text-4xl">{POST_PUBLISH_COPY.title}</h1>
                {offerAmount.trim() && (
                  <p className="mt-3"><span data-testid="live-reward-chip" className="inline-block -rotate-2 rounded-[10px] bg-sign px-3 py-1 font-display text-2xl font-extrabold text-forest">Get {normalizeRewardAmount(offerAmount)}.</span></p>
                )}
                {claimedWithoutWebsite && bizId && <WebsitePreviewRequest businessId={bizId} source="claim" compact />}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate rounded-lg border border-border bg-muted/30 px-3 py-2 font-mono text-xs text-foreground">{liveUrl}</span>
                  <Button size="sm" variant="outline" onClick={copyLive}>
                    {copied ? <><Check className="mr-1 h-4 w-4" /> Copied</> : "Copy link"}
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <a href={liveUrl} target="_blank" rel="noopener noreferrer">Open page</a>
                  </Button>
                </div>

                <section data-testid="post-publish-step-1" className="mt-6 rounded-[14px] bg-forest p-6 text-white">
                  <h2 className="font-display text-2xl font-bold leading-tight sm:text-[28px]">{POST_PUBLISH_COPY.stepOneTitle}</h2>
                  <p className="mt-2 text-white/85">{POST_PUBLISH_COPY.stepOneBody}</p>
                  <Button variant="sign" size="lg" className="mt-5 h-12 w-full" onClick={() => {
                    track("upgrade_prompt_clicked", { prompt: "post_publish_upload" });
                    navigate(withSaleOffer("/dashboard?welcome=1&tab=customers&intake=upload", params.toString()));
                  }}>
                    {POST_PUBLISH_COPY.uploadButton}
                  </Button>
                  <a href={sendUsMailto(name || "my business")} className="mt-3 inline-block text-sm text-white/85 underline underline-offset-4 hover:text-white"
                    onClick={() => { track("upgrade_prompt_clicked", { prompt: "post_publish_send_us" }); track("intake_send_us_clicked"); }}>
                    {POST_PUBLISH_COPY.sendUsLink}
                  </a>
                </section>

                <p className="mt-6 text-sm font-semibold text-muted-foreground">{POST_PUBLISH_COPY.stepTwoLabel}</p>
                <GoProTodayCard cta="post_publish_pro" businessId={bizId ?? undefined} compact className="mt-2" />

                <div className="mt-6 text-center">
                  <button type="button" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
                    onClick={() => {
                      track("upgrade_prompt_clicked", { prompt: "post_publish_skip" });
                      navigate(withSaleOffer(params.get("offer") === "bf2026" ? "/dashboard?welcome=1&tab=billing" : "/dashboard?welcome=1", params.toString()));
                    }}>
                    {POST_PUBLISH_COPY.skipLink}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </AuthSplit>
    </>
  );
};

export default Onboarding;