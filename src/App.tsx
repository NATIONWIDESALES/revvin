import { Suspense, type ComponentType, type ReactNode } from "react";
import { lazyWithChunkRecovery as lazy } from "@/lib/chunkRecovery";
import ErrorBoundary from "@/components/ErrorBoundary";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { CountryProvider } from "@/contexts/CountryContext";
import Layout from "@/components/Layout";
import ProtectedRoute from "@/components/ProtectedRoute";
import FrameGuard from "@/components/FrameGuard";
import Analytics from "@/components/Analytics";
import MetaPixel from "@/components/MetaPixel";
import OpenAiPixel from "@/components/OpenAiPixel";
import GoogleAdsTag from "@/components/GoogleAdsTag";
import OrigamiVisitors from "@/components/OrigamiVisitors";
import PartnerCapture from "@/components/partners/PartnerCapture";

// Eager: the homepage is the most requested route and the LCP target, and
// NotFound is tiny. Everything else is route-split so a marketing visitor
// never downloads the dashboard, admin or map code.
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";

const Marketplace = lazy(() => import("./pages/Marketplace"));
const BusinessProfilePage = lazy(() => import("./pages/BusinessProfilePage"));
const ReviewPage = lazy(() => import("./pages/ReviewPage"));
const Start = lazy(() => import("./pages/Start"));
const OfferDetail = lazy(() => import("./pages/OfferDetail"));
const SavedOffers = lazy(() => import("./pages/SavedOffers"));
const HowItWorks = lazy(() => import("./pages/HowItWorks"));
const AskKit = lazy(() => import("./pages/AskKit"));
const About = lazy(() => import("./pages/About"));
const Earn = lazy(() => import("./pages/Earn"));
const Claim = lazy(() => import("./pages/Claim"));
const Me = lazy(() => import("./pages/Me"));
const Boost = lazy(() => import("./pages/Boost"));
const BusinessSite = lazy(() => import("./pages/BusinessSite"));
const TeamMemberPage = lazy(() => import("./pages/TeamMemberPage"));
const EarnMetro = lazy(() => import("./pages/EarnMetro"));
const ReferrerProfile = lazy(() => import("./pages/ReferrerProfile"));
const Auth = lazy(() => import("./pages/Auth"));
const Signup = lazy(() => import("./pages/Signup"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const DashboardRouter = lazy(() => import("./pages/dashboard/DashboardRouter"));
const CreateOffer = lazy(() => import("./pages/dashboard/CreateOffer"));
const EditOffer = lazy(() => import("./pages/dashboard/EditOffer"));
const ProfileEdit = lazy(() => import("./pages/dashboard/ProfileEdit"));
const AccountSettings = lazy(() => import("./pages/dashboard/AccountSettings"));
const InviteCustomers = lazy(() => import("./pages/dashboard/InviteCustomers"));
const Terms = lazy(() => import("./pages/Terms"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Pricing = lazy(() => import("./pages/Pricing"));
const PublicReferralPage = lazy(() => import("./pages/PublicReferralPage"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const Sample = lazy(() => import("./pages/Sample"));
const InviteLanding = lazy(() => import("./pages/InviteLanding"));
const ReferralStatus = lazy(() => import("./pages/ReferralStatus"));
const Feedback = lazy(() => import("./pages/Feedback"));
const PrintAssetPage = lazy(() => import("./pages/PrintAsset"));
const ZapierDocs = lazy(() => import("./pages/docs/Zapier"));
const IndustriesHub = lazy(() => import("./pages/IndustriesHub"));
const GuidePage = lazy(() => import("./pages/GuidePage"));
const ComparePage = lazy(() => import("./pages/ComparePage"));
const RoundupPage = lazy(() => import("./pages/ComparePage").then((m) => ({ default: m.RoundupPage })));
const GuidesHub = lazy(() => import("./pages/GuidesHub"));
const CompareHub = lazy(() => import("./pages/CompareHub"));
const IndustryLanding = lazy(() => import("./pages/IndustryLanding"));
const SuperAdminCRM = lazy(() => import("./pages/SuperAdminCRM"));
const AdminMfaGate = lazy(() => import("./components/admin/AdminMfaGate"));
const ConnectionHealth = lazy(() => import("./pages/ConnectionHealth"));
const ToolkitHub = lazy(() => import("./pages/tools/ToolkitHub"));
const ProgramGrader = lazy(() => import("./pages/tools/ProgramGrader"));
const RewardCalculator = lazy(() => import("./pages/tools/RewardCalculator"));
const MessageGenerator = lazy(() => import("./pages/tools/MessageGenerator"));
const Partners = lazy(() => import("./pages/partners/Partners"));
const PartnerTerms = lazy(() => import("./pages/partners/PartnerTerms"));
const PartnerDashboard = lazy(() => import("./pages/partners/PartnerDashboard"));
const ProspectPreview = lazy(() => import("./pages/ProspectPreview"));
const ClarityLoader = lazy(() => import("./components/ClarityLoader"));

// Deliberately quiet: same background as every page, fixed viewport height, no
// text or skeleton, so a route chunk arriving does not shift layout or flash.
import UpdateToast from "@/components/pwa/UpdateToast";

const RouteFallback = () => (
  <div className="min-h-screen bg-background" aria-busy="true" />
);

const queryClient = new QueryClient();


type RouterComponent = ComponentType<{ children?: ReactNode; location?: string }>;

/**
 * The browser uses BrowserRouter. The build-time prerender passes a
 * StaticRouter with the page's path, so the same tree renders to HTML.
 */
const App = ({ Router = BrowserRouter as RouterComponent, location }: { Router?: RouterComponent; location?: string } = {}) => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <Router {...(location ? { location } : {})}>
          <AuthProvider>
            <CountryProvider>
              <Analytics />
              <MetaPixel />
              <OpenAiPixel />
              <GoogleAdsTag />
              <OrigamiVisitors />
              <PartnerCapture />
              <Suspense fallback={null}><ClarityLoader /></Suspense>
              <UpdateToast />

              <FrameGuard><Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/auth" element={<Auth />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/start" element={<Start />} />
                <Route path="/start/:trade" element={<Start />} />
                <Route path="/login" element={<Auth />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/i/:code" element={<InviteLanding />} />
                <Route path="/preview/:code" element={<ProspectPreview />} />
                <Route path="/__sa" element={<AdminMfaGate><SuperAdminCRM /></AdminMfaGate>} />
                <Route path="/__health" element={<ConnectionHealth />} />
                <Route path="/site/:slug" element={<BusinessSite />} />
                <Route element={<Layout />}>
                  <Route path="/" element={<Index />} />
                  <Route path="/browse" element={<Marketplace />} />
                  <Route path="/marketplace" element={<Marketplace />} />
                  <Route path="/b/:slug" element={<BusinessProfilePage />} />
                  <Route path="/review/:token" element={<ReviewPage />} />
                  <Route path="/saved" element={<SavedOffers />} />
                  <Route path="/offer/:businessSlug/:id" element={<OfferDetail />} />
                  <Route path="/offer/:id" element={<OfferDetail />} />
                  <Route path="/r/:slug" element={<PublicReferralPage />} />
                  <Route path="/r/status/:token" element={<ReferralStatus />} />
                  <Route path="/feedback/:token" element={<Feedback />} />
                  <Route path="/print/:asset" element={<PrintAssetPage />} />
                  <Route path="/docs/zapier" element={<ZapierDocs />} />
                  <Route path="/welcome" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
                  <Route path="/how-it-works" element={<HowItWorks />} />
                  <Route path="/sample" element={<Sample />} />
                  <Route path="/pricing" element={<Pricing />} />
                  <Route path="/trust" element={<Navigate to="/about" replace />} />
                  <Route path="/for-businesses" element={<Navigate to="/" replace />} />
                  <Route path="/for-referrers" element={<Navigate to="/earn" replace />} />
                  <Route path="/ask-kit" element={<AskKit />} />
                  <Route path="/tools" element={<ToolkitHub />} />
                  <Route path="/tools/referral-program-grader" element={<ProgramGrader />} />
                  <Route path="/tools/referral-reward-calculator" element={<RewardCalculator />} />
                  <Route path="/tools/referral-message-generator" element={<MessageGenerator />} />
                  <Route path="/guides" element={<GuidesHub />} />
                  <Route path="/guides/best-referral-software-for-contractors-2026" element={<RoundupPage />} />
                  <Route path="/guides/:slug" element={<GuidePage />} />
                  <Route path="/compare" element={<CompareHub />} />
                  <Route path="/compare/:slug" element={<ComparePage />} />
                  <Route path="/referral-programs" element={<IndustriesHub />} />
                  <Route path="/referral-program/:industry" element={<IndustryLanding />} />
                  <Route path="/about-revvin-llm" element={<Navigate to="/about" replace />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/claim" element={<Claim />} />
                  <Route path="/earn" element={<Earn />} />
                  <Route path="/earn/:metro" element={<EarnMetro />} />
                  <Route path="/me" element={<Me />} />
                  <Route path="/boost" element={<Boost />} />
                  <Route path="/team/:token" element={<TeamMemberPage />} />
                  <Route path="/partners" element={<Partners />} />
                  <Route path="/partners/terms" element={<PartnerTerms />} />
                  <Route path="/partners/dashboard" element={<PartnerDashboard />} />
                  
                  <Route path="/referrer/:userId" element={<ReferrerProfile />} />
                  <Route path="/terms" element={<Terms />} />
                  <Route path="/privacy" element={<Privacy />} />
                  <Route path="/referral-agreement" element={<Navigate to="/terms" replace />} />
                  <Route path="/dashboard" element={<ProtectedRoute><DashboardRouter /></ProtectedRoute>} />
                  <Route path="/dashboard/create-offer" element={<ProtectedRoute requiredRole="business"><CreateOffer /></ProtectedRoute>} />
                  <Route path="/dashboard/edit-offer/:id" element={<ProtectedRoute requiredRole="business"><EditOffer /></ProtectedRoute>} />
                  <Route path="/dashboard/profile" element={<ProtectedRoute><ProfileEdit /></ProtectedRoute>} />
                  <Route path="/dashboard/settings" element={<ProtectedRoute><AccountSettings /></ProtectedRoute>} />
                  <Route path="/dashboard/invite" element={<ProtectedRoute requiredRole="business"><InviteCustomers /></ProtectedRoute>} />
                </Route>
                {/*
                  Legacy URLs from prior uses of the revvin.co domain.
                  Client-side redirect to "/" is a fallback for JS-executing
                  crawlers; a true server-side 301 (en-usd) and 410 (products)
                  must be configured at the hosting layer. See TODOs.
                */}
                <Route path="/en-usd" element={<Navigate to="/" replace />} />
                <Route path="/en-usd/*" element={<Navigate to="/" replace />} />
                <Route path="/en-cad" element={<Navigate to="/" replace />} />
                <Route path="/en-cad/*" element={<Navigate to="/" replace />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
              </Suspense></FrameGuard>
            </CountryProvider>
          </AuthProvider>
        </Router>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
