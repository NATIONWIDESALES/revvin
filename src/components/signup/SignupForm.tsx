import { TRIAL_LINE } from "@/config/planFeatures";
import { useState, useEffect, useRef } from "react";
import { reportFailure } from "@/lib/reportFailure";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2, MailCheck } from "lucide-react";
import { track } from "@/lib/track";
import { captureOpenAiSignupEligibility, trackOpenAiAdEvent } from "@/lib/openAiAds";
import { captureGoogleSignupEligibility, trackGoogleSignup } from "@/lib/googleAds";
import { PRICE_TEXT } from "@/config/pricing";
import InviteBanner, { InviteTerms } from "@/components/invite/InviteBanner";
import { captureInviteFromSearch, getInviteCode } from "@/lib/invite";
import { friendlyError } from "@/lib/errors";
import { signupErrorInfo, suggestEmailFix, type SignupErrorInfo } from "@/lib/signupErrors";
import { getPartnerClick } from "@/lib/partnerLink";
import { CHECKOUT_FALLBACK_TOAST, holdCheckoutIntent, parsePlan, startHeldCheckout, clearCheckoutIntent } from "@/lib/proCheckoutIntent";
import type { BillingPlan } from "@/config/pricing";
import { readPreview, storePreview, previewSignupUrl, acquisitionOf } from "@/lib/instantPreview";
import { SIGNUP_TRADES, isSignupTrade, isHomeServiceTrade, signupCategory, signupTradeFromPreview } from "@/lib/signupTrade";
import { withSaleOffer } from "@/lib/salePresentation";
import { registrationConsent, registrationEventId, reportRegistration } from "@/lib/metaRegistration";
import { Checkbox } from "@/components/ui/checkbox";
import { normalizeBusinessWebsite } from "@/lib/businessWebsite";

/**
 * The one signup form. Rendered on /signup and embedded in the invite landing
 * page so validation, invite handling and tracking never diverge.
 */
