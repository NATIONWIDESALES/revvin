import HeldRequestsCard from "@/components/dashboard/HeldRequestsCard";
import { markInviteJoined } from "@/lib/earnFind";
import { useSale } from "@/lib/useSale";
import MarketplaceProfileTab from "@/components/dashboard/MarketplaceProfileTab";
import { useBillingPlan } from "@/lib/useBillingPlan";
import { priceTextForSale } from "@/config/pricing";
import { CHECKOUT_PRICE_VERSION } from "@/config/pricing";
import { reportFailure } from "@/lib/reportFailure";
import { isRestrictedCategory } from "@/lib/offerUtils";
import { copyText } from "@/lib/clipboard";
import { useEffect, useState } from "react";
import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import ProUpsell, { PRO_COPY } from "@/components/dashboard/ProUpsell";
import FinishPageCard, { needsFinishing } from "@/components/dashboard/FinishPageCard";
import { FREE_CONTACT_LIMIT, FREE_LIMIT_COPY } from "@/config/planFeatures";
import { track } from "@/lib/track";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Copy, ExternalLink, Download, Inbox, AlertCircle, Check, Plus, Lock, Clock, MessageSquare, Phone } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import QRCodeStyling from "qr-code-styling";
import { useRef } from "react";
import CustomersTab from "@/components/dashboard/CustomersTab";
import ReferrersTab from "@/components/dashboard/ReferrersTab";
import TeamTab from "@/components/team/TeamTab";
import BoostCard from "@/components/boost/BoostCard";
import { teamCredit } from "@/lib/team";
import AutoAskTab from "@/components/dashboard/AutoAskTab";
import CampaignsTab from "@/components/dashboard/CampaignsTab";
import AdvancedSettings from "@/components/dashboard/AdvancedSettings";
import PrintPack from "@/components/dashboard/PrintPack";
import AttestationGate from "@/components/dashboard/AttestationGate";
import DashboardShell from "@/components/dashboard/DashboardShell";
import HomeView from "@/components/dashboard/HomeView";
import CustomerIntake from "@/components/dashboard/CustomerIntake";
import { resolveTab, type DashTab } from "@/lib/dashboardHome";
import WelcomeLiveCard from "@/components/dashboard/WelcomeLiveCard";
import PublishPrompt, { PUBLISH_COPY, missingForPublish } from "@/components/dashboard/PublishPrompt";
import InstallPrompt from "@/components/pwa/InstallPrompt";
import InstallAppButton from "@/components/pwa/InstallAppButton";
import HomeScreenChecklistStep from "@/components/pwa/HomeScreenChecklistStep";
import { INSTALL_COPY } from "@/config/installCopy";
import { watchAppInstalled } from "@/lib/appInstalled";
import IosInstallSheet from "@/components/pwa/IosInstallSheet";
import PushSettings from "@/components/pwa/PushSettings";
import RoiSummaryCard from "@/components/dashboard/RoiSummaryCard";
import PayoutsPage from "@/pages/dashboard/PayoutsPage";
import { notifyRewardCreatedForLead } from "@/lib/rewardNotify";
import PlanPicker from "@/components/billing/PlanPicker";
import BillingHistoryCard from "@/components/billing/BillingHistoryCard";
import { PRICE_TEXT, ANNUAL_TERMS_COPY, type BillingPlan } from "@/config/pricing";
import { friendlyError, friendlyInvokeError } from "@/lib/errors";
import { loadEffectivePlan, trialDaysLeft } from "@/lib/effectivePlan";
import { useLaunchTrialAvailable } from "@/lib/launchTrial";
import GoProTodayCard from "@/components/billing/GoProTodayCard";
import { PROFILE_PRO_COPY, UPLOAD_BANNER_COPY } from "@/config/upgradePitch";
import { PROFILE_UPGRADE_LINES } from "@/config/planFeatures";
import { GO_PRO_LARGE_SHOWN_KEY, UPLOAD_BANNER_DISMISS_KEY, goProSize, showUploadBanner } from "@/lib/dashboardHome";

interface Business {
  brand_color?: string | null;
  headline?: string | null;
  id: string;
  name: string;
  slug: string | null;
  description: string | null;
  category: string | null;
  service_area: string | null;
  logo_url: string | null;
  website?: string | null;
  service_radius_km?: number | null;
  is_demo?: boolean | null;
  offer_amount: string | null;
  offer_trigger: string | null;
  offer_fine_print: string | null;
  is_published: boolean;
  is_disabled: boolean;
  plan: string;
  pro_trial_ends_at?: string | null;
  subscription_status: string | null;
  current_period_end: string | null;

  business_email: string | null;
  phone: string | null;
  stripe_customer_id: string | null;
  launch_package_status: string | null;
  marketplace_listed?: boolean | null;
  show_on_earn?: boolean | null;
  contact_outreach_consent_at?: string | null;
  google_review_url?: string | null;
  qr_downloaded_at?: string | null;
  first_share_at?: string | null;
  app_installed_at?: string | null;
}

interface Lead {
  id: string;
  created_at: string;
  referrer_name: string;
  referrer_email: string;
  referrer_phone: string | null;
  lead_name: string;
  lead_phone: string;
  lead_email: string | null;
  lead_need: string;
  relationship_to_lead: string | null;
  status: string;
  notes: string | null;
  deal_value?: number | null;
  referrer_id?: string | null;
  status_token?: string | null;
}

interface MarketplaceReferral {
  id: string;
  created_at: string;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  notes: string | null;
  status: string;
  payment_status: string;
  payout_amount: number | null;
  offers: { title: string } | null;
  deal_value?: number | null;
}

interface OfferRow {
  id: string;
  title: string;
  status: string | null;
  approval_status: string | null;
  payout: number | string | null;
  category: string | null;
  created_at: string;
}

const STATUSES = ["new", "contacted", "in_progress", "closed_won", "closed_lost", "invalid"];
const STATUS_LABEL: Record<string, string> = {
  new: "New", contacted: "Contacted", in_progress: "In Progress",
  closed_won: "Closed Won", closed_lost: "Closed Lost", invalid: "Invalid",
};

const REFERRAL_STATUSES = ["submitted", "contacted", "in_progress", "won", "lost"];
const REFERRAL_STATUS_LABEL: Record<string, string> = {
  submitted: "Submitted", contacted: "Contacted", in_progress: "In Progress",
  won: "Won", lost: "Lost",
};

