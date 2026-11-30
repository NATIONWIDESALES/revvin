import { Fragment, Suspense, useEffect, useMemo, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Facebook, Globe, Instagram, Linkedin, Phone, Youtube } from "lucide-react";
import { lazyWithChunkRecovery as lazy } from "@/lib/chunkRecovery";
import SEOHead from "@/components/SEOHead";
import Stars from "@/components/profile/Stars";
import { Lightbox, QuoteForm, ReviewItem } from "@/components/profile/ProfileParts";
import { loadReviews, photoUrls, type BusinessProfile } from "@/lib/profile";
import { loadSupabase } from "@/lib/supabaseLazy";
import { recordBusinessView } from "@/lib/businessViews";
import { track } from "@/lib/track";
import {
  brandHex, brandInk, onBrand, siteDescription, siteImage, siteJsonLd, siteLimits, sitePath, sitePlace, siteShowsRefer, siteTitle,
  type SiteHeader, type SiteStyle,
} from "@/lib/site";

const DirectoryMap = lazy(() => import("@/components/marketplace/DirectoryMap"));
const noop = () => {};
const FONT = { fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' };
const DAYS: [string, string][] = [["mon", "Monday"], ["tue", "Tuesday"], ["wed", "Wednesday"], ["thu", "Thursday"], ["fri", "Friday"], ["sat", "Saturday"], ["sun", "Sunday"]];
const SOCIAL = { facebook: Facebook, instagram: Instagram, linkedin: Linkedin, youtube: Youtube, tiktok: Globe } as const;
const safeUrl = (u: string | null | undefined) => (u && /^https:\/\/[^\s]+$/i.test(u) ? u : null);

export type SiteData = BusinessProfile & {
  brand_color: string | null; headline: string | null; welcome_message: string | null;
  site_style: SiteStyle; site_header: SiteHeader; show_revvin_footer: boolean; can_quote: boolean; site_live: boolean;
};

async function loadSite(slug: string): Promise<SiteData | null> {
  const db = await loadSupabase();
  const { data, error } = await db.rpc("fn_site" as never, { p_slug: slug } as never);
  if (error) throw new Error(error.message);
  return (data as SiteData | null) ?? null;
}

export default function BusinessSite() {
  const { slug = "" } = useParams();
  const site = useQuery({ queryKey: ["site", slug], queryFn: () => loadSite(slug), enabled: /^[a-z0-9-]{1,100}$/.test(slug), staleTime: 60_000 });
  const s = site.data;
  const pro = Boolean(s?.is_pro);
  const limits = siteLimits(pro);
  const photosQ = useQuery({
    queryKey: ["site-photos", slug, (s?.photos ?? []).map((p) => p.path).join(",")],
    queryFn: () => photoUrls((s?.photos ?? []).slice(0, limits.photos).map((p) => p.path)),
    enabled: Boolean(s && s.photos.length > 0),
  });
  const reviewsQ = useInfiniteQuery({
    queryKey: ["site-reviews", slug],
    queryFn: ({ pageParam }) => loadReviews(slug, pageParam as number, 10),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (pro && last.length === 10 ? all.flat().length : undefined),
    enabled: Boolean(s && s.reviews.count > 0),
  });
  const [light, setLight] = useState<number | null>(null);

  useEffect(() => {
    if (!s) return;
    track("site_viewed");
    if (!s.is_owner_preview) recordBusinessView(s.slug, "site");
  }, [s]);

  const photos = useMemo(() => (s?.photos ?? []).slice(0, limits.photos).filter((p) => photosQ.data?.[p.path]).map((p) => ({ url: photosQ.data![p.path], caption: p.caption })), [s, photosQ.data, limits.photos]);
  const reviews = useMemo(() => (reviewsQ.data?.pages.flat() ?? []).slice(0, limits.reviews), [reviewsQ.data, limits.reviews]);

  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return <Navigate to={`/b/${slug}`} replace />;
  if (site.isPending) return <main style={FONT} className="min-h-screen bg-white p-6"><SEOHead title="Loading" description="Business website" path={sitePath(slug)} noindex /><div className="mx-auto h-40 max-w-3xl animate-pulse rounded-xl bg-gray-100 motion-reduce:animate-none" /></main>;
  if (site.isError) return (
    <main style={FONT} className="min-h-screen bg-white p-6 text-gray-900">
      <SEOHead title="Website unavailable" description="This business website could not be loaded." path={sitePath(slug)} noindex />
      <p role="alert">This page could not be loaded. Check your connection and try again.</p>
      <button type="button" className="mt-3 h-11 rounded-md border px-4" onClick={() => site.refetch()}>Try again</button>
    </main>
  );
  if (!s) return <Navigate to={`/b/${slug}`} replace />;

  const brand = brandHex(s.brand_color);
  const fg = onBrand(brand);
  const ink = brandInk(brand);
  const dark = s.site_header === "dark";
  const bold = s.site_style === "bold";
  const place = sitePlace(s);
  const tel = s.phone ? `tel:${s.phone.replace(/[^\d+]/g, "")}` : null;
  const headline = (s.headline ?? "").trim() || s.name;
  const trade = s.category && s.category.toLowerCase() !== "other" ? s.category : null;
  const services = (s.services ?? []).filter((x) => x && x.trim());
  const about = [(s.welcome_message ?? "").trim(), (s.description ?? "").trim()].filter(Boolean);
  const hours = DAYS.filter(([d]) => (s.hours as Record<string, string | undefined> | null)?.[d]?.trim());
  const socials = (Object.keys(SOCIAL) as (keyof typeof SOCIAL)[]).filter((k) => safeUrl(s.social_links?.[k]));
  const refer = siteShowsRefer(s.category, s.has_reward) && s.reward_text ? s.reward_text : null;
  const hasStars = s.reviews.count > 0 && s.reviews.avg != null;
  const quote = s.can_quote;
  const onCall = () => track("site_call_clicked");
  const onQuote = () => track("site_quote_started");
  const btn = "inline-flex h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2";
  const solid = { background: brand, color: fg };
  const H2 = ({ id, children }: { id: string; children: React.ReactNode }) => <h2 id={id} className="text-2xl font-bold tracking-tight" style={{ color: ink }}>{children}</h2>;

  return (
    <div style={FONT} className="min-h-screen bg-white text-gray-900 [&_:is(h1,h2,h3)]:[font-family:inherit]" data-style={s.site_style} data-header={s.site_header}>
      <SEOHead title={siteTitle(s)} description={siteDescription(s)} path={sitePath(s.slug)} ogImage={siteImage(s)} jsonLd={siteJsonLd(s)} noindex={!s.index_approved || s.is_owner_preview || !s.site_live} />
      {s.is_owner_preview && <p className="bg-yellow-100 px-4 py-2 text-center text-sm font-medium text-gray-900">Only you can see this preview. Your website goes live once your profile is published and ownership is verified.</p>}
      <header className={`sticky top-0 z-30 border-b ${dark ? "border-gray-800 bg-gray-900 text-white" : "border-gray-200 bg-white text-gray-900"}`}>
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4">
          {s.logo_url && <img src={s.logo_url} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-md bg-white object-contain" />}
          <span className="min-w-0 flex-1 truncate text-base font-bold">{s.name}</span>
          {tel && <a href={tel} onClick={onCall} className={`${btn} border ${dark ? "border-gray-600" : "border-gray-300"}`} aria-label={`Call ${s.name}`}><Phone className="h-4 w-4" aria-hidden /><span className="hidden sm:inline">Call</span></a>}
          {quote && <a href="#contact" onClick={onQuote} className={btn} style={solid}>Request a quote</a>}
        </div>
      </header>

      <main>
        <section aria-labelledby="hero-h" className="relative overflow-hidden" style={bold || !s.cover_image_url ? solid : undefined}>
          {s.cover_image_url && <img src={s.cover_image_url} alt="" className={`absolute inset-0 h-full w-full object-cover ${bold ? "opacity-25" : ""}`} fetchPriority="high" />}
          {s.cover_image_url && !bold && <div className="absolute inset-0 bg-black/55" aria-hidden />}
          <div className={`relative mx-auto max-w-5xl px-4 ${bold ? "py-16 sm:py-24" : "py-12 sm:py-16"}`} style={{ color: s.cover_image_url && !bold ? "#fff" : fg }}>
            <h1 id="hero-h" className={`font-extrabold tracking-tight ${bold ? "text-4xl sm:text-6xl" : "text-3xl sm:text-5xl"}`}>{headline}</h1>
            {(trade || place) && <p className="mt-3 text-lg opacity-95">{[trade, place].filter(Boolean).join(" in ")}</p>}
            {s.service_area && <p className="mt-1 opacity-90">Serving {s.service_area}</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              {tel && <a href={tel} onClick={onCall} className={`${btn} bg-white text-gray-900`}><Phone className="h-4 w-4" aria-hidden />Call {s.phone}</a>}
              {quote && <a href="#contact" onClick={onQuote} className={`${btn} border-2`} style={{ borderColor: "currentColor" }}>Request a quote</a>}
            </div>
          </div>
        </section>

        <div className="mx-auto grid max-w-5xl gap-12 px-4 py-12">
          {services.length > 0 && <section aria-labelledby="svc-h"><H2 id="svc-h">Services</H2>
            <ul className={`mt-4 grid gap-2 ${bold ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>{services.map((x) => <li key={x} className="rounded-lg border border-gray-200 px-4 py-3 font-medium">{x}</li>)}</ul>
          </section>}

          {photos.length > 0 && <section aria-labelledby="ph-h"><H2 id="ph-h">Our work</H2>
            <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{photos.map((ph, i) => (
              <li key={ph.url}><button type="button" onClick={() => setLight(i)} className="block w-full overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2" aria-label={ph.caption ? `Open photo: ${ph.caption}` : `Open photo ${i + 1}`}>
                <img src={ph.url} alt={ph.caption ?? ""} loading="lazy" className="aspect-[4/3] w-full object-cover" /></button></li>
            ))}</ul>
            {light !== null && <Lightbox photos={photos} index={light} onClose={() => setLight(null)} onIndex={setLight} />}
          </section>}

          {s.reviews.count > 0 && <section aria-labelledby="rv-h"><H2 id="rv-h">Reviews</H2>
            {hasStars && <div className="mt-3 flex items-center gap-3"><span className="text-3xl font-bold">{Number(s.reviews.avg).toFixed(1)}</span><Stars value={Number(s.reviews.avg)} /><span className="text-sm text-gray-600">{s.reviews.count} {s.reviews.count === 1 ? "review" : "reviews"}</span></div>}
            <ul className="mt-4 grid gap-3">{reviews.map((r) => <ReviewItem key={r.id} r={r} businessName={s.name} />)}</ul>
            {pro && reviewsQ.hasNextPage && <button type="button" className={`${btn} mt-3 border border-gray-300`} disabled={reviewsQ.isFetchingNextPage} onClick={() => reviewsQ.fetchNextPage()}>{reviewsQ.isFetchingNextPage ? "Loading" : "Show more reviews"}</button>}
          </section>}

          {about.length > 0 && <section aria-labelledby="ab-h"><H2 id="ab-h">About {s.name}</H2>
            {about.map((t, i) => <p key={i} className="mt-3 whitespace-pre-wrap leading-relaxed">{t}</p>)}
          </section>}

          {hours.length > 0 && <section aria-labelledby="hr-h"><H2 id="hr-h">Hours</H2>
            <dl className="mt-3 grid max-w-sm grid-cols-[auto_1fr] gap-x-6 gap-y-1">{hours.map(([d, l]) => <Fragment key={d}><dt className="text-gray-600">{l}</dt><dd>{(s.hours as Record<string, string>)[d]}</dd></Fragment>)}</dl>
          </section>}

          {(s.service_area || (s.lat != null && s.lng != null)) && <section aria-labelledby="sa-h"><H2 id="sa-h">Service area</H2>
            {s.service_area && <p className="mt-2">{s.service_area}</p>}
            {s.lat != null && s.lng != null && <Suspense fallback={<div className="mt-3 h-56 rounded-xl border border-gray-200" />}>
              <DirectoryMap clusters={[]} pins={[]} selected={null} onMove={noop} onSelect={noop} onFail={noop} point={{ lat: s.lat, lng: s.lng }} className="mt-3 h-56 overflow-hidden rounded-xl border border-gray-200" />
            </Suspense>}
          </section>}

          {(s.license_number || s.founded_year) && <section aria-label="Business details">
            <ul className="flex flex-wrap gap-x-8 gap-y-1 text-gray-700">
              {s.license_number && <li>Licence {s.license_number}</li>}
              {s.founded_year && <li>In business since {s.founded_year}</li>}
            </ul>
          </section>}

          {refer && <section aria-labelledby="rf-h" className="rounded-2xl p-6" style={solid} data-testid="site-refer">
            <h2 id="rf-h" className="text-2xl font-bold">Refer a friend, get {refer}</h2>
            <p className="mt-2 opacity-95">Know someone who needs {trade ? trade.toLowerCase() : "this work"}? {s.name} pays the reward directly when the job is done.</p>
            <a href={`/r/${s.slug}`} className={`${btn} mt-4 bg-white text-gray-900`}>Refer a friend</a>
          </section>}

          {(tel || quote || socials.length > 0) && <section id="contact" aria-labelledby="ct-h" className="scroll-mt-20"><H2 id="ct-h">Contact</H2>
            <div className="mt-4 grid gap-6 md:grid-cols-[1fr_1.2fr]">
              <div className="grid content-start gap-3">
                {tel && <a href={tel} onClick={onCall} className={`${btn} justify-start`} style={solid}><Phone className="h-4 w-4" aria-hidden />{s.phone}</a>}
                {socials.length > 0 && <ul className="flex flex-wrap gap-2">{socials.map((k) => { const I = SOCIAL[k]; return <li key={k}><a href={safeUrl(s.social_links?.[k])!} target="_blank" rel="noopener nofollow" aria-label={k} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-gray-300"><I className="h-5 w-5" /></a></li>; })}</ul>}
              </div>
              {quote && <div className="relative rounded-xl border border-gray-200 p-4" onFocusCapture={onQuote}><h3 className="mb-3 font-bold">Request a quote</h3><QuoteForm slug={s.slug} businessName={s.name} /></div>}
            </div>
          </section>}
        </div>
      </main>

      <footer className={`border-t ${dark ? "border-gray-800 bg-gray-900 text-gray-300" : "border-gray-200 bg-gray-50 text-gray-600"}`}>
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm">
          <span>{s.name}{place ? `, ${place}` : ""}</span>
          {s.show_revvin_footer && <a href="/claim" className="underline underline-offset-4" data-testid="site-revvin-footer">Free website by Revvin</a>}
        </div>
      </footer>
    </div>
  );
}