const SignupForm = ({
  formId = "signup-form",
  showStickyMobileBar = true,
  onConfirmPendingChange,
  onBusyChange,
}: {
  formId?: string;
  showStickyMobileBar?: boolean;
  onConfirmPendingChange?: (pending: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
}) => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [pendingNav, setPendingNav] = useState<string | null>(null);
  useEffect(() => setMounted(true), []);
  const { toast } = useToast();

  const [businessName, setBusinessName] = useState("");
  const [signupTrade, setSignupTrade] = useState("");
  const [website, setWebsite] = useState("");
  const [wantsWebsite, setWantsWebsite] = useState(false);
  const invalidWebsite = Boolean(website.trim() && !normalizeBusinessWebsite(website));
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldError, setFieldError] = useState<SignupErrorInfo | null>(null);
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);
  const [keptEmail, setKeptEmail] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [confirmPending, setConfirmPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [inviteCode, setInviteCodeState] = useState<string | null>(null);
  const [partnerCode, setPartnerCode] = useState("");
  const [partnerClickedAt, setPartnerClickedAt] = useState<string | null>(null);
  const [showPartnerField, setShowPartnerField] = useState(false);
  const startedRef = useRef(false);
  const [plan, setPlan] = useState<BillingPlan | null>(null);

  useEffect(() => {
    const preview = readPreview(window.location.search);
    if (preview) { setBusinessName(preview.name); setSignupTrade(signupTradeFromPreview(preview.trade)); storePreview(preview); }
    // Purchase intent from /pricing. Anything other than monthly|annual is ignored.
    const fromUrl = parsePlan(new URLSearchParams(window.location.search).get("plan"));
    if (fromUrl) {
      holdCheckoutIntent(fromUrl);
      setPlan(fromUrl);
    } else {
      // Plain signup: drop any stale intent so /welcome never jumps to checkout.
      clearCheckoutIntent();
    }
    captureInviteFromSearch();
    setInviteCodeState(getInviteCode());
    // Prefill a held partner click. The code is never trusted here: the server
    // revalidates it before attributing the business to anyone.
    const held = getPartnerClick();
    if (held) {
      setPartnerCode(held.code);
      setPartnerClickedAt(held.clicked_at);
      setShowPartnerField(true);
    }
  }, []);

  useEffect(() => {
    onBusyChange?.(busy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy]);

  // Navigate only after the auth context reports the new user, never on the
  // same tick as signUp, so the protected route never sees a null user.
  useEffect(() => {
    if (!pendingNav || authLoading || !user) return;
    navigate(pendingNav, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingNav, user, authLoading]);

  useEffect(() => {
    onConfirmPendingChange?.(confirmPending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmPending]);

  /** Fires once per mount, on first focus of any field. */
  const handleFieldFocus = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    track("signup_form_started");
  };

  const preview = readPreview(typeof window === "undefined" ? "" : window.location.search);
  const welcomeParams = new URLSearchParams(preview ? previewSignupUrl(preview).split("?")[1] : "");
  if (plan) welcomeParams.set("plan", plan);
  if (new URLSearchParams(window.location.search).get("offer") === "bf2026") welcomeParams.set("offer", "bf2026");
  const welcomeUrl = `${window.location.origin}/welcome${welcomeParams.size ? `?${welcomeParams}` : ""}`;
  const submitLabel = plan ? "Create account & continue to Pro" : "Create free account";

  /** Bring a field into view above the sticky mobile bar, then focus it. */
  const focusField = (field: "email" | "password") => {
    const el = field === "email" ? emailRef.current : passwordRef.current;
    if (!el) return;
    el.scrollIntoView?.({ block: "center", behavior: "smooth" });
    el.focus({ preventScroll: true });
  };

  const errorFor = (field: "email" | "password") => (fieldError?.field === field ? fieldError : null);
  const emailError = errorFor("email");
  const passwordError = errorFor("password");

  const resendConfirmation = async () => {
    setResending(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: welcomeUrl },
    });
    setResending(false);
    if (error) {
      toast({ title: "Could not resend", description: friendlyError(error), variant: "destructive" });
      return;
    }
    toast({ title: "Confirmation email sent", description: `We sent another link to ${email}.` });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !businessName.trim()) {
      toast({ title: "Missing info", description: "Email, password, and business name are required.", variant: "destructive" });
      return;
    }
    if (!isSignupTrade(signupTrade)) {
      toast({ title: "Missing info", description: "Your trade is required.", variant: "destructive" });
      return;
    }
    if (password.length < 8) {
      toast({ title: "Password too short", description: "Use at least 8 characters.", variant: "destructive" });
      return;
    }
    // Catch obvious domain typos before an account is created at an address that never receives mail.
    const suggestion = keptEmail === email ? null : suggestEmailFix(email);
    if (suggestion) {
      setEmailSuggestion(suggestion);
      focusField("email");
      return;
    }
    setBusy(true);
    track("signup_submitted");
    const homeService = isHomeServiceTrade(signupTrade);
    const metaConsent = homeService ? registrationConsent().catch(() => ({ advertising_allowed: false, country: null })) : null;
    const openAiEligibility = homeService ? captureOpenAiSignupEligibility() : undefined;
    const googleEligibility = captureGoogleSignupEligibility();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: welcomeUrl,
        data: {
          role: "business",
          full_name: fullName.trim() || email.split("@")[0],
          business_name: businessName.trim(),
          signup_trade: signupTrade,
          business_website: normalizeBusinessWebsite(website),
          website_preview_requested: wantsWebsite,
          // Existing insert trigger seeds category from this handoff; no later category overwrite.
          preview_trade: signupCategory(signupTrade),
          preview_reward: preview ? String(preview.reward) : null,
          acquisition: acquisitionOf(preview, window.location.href),
        },
      },
    });
    if (error) {
      const info = signupErrorInfo(error);
      // Unmapped errors keep the generic copy path.
      toast({ title: "Signup failed", description: info.reason === "other" ? friendlyError(error) : info.message, variant: "destructive" });
      if (info.field) {
        setFieldError(info);
        focusField(info.field);
      }
      if (!/already.*registered|already.*exists|invalid.*credentials|wrong.*password|weak.*password|invalid.*email|validation/i.test(`${error.code ?? ""} ${error.message}`)) reportFailure("signup", { error });
      track("signup_failed", { reason: info.reason });
      setBusy(false);
      return;
    }
    track("signup_succeeded");
    if (wantsWebsite && data.user?.id && data.user.identities?.length) track("website_preview_requested", { source: "signup" });
    // Supplied identities are empty for an obfuscated existing-account signup response.
    if (data.user?.id && data.user.identities?.length) void trackGoogleSignup(data.user.id, signupTrade, googleEligibility);
    if (homeService) {
      const eventID = data.user?.id ? registrationEventId(data.user.id) : undefined;
      track("signup_completed", undefined, eventID);
      if (eventID && openAiEligibility) trackOpenAiAdEvent("registration_completed", { type: "customer_action" }, { event_id: eventID }, openAiEligibility);
    }
    if (homeService && metaConsent && data.user?.id && data.session?.access_token) {
      const registeredId = data.user.id;
      const accessToken = data.session.access_token;
      void metaConsent.then(consent => reportRegistration(registeredId, accessToken, consent));
    }
    // Fire admin notification (info@revvin.co). Non-blocking.
    if (data.user?.id) {
      supabase.functions
        .invoke("notify-business-signup", {
          body: {
            user_id: data.user.id,
            partner_code: partnerCode.trim() || null,
            partner_clicked_at: partnerClickedAt,
          },
        })
        .catch((err) => console.warn("[notify-business-signup] failed", err));
    }
    if (!data.session) {
      setConfirmPending(true);
      setBusy(false);
      return;
    }
    if (plan && data.user?.id) {
      const redirected = await startHeldCheckout(data.user.id, plan);
      if (redirected) return;
      toast(CHECKOUT_FALLBACK_TOAST);
    }
    setPendingNav(withSaleOffer("/welcome", window.location.search));
  };

  if (confirmPending) {
    return (
      <div className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <MailCheck className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
          Check your email
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          We sent a confirmation link to <span className="font-medium text-foreground">{email}</span>.
          Open it to finish creating your free account and start building your referral page.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Button variant="outline" onClick={resendConfirmation} disabled={resending}>
            {resending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Resend confirmation email"}
          </Button>
          <Button variant="ghost" asChild>
            <Link to="/auth">Already confirmed? Log in</Link>
          </Button>
        </div>
        <p className="mt-4 text-[11px] text-muted-foreground">
          Wrong address?{" "}
          <button type="button" className="underline" onClick={() => setConfirmPending(false)}>
            Go back and edit it
          </button>
          .
        </p>
      </div>
    );
  }

  return (
    <>
      {inviteCode && <InviteBanner code={inviteCode} compact className="mb-3" />}

      <form id={formId} method="post" action="" onSubmit={handleSubmit} onFocus={handleFieldFocus} className="space-y-3">
        <div className="grid grid-cols-2 items-start gap-x-3">
        <div>
          <Label htmlFor={`${formId}-biz`}>Business name</Label>
          <Input id={`${formId}-biz`} autoComplete="organization" value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Your business name" className="mt-1.5" required />
        </div>
        <div>
          <Label htmlFor={`${formId}-trade`}>Your trade</Label>
          <Select value={signupTrade} onValueChange={setSignupTrade}>
            <SelectTrigger id={`${formId}-trade`} aria-required="true" aria-describedby={`${formId}-trade-note`} className="mt-1.5 h-auto min-h-10 [&>span]:line-clamp-none [&>span]:text-left [&>span]:whitespace-normal">
              <SelectValue placeholder="Select your trade" />
            </SelectTrigger>
            <SelectContent className="max-w-[calc(100vw-2rem)]">
              {SIGNUP_TRADES.map(trade => <SelectItem key={trade} value={trade}>{trade}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
          <p id={`${formId}-trade-note`} className="col-span-2 mt-1.5 text-xs text-muted-foreground">Revvin is built for home-service businesses.</p>
        </div>
        <div>
          <Label htmlFor={`${formId}-website`}>Business website <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
          <Input id={`${formId}-website`} inputMode="url" autoComplete="url" maxLength={300} value={website} onChange={e => setWebsite(e.target.value)} placeholder="yourbusiness.com" className="mt-1.5" aria-describedby={`${formId}-website-hint`} />
          {invalidWebsite && <p id={`${formId}-website-hint`} className="mt-1 text-xs text-muted-foreground" aria-live="polite">Check the address. You can still sign up; we will leave this field blank.</p>}
          <label className={`mt-1.5 flex cursor-pointer items-start gap-2 text-xs leading-4 ${website.trim() ? "text-muted-foreground" : "font-medium text-foreground"}`}>
            <Checkbox checked={wantsWebsite} onCheckedChange={v => setWantsWebsite(v === true)} className="mt-0.5" />
            <span>No website, or want a better one? Send me a free preview of a website for my business.</span>
          </label>
        </div>
        <div>
          <Label htmlFor={`${formId}-name`}>Your name</Label>
          <Input id={`${formId}-name`} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Jane Smith" className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor={`${formId}-email`}>Work email</Label>
          <Input
            ref={emailRef}
            id={`${formId}-email`}
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setEmailSuggestion(null);
              if (fieldError?.field === "email") setFieldError(null);
            }}
            placeholder="you@yourbusiness.com"
            className="mt-1.5 scroll-mb-32"
            aria-invalid={emailError ? true : undefined}
            aria-describedby={`${formId}-email-msg`}
            required
          />
          <div id={`${formId}-email-msg`} aria-live="polite">
            {emailError && (
              <div className="mt-1.5 text-xs text-destructive">
                <p>{emailError.message}</p>
                {emailError.reason === "already_registered" && (
                  <p className="mt-1 flex gap-3">
                    <Link to="/login" className="font-medium underline">Log in</Link>
                    <Link to="/login?reset=1" className="font-medium underline">Reset password</Link>
                  </p>
                )}
              </div>
            )}
            {emailSuggestion && (
              <div className="mt-1.5 text-xs text-foreground">
                <p>Did you mean <span className="font-medium">{emailSuggestion}</span>?</p>
                <p className="mt-1 flex items-center gap-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={() => { setEmail(emailSuggestion); setEmailSuggestion(null); }}
                  >
                    Use this
                  </Button>
                  <button
                    type="button"
                    className="text-muted-foreground underline"
                    onClick={() => { setKeptEmail(email); setEmailSuggestion(null); }}
                  >
                    No, keep mine
                  </button>
                </p>
              </div>
            )}
          </div>
        </div>
        <div>
          <Label htmlFor={`${formId}-pw`}>Password</Label>
          <Input
            ref={passwordRef}
            id={`${formId}-pw`}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldError?.field === "password") setFieldError(null);
            }}
            placeholder="At least 8 characters"
            className="mt-1.5 scroll-mb-32"
            aria-invalid={passwordError ? true : undefined}
            aria-describedby={`${formId}-pw-hint ${formId}-pw-msg`}
            required
          />
          <p id={`${formId}-pw-hint`} className="mt-1.5 text-xs text-muted-foreground">Passwords found in known data leaks are not accepted.</p>
          <div id={`${formId}-pw-msg`} aria-live="polite">
            {passwordError && <p className="mt-1.5 text-xs text-destructive">{passwordError.message}</p>}
          </div>
        </div>
        {showPartnerField ? (
          <div>
            <Label htmlFor={`${formId}-partner`}>Partner code</Label>
            <Input
              id={`${formId}-partner`}
              value={partnerCode}
              onChange={(e) => setPartnerCode(e.target.value)}
              placeholder="Optional"
              className="mt-1.5"
              autoComplete="off"
            />
          </div>
        ) : (
          <button
            type="button"
            className="text-[11px] text-muted-foreground underline"
            onClick={() => setShowPartnerField(true)}
          >
            Have a partner code?
          </button>
        )}
        <Button type="submit" size="lg" className={showStickyMobileBar ? "hidden w-full h-11 sm:flex" : "w-full h-11"} disabled={busy || !mounted}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : submitLabel}
        </Button>
        {inviteCode ? (
          <InviteTerms />
        ) : plan ? (
          <p className="text-center text-[11px] text-muted-foreground">
            Next you'll add a card to start Pro at {plan === "annual" ? PRICE_TEXT.annualPerYear : PRICE_TEXT.monthlyPerMonth}. Your referral page stays free either way.
          </p>
        ) : (
          <p className="text-center text-[11px] text-muted-foreground">
            No card required. Your referral page is free to publish.
          </p>
        )}
        <p className="text-[11px] text-muted-foreground text-center">
          By signing up you agree to our <Link to="/terms" className="underline">Terms</Link> and <Link to="/privacy" className="underline">Privacy Policy</Link>.
        </p>
      </form>

      <p className="mt-5 text-center text-sm text-muted-foreground">
        Already have an account? <Link to="/login" className="text-foreground font-medium hover:underline">Log in</Link>
      </p>

      {showStickyMobileBar && (
        <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/95 p-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden">
          <Button type="submit" form={formId} size="lg" className="w-full h-11" disabled={busy || !mounted}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : submitLabel}
          </Button>
        </div>
      )}
    </>
  );
};

export const SIGNUP_SUBHEAD = (inviteCode: string | null) =>
  inviteCode
    ? "Publishing your page is free. Your invite also gets you Revvin Pro at a discount when you want it."
    : `Build your referral page, offer and QR code, and publish it free. ${TRIAL_LINE}`;

export default SignupForm;