const BusinessDashboard = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [biz, setBiz] = useState<Business | null>(null);
  const launchTrialNote = useLaunchTrialAvailable(biz?.id);
  const [effectivePlan, setEffectivePlan] = useState("free");
  useEffect(() => { if (biz?.id) void markInviteJoined(); }, [biz?.id]);
  useEffect(() => {
    if (!biz?.id) return;
    let current = true;
    const refresh = () => { void loadEffectivePlan(biz.id).then(plan => { if (current) setEffectivePlan(plan); }); };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => { current = false; clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [biz?.id]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [teamById, setTeamById] = useState<Record<string, { name: string; role: string | null }>>({});
  const [marketplaceReferrals, setMarketplaceReferrals] = useState<MarketplaceReferral[]>([]);
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [customersKey, setCustomersKey] = useState(0);
  const [hasLaunchCampaign, setHasLaunchCampaign] = useState<boolean | undefined>(undefined);
  const [contactStats, setContactStats] = useState<{ total: number; sent: number; pending: number }>({ total: 0, sent: 0, pending: 0 });
  const [contactsLoaded, setContactsLoaded] = useState(false);
  const readSession = (k: string) => { try { return sessionStorage.getItem(k) === "1"; } catch { return false; } };
  const writeSession = (k: string) => { try { sessionStorage.setItem(k, "1"); } catch { /* private mode */ } };
  const [bannerHidden, setBannerHidden] = useState(() => readSession(UPLOAD_BANNER_DISMISS_KEY));
  const [profileProOpen, setProfileProOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [goProLarge] = useState(() => goProSize(searchParams.get("welcome") === "1", readSession(GO_PRO_LARGE_SHOWN_KEY)) === "large");
  useEffect(() => { if (goProLarge) writeSession(GO_PRO_LARGE_SHOWN_KEY); }, [goProLarge]);
  const [activeTab, setActiveTab] = useState<DashTab>(resolveTab(searchParams.get("tab")));
  // "via Mike, tech" on leads that came through a team member's link.
  useEffect(() => {
    if (!biz?.id || activeTab !== "leads") return;
    let live = true;
    void supabase.from("referrers").select("id, name, team_role").eq("business_id", biz.id).eq("is_team", true).then(({ data }) => {
      if (live) setTeamById(Object.fromEntries((data ?? []).map((r) => [r.id, { name: r.name, role: r.team_role }])));
    });
    return () => { live = false; };
  }, [biz?.id, activeTab]);
  const [showIosSteps, setShowIosSteps] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showWelcome, setShowWelcome] = useState(searchParams.get("welcome") === "1");

  // ?tab= lets other surfaces (emails, empty states) deep link straight to the
  // action they recommend. No tab, or an unknown one, opens Home.
  useEffect(() => {
    setActiveTab(resolveTab(searchParams.get("tab")));
  }, [searchParams]);

  // Records the first home screen launch, and the install prompt being accepted
  // later in the same session, so the activation step can tick itself.
  const installedAt = biz?.app_installed_at ?? null;
  const bizId = biz?.id ?? null;
  useEffect(() => {
    if (!bizId || installedAt) return;
    return watchAppInstalled(bizId, (stamp) =>
      setBiz((prev) => (prev ? { ...prev, app_installed_at: stamp } : prev)),
    );
  }, [bizId, installedAt]);

  const changeTab = (t: string) => {
    const tab = resolveTab(t);
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    setSearchParams(next, { replace: true });
    if (typeof window !== "undefined") {
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      if (tab === "billing") setTimeout(() => document.getElementById("billing")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }), 50);
    }
  };

  useEffect(() => { if (user) loadAll(); }, [user?.id]);

  // One row per dashboard visit with a loaded business, so drop-off after
  // onboarding is visible in the funnel.
  const dashboardViewed = useRef(false);
  useEffect(() => {
    if (!bizId || dashboardViewed.current) return;
    dashboardViewed.current = true;
    track("dashboard_viewed");
  }, [bizId]);

  // A checkout return may refresh billing, but it is not a verified conversion.
  // Paid conversions are reported from the server's invoice records.
  useEffect(() => {
    const outcome = new URLSearchParams(window.location.search).get("checkout");
    if (outcome === "cancel" || outcome === "canceled" || outcome === "cancelled") {
      track("checkout_canceled");
      return;
    }
    if (outcome !== "success" || !user) return;
    let current = true;
    void (async () => {
      const { error } = await supabase.functions.invoke("check-subscription");
      if (!error && current) await loadAll();
    })();
    return () => { current = false; };
  }, [user?.id]);

  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAll = async () => {
    if (!user) return;
    if (!biz) setLoading(true);
    const { data: bizData, error: bizError } = await supabase
      .from("businesses")
      .select("*")
      .eq("user_id", user.id)
      .limit(1);
    // A failed load and a genuinely empty account look identical downstream,
    // so record the difference and tell the owner which one happened.
    setLoadError(bizError ? friendlyError(bizError, "We could not load your dashboard.") : null);
    const b = (bizData?.[0] as Business) ?? null;
    if (b) {
      const [leadRes, refRes, contactRes, offerRes] = await Promise.all([
        supabase.from("leads").select("*").eq("business_id", b.id).order("created_at", { ascending: false }),
        supabase.from("referrals")
          .select("id, created_at, customer_name, customer_email, customer_phone, notes, status, payment_status, payout_amount, deal_value, offers(title)")
          .eq("business_id", b.id)
          .order("created_at", { ascending: false }),
        (supabase as any).from("referral_contacts").select("id, status").eq("business_id", b.id),
        supabase.from("offers")
          .select("id, title, status, approval_status, payout, category, created_at")
          .eq("business_id", b.id)
          .order("created_at", { ascending: false }),
      ]);
      setLeads((leadRes.data as Lead[]) ?? []);
      setMarketplaceReferrals((refRes.data as any[] as MarketplaceReferral[]) ?? []);
      setOffers((offerRes.data as OfferRow[]) ?? []);
      const cdata = (contactRes as any).data as Array<{ id: string; status: string }> | null;
      setContactStats({
        total: cdata?.length ?? 0,
        sent: (cdata ?? []).filter((c) => c.status === "sent").length,
        pending: (cdata ?? []).filter((c) => c.status === "pending").length,
      });
      setContactsLoaded(true);
      const { data: launchRows, error: launchError } = await supabase.from("campaigns").select("id").eq("business_id", b.id).eq("kind", "referral_launch").limit(1);
      setHasLaunchCampaign(launchError ? undefined : (launchRows?.length ?? 0) > 0);
    }
    if (!bizError) setBiz(b);
    setLoading(false);
  };

  if (loading) {
    return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  if (!biz) {
    return (
      <div className="container py-16 text-center">
        <p className="text-muted-foreground">
          {loadError ?? "No business found. Finish setup to create your referral page."}
        </p>
        <div className="mt-4 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
          <Button variant="outline" className="h-11 w-full sm:h-10 sm:w-auto" onClick={() => loadAll()}>
            Try again
          </Button>
          {!loadError && (
            <Button asChild className="h-11 w-full sm:h-10 sm:w-auto">
              <a href="/welcome">Finish setup</a>
            </Button>
          )}
        </div>
      </div>
    );
  }

  // Publishing is free. The subscription buys leverage, not existence, so
  // being live has nothing to do with billing. Pro unlocks the customer-list
  // tools, reporting and custom branding.
  const subStatus = (biz.subscription_status || "").toLowerCase();

  const isLive = biz.is_published && !biz.is_disabled;
  const isPro = effectivePlan === "pro";


  // Setup has not produced a URL yet, there is nothing to show or preview.
  if (!biz.slug) {
    return (
      <div className="container py-16 max-w-xl text-center">
        <h1 className="text-2xl font-semibold text-foreground">Finish setting up your referral page</h1>
        <p className="mt-2 text-sm text-muted-foreground">You're almost there. It's free to publish.</p>
        <Button asChild className="mt-6"><Link to="/welcome">Continue setup</Link></Button>
      </div>
    );
  }

  const publicUrl = `${window.location.origin}/r/${biz.slug}`;


  // Stamped only after a QR download or print actually succeeds. Kept on the
  // business row so the tick survives a device change, like every other step.
  const markQrDownloaded = async () => {
    if (!biz || biz.qr_downloaded_at) return;
    const stamp = new Date().toISOString();
    const { error } = await supabase
      .from("businesses")
      .update({ qr_downloaded_at: stamp })
      .eq("id", biz.id);
    if (error) return;
    setBiz((prev) => (prev ? { ...prev, qr_downloaded_at: stamp } : prev));
  };

  // Stamped the first time the owner actually shares, copies or texts the link
  // from this dashboard. Stored on the business row so it survives devices.
  const markFirstShare = () => {
    if (!biz || biz.first_share_at) return;
    const stamp = new Date().toISOString();
    void (async () => {
      const { error } = await supabase
        .from("businesses")
        .update({ first_share_at: stamp })
        .eq("id", biz.id);
      if (error) return;
      setBiz((prev) => (prev ? { ...prev, first_share_at: stamp } : prev));
    })();
  };

  const dismissWelcome = () => {
    setShowWelcome(false);
    const next = new URLSearchParams(searchParams);
    next.delete("welcome");
    setSearchParams(next, { replace: true });
  };

  const newLeads = leads.filter((l) => l.status === "new").length;
  const setup = {
    isLive,
    customersTotal: contactStats.total,
    customersSent: contactStats.sent,
    customersPending: contactStats.pending,
    qrDownloaded: !!biz.qr_downloaded_at,
    hasReviewLink: !!biz.google_review_url,
    hasLaunchCampaign,
  };
  const scrollToPublish = () => document.getElementById("publish-prompt")?.scrollIntoView({ behavior: "smooth", block: "center" });
  const tab = activeTab;
  const notPaying = !subStatus || ["none", "canceled"].includes(subStatus);
  const goToUpload = () => {
    track("upgrade_prompt_clicked", { prompt: "dash_upload_banner" });
    const next = new URLSearchParams(searchParams);
    next.set("tab", "customers");
    next.set("intake", "upload");
    setSearchParams(next, { replace: true });
  };
  const uploadBanner = showUploadBanner({ isLive, customersTotal: contactStats.total, isDemo: !!biz.is_demo, loaded: contactsLoaded, dismissed: bannerHidden }) ? (
    <div data-testid="upload-banner" role="region" aria-label="Add your customers" className="flex flex-wrap items-center gap-3 bg-sign px-4 py-3 text-forest sm:px-8">
      <p className="min-w-0 flex-1 text-sm font-semibold sm:text-base">{UPLOAD_BANNER_COPY.text}</p>
      <Button size="sm" className="bg-forest text-white hover:bg-forest/90" onClick={goToUpload}>{UPLOAD_BANNER_COPY.button}</Button>
      <button type="button" className="text-sm font-semibold underline underline-offset-4" onClick={() => { writeSession(UPLOAD_BANNER_DISMISS_KEY); setBannerHidden(true); }}>
        {UPLOAD_BANNER_COPY.dismiss}
      </button>
    </div>
  ) : null;
  const attest = (node: React.ReactNode) => (
    <AttestationGate businessId={biz.id} consentedAt={biz.contact_outreach_consent_at ?? null} onConsented={() => loadAll()}>
      {node}
    </AttestationGate>
  );

  return (
    <DashboardShell active={tab} onSelect={changeTab} isPro={isPro} newLeads={newLeads} banner={uploadBanner}>
      {biz.plan !== "pro" && trialDaysLeft(biz.pro_trial_ends_at) > 0 && <div className="mb-5 flex items-center justify-between gap-3 border-b border-line pb-3 text-sm"><p>Pro trial: {trialDaysLeft(biz.pro_trial_ends_at)} days left.</p><Button variant="link" onClick={() => changeTab("billing")}>Keep Pro</Button></div>}
      <div className="dash-content">
      {!isLive && <div id="publish-prompt"><PublishPrompt surface="dashboard_banner" onPublished={loadAll} missing={missingForPublish(biz)} /></div>}
      <InstallPrompt />
      <IosInstallSheet open={showIosSteps} onClose={() => setShowIosSteps(false)} />
      {subStatus === "past_due" && <PastDueBanner />}

      {tab === "home" && (
        <>
          <HomeView
            businessId={biz.id}
            businessName={biz.name}
            slug={biz.slug}
            publicUrl={publicUrl}
            isPro={isPro}
            isDemo={!!biz.is_demo}
            setup={setup}
            leads={leads}
            onGo={changeTab}
            onPublish={scrollToPublish}
            onShared={markFirstShare}
            goPro={notPaying && !biz.is_demo ? <GoProTodayCard cta="dash_go_pro" businessId={biz.id} compact={!goProLarge} /> : null}
            kit={{
              preview: searchParams.get("kit") === "1",
              biz: { name: biz.name, logo_url: biz.logo_url, brand_color: biz.brand_color, headline: biz.headline, offer_amount: biz.offer_amount, offer_trigger: biz.offer_trigger, offer_fine_print: biz.offer_fine_print, phone: biz.phone },
              onPublished: loadAll,
              trialNote: launchTrialNote,
              renderIntake: () => attest(
                <CustomerIntake businessId={biz.id} businessName={biz.name} isPro={isPro} isDemo={!!biz.is_demo}
                  onImported={(n) => setContactStats((s) => ({ ...s, total: n }))} onAskAll={() => changeTab("campaigns")} />,
              ),
            }}
            welcome={showWelcome && isLive ? (
              <WelcomeLiveCard
                businessName={biz.name}
                offerAmount={biz.offer_amount}
                publicUrl={publicUrl}
                onShared={markFirstShare}
                onOpenPrintPack={() => changeTab("share")}
                onDismiss={dismissWelcome}
              />
            ) : null}
          />
          {needsFinishing(biz) && (
            <div className="mt-6"><FinishPageCard key={`${biz.logo_url}-${biz.phone}`} biz={finishBiz(biz)} onSaved={loadAll} /></div>
          )}
          {!isPro && !biz.is_demo && contactStats.total >= FREE_CONTACT_LIMIT && (
            <div className="mt-6"><ProUpsell title={FREE_LIMIT_COPY.reachedTitle} body={PRO_COPY.customers.body} /></div>
          )}
          {!biz.is_demo && <div className="mt-6"><BoostCard /></div>}
          {isLive && <div className="mt-6"><PushSettings businessId={biz.id} compact /></div>}
          <div className="mt-6 flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <a href={publicUrl} target="_blank" rel="noopener noreferrer">{isLive ? "View public page" : "Preview page"}</a>
            </Button>
            <Button variant="outline" asChild><Link to="/dashboard/create-offer">Create offer</Link></Button>
            <InstallAppButton onIosSteps={() => setShowIosSteps(true)} />
          </div>
        </>
      )}

      {tab !== "home" && (
        <h1 className="mb-6 font-display text-[34px] font-bold leading-none text-forest dark:text-foreground sm:text-[40px]">
          {TAB_TITLE[tab]}
        </h1>
      )}

      {tab === "customers" && (!isLive ? (
        <LockedTab title="Publish your page to invite your customers" body="Your referral page has to be live before you send customers to it. Everything you build here is saved." />
      ) : attest(
        <>
        <div className="mb-6"><CustomerIntake businessId={biz.id} businessName={biz.name} isPro={isPro} isDemo={!!biz.is_demo}
          onImported={(n) => { setContactStats((s) => ({ ...s, total: n })); setCustomersKey((k) => k + 1); }} onAskAll={() => changeTab("campaigns")} focusUpload={searchParams.get("intake") === "upload"} /></div>
        <CustomersTab key={customersKey} biz={{ id: biz.id, name: biz.name, offer_amount: biz.offer_amount, offer_trigger: biz.offer_trigger }} publicUrl={publicUrl} isPro={isPro} isDemo={!!biz.is_demo} onCountChange={(n) => setContactStats((s) => ({ ...s, total: n }))} />
        </>
      ))}

      {tab === "referrers" && <ReferrersTab publicUrl={publicUrl} />}
      {tab === "team" && <TeamTab biz={biz} onGo={changeTab} />}

      {tab === "jobdone" && (!isLive ? (
        <LockedTab title="Publish your page to run the auto-ask" body="Once your referral page is live, logging a finished job schedules a personalized referral ask to that customer." />
      ) : attest(
        <AutoAskTab isPro={isPro} biz={{ id: biz.id, name: biz.name, offer_amount: biz.offer_amount, google_review_url: biz.google_review_url ?? null, business_email: biz.business_email ?? null }} publicUrl={publicUrl} />
      ))}

      {tab === "campaigns" && (!isLive ? (
        <LockedTab title="Publish your page to run a campaign" body="Launch and win-back campaigns point people back at your referral page, so it has to be live first. Your customer list is saved either way." />
      ) : attest(
        <CampaignsTab biz={{ id: biz.id, name: biz.name, slug: biz.slug, offer_amount: biz.offer_amount, business_email: biz.business_email ?? null }} publicUrl={publicUrl} isPro={isPro} onGo={changeTab} onLaunchSent={() => setHasLaunchCampaign(true)} />
      ))}

      {tab === "profile" && !isPro && !biz.is_demo && notPaying && (
        <section data-testid="profile-pro-card" className="mb-6 rounded-[14px] border border-line bg-card p-5">
          <h2 className="text-lg font-bold text-forest dark:text-foreground">{PROFILE_PRO_COPY.title}</h2>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {[PROFILE_UPGRADE_LINES.cover_photo, PROFILE_UPGRADE_LINES.photo_gallery, PROFILE_UPGRADE_LINES.all_reviews, PROFILE_UPGRADE_LINES.quote_requests].map((l) => <li key={l}>{l}</li>)}
          </ul>
          {profileProOpen
            ? <GoProTodayCard cta="profile_go_pro" businessId={biz.id} compact className="mt-4" />
            : <Button className="mt-4" onClick={() => setProfileProOpen(true)}>{PROFILE_PRO_COPY.button}</Button>}
        </section>
      )}
      {tab === "profile" && <MarketplaceProfileTab businessId={biz.id} isPro={isPro} isDemo={!!biz.is_demo} onGo={changeTab} />}
      {tab === "reports" && (isPro ? <RoiSummaryCard businessId={biz.id} /> : <ProUpsell title={PRO_COPY.reporting.title} body={PRO_COPY.reporting.body} />)}

      {tab === "leads" && (
        <>
          <HeldRequestsCard />
          {!isLive && leads.length === 0 ? (
            <LockedTab title="No leads yet" body="Referrals land here once your page is live and customers start sending people your way." />
          ) : (
            <LeadsTab leads={leads} reload={loadAll} teamById={teamById} />
          )}
          {marketplaceReferrals.length > 0 && (
            <button type="button" onClick={() => changeTab("referrals")} className="mt-4 text-sm font-semibold text-primary">
              Marketplace referrals ({marketplaceReferrals.length})
            </button>
          )}
        </>
      )}
      {tab === "offers" && <OffersTab offers={offers} />}
      {tab === "referrals" && (!isLive && marketplaceReferrals.length === 0 ? (
        <LockedTab title="Publish your page to appear in the marketplace" body="Outside referrers can only find and submit to businesses with a live referral page." />
      ) : (
        <MarketplaceReferralsTab referrals={marketplaceReferrals} reload={loadAll} />
      ))}
      {tab === "payouts" && <PayoutsPage businessId={biz.id} />}
      {tab === "page" && <PageTab biz={biz} publicUrl={publicUrl} isLive={isLive} onUpdate={loadAll} onShared={markFirstShare} />}
      {tab === "share" && <ShareTab biz={biz} publicUrl={publicUrl} isLive={isLive} onPublished={loadAll} onQrDownloaded={markQrDownloaded} onShared={markFirstShare} />}
      {(tab === "account" || tab === "billing" || tab === "integrations") && (
        <div className="space-y-8">
          <AccountTab biz={biz} onUpdate={loadAll} billingOnly={tab === "billing"} />
          {tab !== "billing" && <AdvancedSettings key={tab} initiallyOpen={tab === "integrations" || window.location.hash === "#advanced"} isPro={isPro} biz={{ id: biz.id, contact_outreach_consent_at: biz.contact_outreach_consent_at ?? null }} />}
        </div>
      )}
      </div>
    </DashboardShell>
  );
};

const TAB_TITLE: Record<DashTab, string> = {
  home: "Home", team: "Team", leads: "Leads", customers: "Customers", referrers: "Referrers", payouts: "Rewards",
  page: "Edit page", share: "Print pack and QR", jobdone: "Job done asks", campaigns: "Ask your customers", profile: "Marketplace profile",
  reports: "Reports", account: "Settings", billing: "Billing", offers: "Offers",
  referrals: "Marketplace referrals", integrations: "Settings",
};

const finishBiz = (b: Business) => ({
  id: b.id, logo_url: b.logo_url, description: b.description, phone: b.phone,
  business_email: b.business_email, website: b.website ?? null, service_radius_km: b.service_radius_km ?? null,
  offer_trigger: b.offer_trigger, offer_fine_print: b.offer_fine_print,
});

// ============= DRAFT MODE HELPERS =============
const LockedTab = ({ title, body }: { title: string; body: string }) => (
  <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-10 text-center">
    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
      <Lock className="h-4 w-4" />
    </div>
    <h3 className="mt-4 text-base font-semibold text-foreground">{title}</h3>
    <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">{body}</p>
  </div>
);



/**
 * Failed payment recovery. The customer is paying and wants to keep paying,
 * so the tone stays calm and the page stays live.
 */
const PastDueBanner = () => {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const openPortal = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("customer-portal");
    setBusy(false);
    if (error || !data?.url) {
      toast({ title: "Could not open billing portal", description: friendlyError(error), variant: "destructive" });
      return;
    }
    window.open(data.url, "_blank");
  };

  return (
    <div className="mb-6 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Your last payment did not go through</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your bank declined the charge. Your referral page is still live and nothing has been switched off. Updating your card takes about a minute.
          </p>
        </div>
        <Button onClick={openPortal} disabled={busy} size="lg" className="w-full shrink-0 sm:w-auto">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update payment method"}
        </Button>
      </div>
    </div>
  );
};

// ============= OFFERS TAB =============
const OffersTab = ({ offers }: { offers: OfferRow[] }) => {
  if (offers.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-16 text-center">
        <Inbox className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
        <h2 className="text-lg font-semibold text-foreground">No marketplace offers yet</h2>
        <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
          Create a public offer so outside referrers will be able to find you and submit referrals as the Revvin marketplace opens city by city.
        </p>
        <Button asChild className="mt-6"><Link to="/dashboard/create-offer"><Plus className="mr-2 h-3.5 w-3.5" /> Create your first offer</Link></Button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button asChild size="sm"><Link to="/dashboard/create-offer"><Plus className="mr-2 h-3.5 w-3.5" /> Create offer</Link></Button>
      </div>
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-sm">
            <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Offer</th>
                <th className="text-left px-4 py-3 font-medium">Category</th>
                <th className="text-left px-4 py-3 font-medium">Payout</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {offers.map((o) => (
                <tr key={o.id} className="border-t border-border hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium text-foreground">{o.title}</td>
                  <td className="px-4 py-3 text-muted-foreground">{o.category || "·"}</td>
                  <td className="px-4 py-3 text-foreground">{o.payout ? `$${o.payout}` : "·"}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {o.approval_status === "approved" ? "Live" : "Page only (not in marketplace)"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="ghost" size="sm" asChild>
                      <Link to={`/dashboard/edit-offer/${o.id}`}>Edit</Link>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============= LEADS TAB =============
const LeadsTab = ({ leads, reload, teamById = {} }: { leads: Lead[]; reload: () => void; teamById?: Record<string, { name: string; role: string | null }> }) => {
  const { toast } = useToast();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});
  const [jobValuePrompts, setJobValuePrompts] = useState<Record<string, string>>({});
  // Status filter for the inbox. "all" preserves the original behavior; other
  // values map 1:1 to the STATUSES enum so existing rows keep working.
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // A lead is "stale" when it's still `new` more than 24h after arrival. We
  // use created_at because a row that's still in `new` hasn't been touched,
  // so created_at is the correct age reference.
  const STALE_MS = 24 * 60 * 60 * 1000;
  // Device-native one-tap contact. The owner's own phone sends the text or
  // places the call, so Revvin never originates a message to a referred lead.
  const cleanNumber = (n: string) => String(n || "").replace(/[^\d+]/g, "");
  const telHref = (l: Lead) => `tel:${cleanNumber(l.lead_phone)}`;
  const smsHref = (l: Lead) =>
    `sms:${cleanNumber(l.lead_phone)}?&body=${encodeURIComponent(
      `Hi ${l.lead_name.split(" ")[0]}, ${l.referrer_name} passed your details along about ${l.lead_need}. Is now a good time?`,
    )}`;
  const ageLabel = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    if (diff < 60_000) return "just now";
    if (diff < 60 * 60_000) return `${Math.floor(diff / 60_000)}m ago`;
    if (diff < 24 * 60 * 60_000) return `${Math.floor(diff / (60 * 60_000))}h ago`;
    return `${Math.floor(diff / (24 * 60 * 60_000))}d ago`;
  };

  const filteredLeads = statusFilter === "all"
    ? leads
    : leads.filter((l) => l.status === statusFilter);

  const statusCount = (s: string) => leads.filter((l) => l.status === s).length;

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("leads").update({ status }).eq("id", id);
    if (error) reportFailure(status === "closed_won" ? "closed_won" : "lead_status", { error });
    if (error) toast({ title: "Update failed", description: friendlyError(error), variant: "destructive" });
    else {
      if (status === "closed_won") {
        if (leads.find((lead) => lead.id === id)?.deal_value == null) {
          setJobValuePrompts((current) => ({ ...current, [id]: "" }));
        }
        // A failed notification is not a failed status change, but the business
        // must not be left assuming the referrer was told when they were not.
        supabase.functions
          .invoke("notify-deal-closed", { body: { lead_id: id } })
          .catch((e) => {
            console.error("[dashboard] notify-deal-closed failed", e);
            toast({
              title: "Marked won, but the email did not send",
              description: "The status is saved. Reach out to your referrer directly so they know.",
            });
          });
        // Tell the referrer their reward is now owed. At-most-once server side.
        notifyRewardCreatedForLead(id);
      }
      reload();
    }
  };

  const saveNotes = async (id: string) => {
    const { error } = await supabase.from("leads").update({ notes: editingNotes[id] ?? "" }).eq("id", id);
    if (error) toast({ title: "Save failed", description: friendlyError(error), variant: "destructive" });
    else { toast({ title: "Notes saved" }); reload(); }
  };

  const saveDealValue = async (id: string, raw: string) => {
    const v = raw.trim() === "" ? null : Number(raw.replace(/[^0-9.]/g, ""));
    if (v !== null && (Number.isNaN(v) || v < 0)) {
      toast({ title: "Enter a valid amount", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("leads").update({ deal_value: v } as never).eq("id", id);
    if (error) toast({ title: "Save failed", description: friendlyError(error), variant: "destructive" });
    else {
      setJobValuePrompts((current) => { const next = { ...current }; delete next[id]; return next; });
      toast({ title: "Deal value saved" }); reload();
    }
  };

  const exportCsv = () => {
    const rows = [
      ["Date","Lead name","Lead phone","Lead email","Need","Referrer name","Referrer email","Referrer phone","Status","Notes"],
      ...leads.map(l => [
        new Date(l.created_at).toISOString(),
        l.lead_name, l.lead_phone, l.lead_email || "", l.lead_need,
        l.referrer_name, l.referrer_email, l.referrer_phone || "",
        l.status, (l.notes || "").replace(/\n/g, " "),
      ]),
    ];
    const cell = (c: unknown) => {
      let v = String(c ?? "");
      // Neutralize spreadsheet formulas planted in public form fields.
      if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
      return `"${v.replace(/"/g, '""')}"`;
    };
    const csv = rows.map(r => r.map(cell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `revvin-leads-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  if (leads.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-16 text-center">
        <Inbox className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
        <h2 className="text-lg font-semibold text-foreground">No leads yet</h2>
        <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">Share your referral link or QR code to start receiving leads. Check the Share Tools tab.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="inline-flex flex-wrap gap-1 rounded-lg border border-border p-1 text-xs">
          {[
            { id: "all", label: `All (${leads.length})` },
            { id: "new", label: `New (${statusCount("new")})` },
            { id: "contacted", label: `Contacted (${statusCount("contacted")})` },
            { id: "in_progress", label: `In progress (${statusCount("in_progress")})` },
            { id: "closed_won", label: `Closed won (${statusCount("closed_won")})` },
            { id: "closed_lost", label: `Closed lost (${statusCount("closed_lost")})` },
          ].map((f) => (
            <Button
              variant="ghost" size="sm"
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`h-11 px-2.5 py-1 rounded-md transition md:h-auto ${statusFilter === f.id ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:text-foreground"}`}
            >
              {f.label}
            </Button>
          ))}
        </div>
        <Button variant="outline" size="sm" className="h-11 md:h-9" onClick={exportCsv}><Download className="mr-2 h-3.5 w-3.5" /> Export CSV</Button>
      </div>
      <div className="md:rounded-xl md:border md:border-border md:bg-card md:overflow-hidden">
        <div className="md:overflow-x-auto">
          <table className="block w-full text-sm md:table md:min-w-[600px]">
            <thead className="hidden bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground md:table-header-group">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Date</th>
                <th className="text-left px-4 py-3 font-medium">Lead</th>
                <th className="text-left px-4 py-3 font-medium">Referrer</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="block space-y-3 md:table-row-group md:space-y-0">
              {filteredLeads.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">No leads match this filter.</td></tr>
              )}
              {filteredLeads.map((l) => {
                const age = Date.now() - new Date(l.created_at).getTime();
                const isStaleNew = l.status === "new" && age > STALE_MS;
                return (
                <React.Fragment key={l.id}>
                  <tr className="grid min-w-0 grid-cols-1 rounded-lg border border-border bg-card p-4 md:table-row md:rounded-none md:border-0 md:border-t md:p-0 md:hover:bg-muted/30">
                    <td className="order-3 block min-w-0 break-words py-2 text-xs md:table-cell md:px-4 md:py-3 md:text-sm md:whitespace-nowrap">
                      <div className="text-muted-foreground">{new Date(l.created_at).toLocaleDateString()}</div>
                      {l.status === "new" && (
                        <TooltipProvider delayDuration={100}>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                isStaleNew
                                  ? "bg-destructive/10 text-destructive"
                                  : "bg-muted text-muted-foreground"
                              }`}>
                                <Clock className="h-2.5 w-2.5" />
                                {ageLabel(l.created_at)}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              Fast responses close more referral jobs. Reach out soon.
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                      <div className="mt-3 text-sm md:hidden"><span className="text-muted-foreground">What they need:</span> {l.lead_need}</div>
                    </td>
                    <td className="order-1 block min-w-0 break-words py-2 md:table-cell md:px-4 md:py-3"><div className="font-medium text-foreground">{l.lead_name}</div><div className="text-xs text-muted-foreground">{l.lead_phone}</div></td>
                    <td className="order-2 block min-w-0 break-words py-2 md:table-cell md:px-4 md:py-3"><span className="text-xs text-muted-foreground md:hidden">Referrer</span><div className="text-foreground">{l.referrer_name}</div>{l.referrer_id && teamById[l.referrer_id] && <div className="text-xs font-semibold text-forest" data-testid="lead-team-credit">{teamCredit(teamById[l.referrer_id])}</div>}<div className="text-xs text-muted-foreground">{l.referrer_email}</div></td>
                    <td className="order-4 block py-2 md:table-cell md:px-4 md:py-3">
                      <Select value={l.status} onValueChange={(v) => updateStatus(l.id, v)}>
                        <SelectTrigger aria-label={`Status for ${l.lead_name}`} className="h-11 w-full text-xs md:h-8 md:w-36"><SelectValue /></SelectTrigger>
                        <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>)}</SelectContent>
                      </Select>
                    </td>
                    <td className="order-5 block py-2 md:table-cell md:px-4 md:py-3 md:text-right">
                      <div className="grid grid-cols-1 gap-2 [&_a]:h-11 [&_a]:w-full [&_button]:min-h-11 md:flex md:items-center md:justify-end md:gap-1 md:[&_a]:h-9 md:[&_a]:w-auto md:[&_button]:min-h-0">
                        {l.status === "new" && l.lead_phone && (
                          <>
                            <Button size="sm" asChild>
                              <a href={smsHref(l)}>
                                <MessageSquare className="mr-1.5 h-3.5 w-3.5" /> Text them now
                              </a>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                              <a href={telHref(l)}>
                                <Phone className="mr-1.5 h-3.5 w-3.5" /> Call now
                              </a>
                            </Button>
                          </>
                        )}
                        {l.status_token && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              const url = `${window.location.origin}/r/status/${l.status_token}`;
                              void copyText(url).then((ok) =>
                                toast(
                                  ok
                                    ? { title: "Status link copied", description: "Share with your referrer so they can check progress." }
                                    : { title: "Could not copy the link", description: "Select the link and copy it manually.", variant: "destructive" as const }
                                )
                              );
                            }}
                          >
                            <Copy className="mr-1.5 h-3.5 w-3.5" /> Status link
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={() => setExpanded(expanded === l.id ? null : l.id)}>{expanded === l.id ? "Hide" : "Details"}</Button>
                      </div>
                    </td>
                  </tr>
                  {jobValuePrompts[l.id] !== undefined && (
                    <tr className="block rounded-lg border border-border bg-muted/20 md:table-row md:rounded-none md:border-0 md:border-t">
                      <td colSpan={5} className="block min-w-0 break-words px-4 py-3 md:table-cell">
                        <form className="flex flex-wrap items-center gap-2 [&_button]:min-h-11 [&_input]:h-11 md:[&_button]:min-h-0 md:[&_input]:h-9" onSubmit={(event) => { event.preventDefault(); void saveDealValue(l.id, jobValuePrompts[l.id]); }}>
                          <Label htmlFor={`job-value-${l.id}`}>What was this job worth? (optional)</Label>
                          <span className="text-muted-foreground">$</span>
                          <Input id={`job-value-${l.id}`} type="number" min="0" step="0.01" inputMode="decimal" className="h-9 w-36"
                            value={jobValuePrompts[l.id]} onChange={(event) => setJobValuePrompts((current) => ({ ...current, [l.id]: event.target.value }))} />
                          <Button size="sm" type="submit">Save</Button>
                          <Button size="sm" variant="ghost" type="button" onClick={() => setJobValuePrompts((current) => { const next = { ...current }; delete next[l.id]; return next; })}>Skip</Button>
                        </form>
                      </td>
                    </tr>
                  )}
                  {expanded === l.id && (
                    <tr className="block rounded-lg border border-border bg-muted/20 md:table-row md:rounded-none md:border-0 md:border-t">
                      <td colSpan={5} className="block min-w-0 break-words px-4 py-5 md:table-cell">
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-2 text-sm">
                            <div><span className="text-muted-foreground">Lead email:</span> {l.lead_email || "·"}</div>
                            <div><span className="text-muted-foreground">What they need:</span> {l.lead_need}</div>
                            <div><span className="text-muted-foreground">Referrer phone:</span> {l.referrer_phone || "·"}</div>
                            <div><span className="text-muted-foreground">Relationship:</span> {l.relationship_to_lead || "·"}</div>
                            {l.status === "closed_won" && (
                              <div className="pt-2">
                                <Label className="text-xs">Job value (optional)</Label>
                                <div className="mt-1.5 flex items-center gap-2">
                                  <span className="text-sm text-muted-foreground">$</span>
                                  <Input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    inputMode="decimal"
                                    defaultValue={l.deal_value ?? ""}
                                    placeholder="0"
                                    className="h-11 max-w-[160px] md:h-9"
                                    onBlur={(e) => {
                                      const v = e.target.value;
                                      const current = l.deal_value == null ? "" : String(l.deal_value);
                                      if (v !== current) saveDealValue(l.id, v);
                                    }}
                                  />
                                </div>
                                <p className="mt-1 text-xs text-muted-foreground">Used only to show your ROI. Never shared.</p>
                              </div>
                            )}
                          </div>
                          <div>
                            <Label className="text-xs">Notes</Label>
                            <Textarea
                              className="mt-1.5"
                              defaultValue={l.notes || ""}
                              onChange={(e) => setEditingNotes((p) => ({ ...p, [l.id]: e.target.value }))}
                              rows={3}
                            />
                            <Button size="sm" className="mt-2 h-11 md:h-9" onClick={() => saveNotes(l.id)}>Save notes</Button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============= MARKETPLACE REFERRALS TAB =============
const MarketplaceReferralsTab = ({ referrals, reload }: { referrals: MarketplaceReferral[]; reload: () => void }) => {
  const { toast } = useToast();
  const [expanded, setExpanded] = useState<string | null>(null);

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("referrals").update({ status }).eq("id", id);
    if (error) reportFailure(status === "won" ? "closed_won" : "lead_status", { error });
    if (error) toast({ title: "Update failed", description: friendlyError(error), variant: "destructive" });
    else {
      if (status === "won") {
        // A failed notification is not a failed status change, but the business
        // must not be left assuming the referrer was told when they were not.
        supabase.functions
          .invoke("notify-deal-closed", { body: { referral_id: id } })
          .catch((e) => {
            console.error("[dashboard] notify-deal-closed failed", e);
            toast({
              title: "Marked won, but the email did not send",
              description: "The status is saved. Reach out to your referrer directly so they know.",
            });
          });
      }
      reload();
    }
  };

  const markAsPaid = async (id: string) => {
    const { error } = await supabase
      .from("referrals")
      .update({ payment_status: "paid", payment_marked_at: new Date().toISOString() } as never)
      .eq("id", id);
    if (error) reportFailure("reward_paid", { error });
    if (error) toast({ title: "Update failed", description: friendlyError(error), variant: "destructive" });
    else { toast({ title: "Marked as paid" }); reload(); }
  };

  const saveDealValue = async (id: string, raw: string, current: number | null | undefined) => {
    const v = raw.trim() === "" ? null : Number(raw.replace(/[^0-9.]/g, ""));
    if (v !== null && (Number.isNaN(v) || v < 0)) {
      toast({ title: "Enter a valid amount", variant: "destructive" });
      return;
    }
    if ((v ?? null) === (current ?? null)) return;
    const { error } = await supabase.from("referrals").update({ deal_value: v } as never).eq("id", id);
    if (error) toast({ title: "Save failed", description: friendlyError(error), variant: "destructive" });
    else { toast({ title: "Deal value saved" }); reload(); }
  };

  if (referrals.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-16 text-center">
        <Inbox className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
        <h2 className="text-lg font-semibold text-foreground">No marketplace referrals yet</h2>
        <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">Referrals submitted through public offers on the Revvin marketplace will appear here.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Date</th>
              <th className="text-left px-4 py-3 font-medium">Customer</th>
              <th className="text-left px-4 py-3 font-medium">Offer</th>
              <th className="text-left px-4 py-3 font-medium">Status</th>
              <th className="text-left px-4 py-3 font-medium">Payment</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {referrals.map((r) => (
              <React.Fragment key={r.id}>
                <tr className="border-t border-border hover:bg-muted/30">
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{new Date(r.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">{r.customer_name}</div>
                    <div className="text-xs text-muted-foreground">{r.customer_phone || r.customer_email || "·"}</div>
                  </td>
                  <td className="px-4 py-3 text-foreground">{r.offers?.title ?? "·"}</td>
                  <td className="px-4 py-3">
                    <Select value={r.status} onValueChange={(v) => updateStatus(r.id, v)}>
                      <SelectTrigger className="h-8 w-32 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>{REFERRAL_STATUSES.map((s) => <SelectItem key={s} value={s}>{REFERRAL_STATUS_LABEL[s]}</SelectItem>)}</SelectContent>
                    </Select>
                  </td>
                  <td className="px-4 py-3">
                    {r.status === "won" ? (
                      r.payment_status === "paid" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                          <Check className="h-3 w-3" /> Paid
                        </span>
                      ) : r.payment_status === "flagged_unpaid" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs text-destructive">
                          <AlertCircle className="h-3 w-3" /> Flagged unpaid
                        </span>
                      ) : (
                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => markAsPaid(r.id)}>
                          Mark as paid {r.payout_amount ? `($${r.payout_amount})` : ""}
                        </Button>
                      )
                    ) : (
                      <span className="text-xs text-muted-foreground">,</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="ghost" size="sm" onClick={() => setExpanded(expanded === r.id ? null : r.id)}>{expanded === r.id ? "Hide" : "Details"}</Button>
                  </td>
                </tr>
                {expanded === r.id && (
                  <tr className="border-t border-border bg-muted/20">
                    <td colSpan={6} className="px-4 py-5">
                      <div className="grid gap-4 md:grid-cols-2 text-sm">
                        <div className="space-y-2">
                          <div><span className="text-muted-foreground">Customer email:</span> {r.customer_email || "·"}</div>
                          <div><span className="text-muted-foreground">Customer phone:</span> {r.customer_phone || "·"}</div>
                          <div><span className="text-muted-foreground">Payout owed:</span> {r.payout_amount ? `$${r.payout_amount}` : "·"}</div>
                          {r.status === "won" && (
                            <div className="pt-2">
                              <Label className="text-xs">Deal value (optional)</Label>
                              <div className="mt-1.5 flex items-center gap-2">
                                <span className="text-sm text-muted-foreground">$</span>
                                <Input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  inputMode="decimal"
                                  defaultValue={r.deal_value ?? ""}
                                  placeholder="0"
                                  className="h-9 max-w-[160px]"
                                  onBlur={(e) => saveDealValue(r.id, e.target.value, r.deal_value)}
                                />
                              </div>
                              <p className="mt-1 text-xs text-muted-foreground">Powers your monthly Revvin ROI recap.</p>
                            </div>
                          )}
                        </div>
                        <div>
                          <Label className="text-xs">Notes from referrer</Label>
                          <p className="mt-1.5 text-foreground">{r.notes || "·"}</p>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============= PAGE TAB =============
const PageTab = ({ biz, publicUrl, isLive, onUpdate, onShared }: { biz: Business; publicUrl: string; isLive: boolean; onUpdate: () => void; onShared: () => void }) => {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [reviewUrl, setReviewUrl] = useState(biz.google_review_url ?? "");
  const [savingReview, setSavingReview] = useState(false);
  const copy = async () => {
    onShared();
    const ok = await copyText(publicUrl);
    if (!ok) {
      toast({ title: "Could not copy the link", description: "Select the link and copy it manually.", variant: "destructive" });
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const saveReviewUrl = async () => {
    const value = reviewUrl.trim();
    if (value && !/^https?:\/\//i.test(value)) {
      toast({ title: "Add the full link", description: "It should start with https://", variant: "destructive" });
      return;
    }
    setSavingReview(true);
    const { error } = await supabase
      .from("businesses")
      .update({ google_review_url: value || null })
      .eq("id", biz.id);
    setSavingReview(false);
    if (error) {
      toast({ title: "Could not save", description: friendlyError(error), variant: "destructive" });
      return;
    }
    toast({ title: "Review link saved" });
    onUpdate();
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-6">
        <h3 className="text-sm font-semibold text-foreground mb-3">Your public referral page</h3>
        {isLive ? (
          <>
            <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm font-mono text-foreground break-all">{publicUrl}</div>
            <div className="mt-3 flex gap-2">
              <Button variant="outline" size="sm" onClick={copy}>{copied ? <><Check className="mr-2 h-3.5 w-3.5" /> Copied</> : <><Copy className="mr-2 h-3.5 w-3.5" /> Copy link</>}</Button>
              <Button variant="outline" size="sm" asChild><a href={publicUrl} target="_blank" rel="noopener noreferrer">Open <ExternalLink className="ml-2 h-3.5 w-3.5" /></a></Button>
            </div>
          </>
        ) : (
          <PublishPrompt surface="share_tools" onPublished={onUpdate} note={PUBLISH_COPY.shareBody} />
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card p-6">
        <h3 className="text-sm font-semibold text-foreground mb-3">Edit your page</h3>
        <p className="text-sm text-muted-foreground mb-4">Change your name, trade, city or reward.</p>
        <Button variant="outline" asChild><Link to="/welcome">Edit basics</Link></Button>
      </div>

      <div className="md:col-span-2">
        <FinishPageCard biz={finishBiz(biz)} onSaved={onUpdate} title="Page details" />
      </div>

      <div className="md:col-span-2 rounded-2xl border border-border bg-card p-6">
        <h3 className="text-sm font-semibold text-foreground mb-1">Google review link</h3>
        <p className="text-sm text-muted-foreground mb-3">
          Needed before you can send review requests from the Job done tab. In your Google Business Profile,
          open the Read reviews card and choose Get more reviews. Google gives you a short link ending in
          g.page or maps.app.goo.gl. Paste that here. Every customer you ask gets this exact link.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            className="max-w-md"
            placeholder="https://g.page/r/..."
            value={reviewUrl}
            onChange={(e) => setReviewUrl(e.target.value)}
          />
          <Button variant="outline" size="sm" onClick={saveReviewUrl} disabled={savingReview}>
            {savingReview ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
            Save
          </Button>
        </div>
      </div>

      <div className="md:col-span-2 rounded-2xl border border-border bg-card p-6">
        <h3 className="text-sm font-semibold text-foreground mb-4">Preview</h3>
        <div className="rounded-xl border border-border bg-muted/30 p-6">
          <div className="flex items-center gap-3">
            {biz.logo_url ? <img src={biz.logo_url} className="h-12 w-12 rounded-xl object-cover border border-border" alt="" /> : <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-semibold">{biz.name.charAt(0)}</div>}
            <div>
              <p className="font-semibold text-foreground">{biz.name}</p>
              <p className="text-xs text-muted-foreground">{biz.description}</p>
            </div>
          </div>
          {biz.offer_amount && (
            <div className="mt-4 rounded-lg bg-primary/5 border border-primary/20 p-3">
              <p className="text-sm font-semibold text-foreground">Refer a customer, earn {biz.offer_amount}</p>
              {biz.offer_trigger && <p className="text-xs text-muted-foreground">{biz.offer_trigger}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============= SHARE TAB =============
const ShareTab = ({ biz, publicUrl, isLive, onPublished, onQrDownloaded, onShared }: { biz: Business; publicUrl: string; isLive: boolean; onPublished: () => void; onQrDownloaded: () => void | Promise<void>; onShared: () => void }) => {
  const qrRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => { track("share_tools_viewed"); }, []);

  useEffect(() => {
    if (!isLive || !qrRef.current) return;
    const qr = new QRCodeStyling({
      width: 240, height: 240, data: publicUrl,
      dotsOptions: { color: "#0F172A", type: "rounded" },
      cornersSquareOptions: { color: "#15803D", type: "extra-rounded" },
      cornersDotOptions: { color: "#15803D", type: "dot" },
      backgroundOptions: { color: "#ffffff" },
      qrOptions: { errorCorrectionLevel: "H" },
    });
    qrRef.current.innerHTML = "";
    qr.append(qrRef.current);
  }, [publicUrl, isLive]);

  const download = async (ext: "png" | "svg") => {
    const hq = new QRCodeStyling({
      width: 1024, height: 1024, data: publicUrl,
      dotsOptions: { color: "#0F172A", type: "rounded" },
      cornersSquareOptions: { color: "#15803D", type: "extra-rounded" },
      cornersDotOptions: { color: "#15803D", type: "dot" },
      backgroundOptions: { color: "#ffffff" },
      qrOptions: { errorCorrectionLevel: "H" },
    });
    try {
      await hq.download({ name: `${biz.slug}-qr`, extension: ext });
    } catch {
      toast({ title: "Download failed", description: "Try again, or use Print / PDF.", variant: "destructive" });
      return;
    }
    // Only a completed download counts as the step being done.
    await onQrDownloaded();
  };

  const printPdf = () => {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/png");
    const w = window.open("", "_blank");
    if (!w) return;
    const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    const safeName = esc(biz.name);
    const safeReward = esc(biz.offer_amount || "");
    const safeUrl = esc(publicUrl);
    w.document.write(`<html><head><title>${safeName}, Referral QR</title><style>body{margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:system-ui,sans-serif;text-align:center}img{width:400px;height:400px}h1{font-size:24px;margin:24px 0 8px}p{color:#64748b;font-size:14px}@media print{body{padding:0}}</style></head><body><h1>${safeName}</h1><p>Refer a customer, earn ${safeReward}</p><img src="${dataUrl}" /><p style="margin-top:16px;font-size:12px;word-break:break-all">${safeUrl}</p><script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
    void onQrDownloaded();
  };

  const emailTemplate = `Hey [name], we've launched a referral program. If you know someone who could use our services, send them through this link: ${publicUrl}`;
  const smsTemplate = `Hey, quick favor: if you know anyone who needs ${biz.category || "our services"}, send them here: ${publicUrl}`;

  const copy = async (value: string, label: string) => {
    onShared();
    const ok = await copyText(value);
    toast(
      ok
        ? { title: `${label} copied` }
        : { title: "Could not copy automatically", description: "Select the value and copy it manually.", variant: "destructive" as const }
    );
  };

  // A QR code or link for a page nobody can load is worse than nothing, so
  // every share action is replaced by the publish prompt until it is live.
  if (!isLive) {
    return <PublishPrompt surface="share_tools" onPublished={onPublished} note={PUBLISH_COPY.shareBody} />;
  }

  return (
    <>
    <div className="grid gap-6 md:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-6">
        <h3 className="text-sm font-semibold text-foreground mb-4">QR code</h3>
        <div className="flex justify-center mb-4" ref={qrRef} />
        <div className="flex gap-2 flex-wrap justify-center">
          <Button variant="outline" size="sm" onClick={() => download("png")}><Download className="mr-2 h-3.5 w-3.5" /> PNG</Button>
          <Button variant="outline" size="sm" onClick={() => download("svg")}><Download className="mr-2 h-3.5 w-3.5" /> SVG</Button>
          <Button variant="outline" size="sm" onClick={printPdf}>Print / PDF</Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-2">Referral link</h3>
          <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm font-mono break-all">{publicUrl}</div>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => copy(publicUrl, "Link")}><Copy className="mr-2 h-3.5 w-3.5" /> Copy</Button>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-2">Email template</h3>
          <Textarea readOnly value={emailTemplate} rows={3} className="text-xs" />
          <Button size="sm" variant="outline" className="mt-2" onClick={() => copy(emailTemplate, "Email")}><Copy className="mr-2 h-3.5 w-3.5" /> Copy</Button>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-2">SMS template</h3>
          <Textarea readOnly value={smsTemplate} rows={2} className="text-xs" />
          <Button size="sm" variant="outline" className="mt-2" onClick={() => copy(smsTemplate, "SMS")}><Copy className="mr-2 h-3.5 w-3.5" /> Copy</Button>
        </div>
      </div>

      <div className="md:col-span-2">
        <PrintPack
          biz={{
            name: biz.name,
            slug: biz.slug,
            logo_url: biz.logo_url,
            brand_color: biz.brand_color,
            headline: biz.headline,
            offer_amount: biz.offer_amount,
            offer_trigger: biz.offer_trigger,
            offer_fine_print: biz.offer_fine_print,
            phone: biz.phone,
          }}
          publicUrl={publicUrl}
          businessId={biz.id}
          onDownloaded={onQrDownloaded}
        />
      </div>
    </div>
    </>
  );
};

// ============= ACCOUNT TAB =============
const AccountTab = ({ biz, onUpdate, billingOnly = false }: { biz: Business; onUpdate: () => void; billingOnly?: boolean }) => {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [notifs, setNotifs] = useState({
    email: true,
    sms: false,
    email_on_new_lead: true,
    email_on_closed_deal: true,
    notification_email: biz.business_email || "",
    notification_phone: biz.phone || "",
  });
  const [marketplaceListed, setMarketplaceListed] = useState<boolean>(biz.marketplace_listed ?? true);
  const [savingMarketplace, setSavingMarketplace] = useState(false);
  const [showOnEarn, setShowOnEarn] = useState<boolean>(biz.show_on_earn ?? true);
  const [savingEarn, setSavingEarn] = useState(false);
  const toggleEarn = async (next: boolean) => {
    setShowOnEarn(next);
    setSavingEarn(true);
    const { error } = await supabase.from("businesses").update({ show_on_earn: next } as never).eq("id", biz.id);
    setSavingEarn(false);
    if (error) {
      setShowOnEarn(!next);
      toast({ title: "Could not update", description: friendlyError(error), variant: "destructive" });
    } else { toast({ title: next ? "Shown on Earn" : "Hidden from Earn" }); onUpdate(); }
  };
  const saleLive = useSale(true);
  const [billingPlan, setBillingPlan] = useBillingPlan(saleLive, true);
  const prices = priceTextForSale(saleLive);


  const toggleMarketplace = async (next: boolean) => {
    setMarketplaceListed(next);
    setSavingMarketplace(true);
    const { error } = await supabase
      .from("businesses")
      .update({ marketplace_listed: next } as never)
      .eq("id", biz.id);
    setSavingMarketplace(false);
    if (error) {
      setMarketplaceListed(!next);
      toast({ title: "Could not update", description: friendlyError(error), variant: "destructive" });
    } else {
      toast({ title: next ? "Listed on marketplace" : "Removed from marketplace" });
      onUpdate();
    }
  };

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("notification_settings").select("*").eq("business_id", biz.id).limit(1);
      const n = data?.[0];
      if (n) setNotifs({
        email: n.email_notifications_enabled,
        sms: n.sms_notifications_enabled,
        email_on_new_lead: (n as any).email_on_new_lead ?? true,
        email_on_closed_deal: (n as any).email_on_closed_deal ?? true,
        notification_email: n.notification_email || biz.business_email || "",
        notification_phone: n.notification_phone || biz.phone || "",
      });
    })();
  }, [biz.id]);

  const saveNotifs = async () => {
    setBusy(true);
    const { error } = await supabase.from("notification_settings").upsert({
      business_id: biz.id,
      email_notifications_enabled: notifs.email,
      email_on_new_lead: notifs.email_on_new_lead,
      email_on_closed_deal: notifs.email_on_closed_deal,
      notification_email: notifs.notification_email,
    } as never, { onConflict: "business_id" });
    setBusy(false);
    if (error) toast({ title: "Save failed", description: friendlyError(error), variant: "destructive" });
    else toast({ title: "Saved" });
  };

  const openPortal = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("customer-portal");
    setBusy(false);
    if (error || !data?.url) { toast({ title: "Could not open billing portal", description: friendlyError(error), variant: "destructive" }); return; }
    window.open(data.url, "_blank");
  };

  // Reads the provider status for this owner and refreshes the card from it.
  const refreshStatus = async () => {
    setBusy(true);
    const { error } = await supabase.functions.invoke("check-subscription");
    setBusy(false);
    if (error) { toast({ title: "Could not refresh billing status", description: friendlyError(error), variant: "destructive" }); return; }
    onUpdate();
    toast({ title: "Billing status up to date" });
  };

  const startSubscription = async () => {
    track("go_live_clicked");
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("create-business-checkout", {
      body: { includeLaunchPackage: false, plan: billingPlan, price_version: CHECKOUT_PRICE_VERSION },
    });
    setBusy(false);
    if (error || !data?.url) {
      const parsed = await friendlyInvokeError(error);
      if (parsed.alreadySubscribed) {
        // Stripe knows about a live subscription our cached status missed.
        // Reload the business row so the CTA flips to Manage billing.
        toast({ title: "You are already on Revvin Pro", description: parsed.message });
        onUpdate();
        return;
      }
      toast({ title: "Could not start checkout", description: parsed.message, variant: "destructive" });
      reportFailure("checkout", { error: error ?? { code: "missing_checkout_url", message: "No checkout URL returned" }, business_id: biz.id });
      return;
    }
    track("checkout_redirected");
    window.location.href = data.url;
  };

  const hasSubscription = !!biz.subscription_status && !["none", "canceled"].includes(biz.subscription_status);

  const periodEnd = biz.current_period_end ? new Date(biz.current_period_end).toLocaleDateString() : null;

  // A monthly renewal is never more than ~31 days out, so a period end further
  // away than 45 days means the subscription is on the annual price.
  const onAnnual = (() => {
    if (!hasSubscription || !biz.current_period_end) return false;
    const days = (new Date(biz.current_period_end).getTime() - Date.now()) / 86_400_000;
    return days > 45;
  })();

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {!billingOnly && <><div className="rounded-2xl border border-border bg-card p-6 md:col-span-2">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground">Marketplace Listing</h3>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${marketplaceListed ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                {marketplaceListed ? "On" : "Off"}
              </span>
            </div>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted-foreground">
              When <span className="font-semibold text-foreground">ON</span>, your offer appears on the public Revvin.co marketplace where outside referrers can discover and submit referrals.
              When <span className="font-semibold text-foreground">OFF</span>, your referral page is only accessible to people you share it with directly.
            </p>
          </div>
          <Switch checked={marketplaceListed} onCheckedChange={toggleMarketplace} disabled={savingMarketplace} />
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground">Show my offer on Earn</h3>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted-foreground">
              {isRestrictedCategory(biz.category)
                ? "Not available for your industry"
                : "As Earn opens city by city, locals who earn rewards for referrals will be able to find your page and get their own link to it."}
            </p>
          </div>
          {!isRestrictedCategory(biz.category) && (
            <Switch aria-label="Show my offer on Earn" checked={showOnEarn} onCheckedChange={toggleEarn} disabled={savingEarn} />
          )}
        </div>
      </div>

      </>}
      <div id="billing" className="scroll-mt-20 rounded-2xl border border-border bg-card p-6">
        <h3 className="text-sm font-semibold text-foreground mb-1">Subscription</h3>
        <p className="text-xs text-muted-foreground mb-4">
          {hasSubscription
            ? onAnnual
              ? `Pro · ${PRICE_TEXT.annualPerYear} USD, billed once a year · cancel anytime.`
              : `Pro · ${PRICE_TEXT.monthlyPerMonth} USD, billed monthly · cancel anytime.`
            : `Pro · ${prices.monthlyPerMonth} USD, or ${prices.annualPerYear} billed once · cancel anytime.`}
        </p>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Status</span><span className="text-foreground font-medium capitalize">{biz.subscription_status || "·"}</span></div>
          {hasSubscription && (
            <div className="flex justify-between"><span className="text-muted-foreground">Plan</span><span className="text-foreground font-medium">{onAnnual ? "Annual" : "Monthly"}</span></div>
          )}
          {periodEnd && <div className="flex justify-between"><span className="text-muted-foreground">Next billing</span><span className="text-foreground">{periodEnd}</span></div>}
          <div className="flex justify-between">
            <span className="text-muted-foreground">Done-for-you launch</span>
            {biz.launch_package_status && biz.launch_package_status !== "none" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                <Check className="h-3 w-3" /> {biz.launch_package_status === "purchased" ? "Purchased" : biz.launch_package_status.replace(/_/g, " ")}
              </span>
            ) : (
              <span className="text-muted-foreground">Not added</span>
            )}
          </div>
        </div>
        {biz.launch_package_status && biz.launch_package_status !== "none" && (
          <p className="mt-3 rounded-md bg-surface-warm p-2.5 text-[11px] leading-snug text-muted-foreground">
            $297 done-for-you launch recorded. Our team will reach out within 1 business day to schedule your onboarding call.
          </p>
        )}
        {hasSubscription ? (
          <>
            <Button variant="outline" className="mt-4 w-full" onClick={openPortal} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Manage billing"}</Button>
            {!onAnnual && (
              <div className="mt-3 rounded-lg border border-border bg-surface-warm p-3">
                <p className="text-xs leading-snug text-foreground">
                  <span className="font-semibold">Switch to annual and save {PRICE_TEXT.saving}.</span>{" "}
                  {PRICE_TEXT.annualPerYear} USD instead of {PRICE_TEXT.annualListPrice} over twelve months, {PRICE_TEXT.discount} off, which is {PRICE_TEXT.effectiveMonthly}.
                </p>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{ANNUAL_TERMS_COPY}</p>
                <Button variant="outline" size="sm" className="mt-3 w-full" onClick={openPortal} disabled={busy}>
                  Switch to annual in billing portal
                </Button>
              </div>
            )}
          </>
        ) : (
          <>
            <PlanPicker plan={billingPlan} onChange={setBillingPlan} saleLive={saleLive} className="mt-4" />
            <Button className="mt-3 w-full" onClick={startSubscription} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : `Start subscription · ${billingPlan === "annual" ? prices.annualPerYear : prices.monthlyPerMonth}`}
            </Button>
          </>
        )}
        <button
          type="button"
          onClick={refreshStatus}
          disabled={busy}
          className="mt-3 w-full text-center text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground disabled:opacity-60"
        >
          Refresh subscription status
        </button>
      </div>

      <BillingHistoryCard />



      {!billingOnly && <div className="rounded-2xl border border-border bg-card p-6">
        <h3 className="text-sm font-semibold text-foreground mb-4">Lead notifications</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between"><Label className="text-sm">Email notifications</Label><Switch checked={notifs.email} onCheckedChange={(v) => setNotifs((p) => ({ ...p, email: v }))} /></div>
          <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-foreground">Email me when a new lead arrives</p>
                <p className="text-xs text-muted-foreground">Instant alert with lead details and a link to the dashboard.</p>
              </div>
              <Switch
                disabled={!notifs.email}
                checked={notifs.email_on_new_lead}
                onCheckedChange={(v) => setNotifs((p) => ({ ...p, email_on_new_lead: v }))}
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-foreground">Email me when a deal closes</p>
                <p className="text-xs text-muted-foreground">Short congrats note when you mark a referral closed or won.</p>
              </div>
              <Switch
                disabled={!notifs.email}
                checked={notifs.email_on_closed_deal}
                onCheckedChange={(v) => setNotifs((p) => ({ ...p, email_on_closed_deal: v }))}
              />
            </div>
          </div>
          <div><Label className="text-xs">Notification email</Label><Input type="email" value={notifs.notification_email} onChange={(e) => setNotifs((p) => ({ ...p, notification_email: e.target.value }))} className="mt-1.5" /></div>
          <Button onClick={saveNotifs} disabled={busy} className="w-full">Save</Button>
        </div>
      </div>}
    </div>
  );
};

export default BusinessDashboard;