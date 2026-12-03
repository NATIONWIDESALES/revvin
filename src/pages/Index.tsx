import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import HeroYardSign, { type SignExample } from "@/components/marketing/HeroYardSign";
import { Button } from "@/components/ui/button";
import SEOHead from "@/components/SEOHead";
import { track } from "@/lib/track";
import TeamSection from "@/components/marketing/TeamSection";
import ReferralWorthCalculator from "@/components/marketing/ReferralWorthCalculator";
import InstantPreview, { FREE_NOTE } from "@/components/marketing/InstantPreview";
import StepTrack from "@/components/marketing/StepTrack";
import BusinessFinder, { HOME_FINDER_EVENTS } from "@/components/marketing/BusinessFinder";
import IndustryShowcase from "@/components/marketing/IndustryShowcase";
import FinalBand from "@/components/marketing/FinalBand";
import { useSale } from "@/lib/useSale";
import { priceTextForSale } from "@/config/pricing";
import { PRICE_TEXT, MONTHLY_PRICE } from "@/config/pricing";
import { FREE_FEATURES, PRO_FEATURES, PLAN_SPLIT, FREE_CTA_LABEL } from "@/config/planFeatures";
import { SETUP_CALL_URL } from "@/config/setupCall";
import { CANONICAL_SENTENCE, SITE_URL } from "@/config/brand";
import { useEarnLive } from "@/lib/earnLive";
import { HOME_FAQS } from "@/content/homeFaqs";
import { HOME_SEO } from "@/content/homeSeo";

/**
 * Homepage, yard-sign design. Order: hero, how one text turns into a job,
 * referral worksheet, two ways referrals reach you, team, pricing, questions,
 * final action. Copy rule: every line has to be true of the shipped product.
 * The only ambient motion is the yard sign swapping trades.
 */

export const homeFaqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: HOME_FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};


const YOUR_CUSTOMERS = [
  ["A personal link for every customer", "Credit is automatic"],
  ["An ask after every finished job", "Review and referral together"],
  ["Yard signs, door hangers, invoice inserts", "Free print pack"],
];
const LOCALS = [
  ["Summit Roofing, Dallas", "$250"],
  ["Cedar HVAC, Phoenix", "$150"],
  ["Greenline Landscaping, Toronto", "$100"],
];

const DOOR_HEAD = "mt-2 font-display text-[clamp(26px,2.6vw,38px)] leading-[1.02] text-forest";
const HERO_SUB = "Revvin gives you a free referral program and a free local business profile. Your customers send you their neighbors, locals find you on the map, and you pay a reward only when a job closes.";
const HERO_TRADES = ["Roofing", "HVAC", "Plumbing", "Electrical", "Landscaping", "Cleaning", "Painting", "Pest control"];
const HERO_POINTS: [string, string][] = [
  ["Free to start", "No card needed"],
  ["No cut of your jobs", "Revvin never holds money"],
  ["Pay per closed job", "Rewards go straight from you"],
];
const DoorBenefits = ({ items }: { items: string[] }) => (
  <ul className="mt-4 grid gap-1.5 text-sm text-foreground">
    {items.map((t) => <li key={t} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green" aria-hidden />{t}</li>)}
  </ul>
);

const Index = () => {
  // Hero action card: referral form first; #find-your-business links open the claim tab.
  const [door, setDoor] = useState<"referred" | "found">("referred");
  useEffect(() => {
    const onHash = () => { if (window.location.hash === "#find-your-business") setDoor("found"); };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const [signExample, setSignExample] = useState<SignExample | undefined>(undefined);
  // The Earn network column stays hidden until at least one metro is live.
  const earnLive = useEarnLive();
  const saleLive = useSale();
  const prices = priceTextForSale(saleLive);
  return (
  <>
    <SEOHead
      title={HOME_SEO.title}
      description={HOME_SEO.description}
      path="/"
      jsonLd={[
        {
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web",
          name: "Revvin",
          url: SITE_URL,
          description: `${CANONICAL_SENTENCE} Free includes ${FREE_FEATURES.map((f) => f.label).join(", ")}. Revvin Pro adds ${PRO_FEATURES.map((f) => f.label).join(", ")}. Businesses pay their referrers directly.`,
          offers: [
            { "@type": "Offer", name: "Referral page", price: "0.00", priceCurrency: "USD", url: "https://revvin.co/pricing" },
            { "@type": "Offer", name: "Revvin Pro", price: MONTHLY_PRICE.toFixed(2), priceCurrency: "USD", url: "https://revvin.co/pricing" },
          ],
        },
        homeFaqJsonLd,
      ]}
    />


    {/* Hero: one clear promise on the left, one action card on the right with both front doors (referrals, claim a listing). */}
    <section className="hero-band relative overflow-hidden bg-forest text-primary-foreground" aria-label="Get found and get referred">
      <div className="mk-wrap relative grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.08fr_.92fr] lg:gap-14 lg:py-20">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/5 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary-foreground/90">
            <span className="h-2 w-2 rounded-full bg-sign" aria-hidden />For contractors and home service pros
          </p>
          <h1 className="mt-5 font-display text-[clamp(40px,4.6vw,64px)] leading-[0.95] text-primary-foreground">{HOME_SEO.h1}</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-primary-foreground/80">{HERO_SUB}</p>
          <ul className="mt-6 flex flex-wrap gap-2" aria-label="Who Revvin is for">
            {HERO_TRADES.map((t) => <li key={t} className="rounded-md border border-primary-foreground/15 px-2.5 py-1 text-sm text-primary-foreground/85">{t}</li>)}
          </ul>
          <ul className="mt-8 hidden gap-4 sm:grid sm:grid-cols-3">
            {HERO_POINTS.map(([head, body]) => (
              <li key={head} className="border-l-2 border-sign pl-3">
                <span className="block font-semibold text-primary-foreground">{head}</span>
                <span className="mt-0.5 block text-sm leading-snug text-primary-foreground/70">{body}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0 rounded-2xl bg-card p-5 text-card-foreground shadow-2xl sm:p-7">
          <div role="tablist" aria-label="Choose how to start" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            {([["referred", "Get referrals"], ["found", "Claim my listing"]] as const).map(([id, label]) => (
              <button key={id} type="button" role="tab" id={`hero-tab-${id}`} aria-controls={`hero-panel-${id}`} aria-selected={door === id}
                onClick={() => setDoor(id)}
                className={`min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors ${door === id ? "bg-card text-forest shadow-sm" : "text-muted-foreground hover:text-forest"}`}>
                {label}
              </button>
            ))}
          </div>

          <div role="tabpanel" id="hero-panel-referred" aria-labelledby="hero-tab-referred" hidden={door !== "referred"} data-testid="door-referred" className="pt-5">
            <h2 className="font-display text-[clamp(26px,2.4vw,34px)] leading-[1.02] text-forest">Build your referral page free</h2>
            <DoorBenefits items={["We email every customer their own link", "Print kit with your QR code", "You pay only when a job closes"]} />
            <div className="pt-5">
              <InstantPreview onPreview={setSignExample} className="" compact />
              <p className="mt-3 text-sm"><span className="text-muted-foreground">{FREE_NOTE}</span>{" "}<Link to="/sample" onClick={() => track("cta_clicked", { cta: "hero_sample" })} className="font-semibold text-forest underline underline-offset-4">See an example referral page</Link></p>
            </div>
          </div>

          <div role="tabpanel" id="find-your-business" aria-labelledby="hero-tab-found" hidden={door !== "found"} data-testid="door-found" className="scroll-mt-20 pt-5">
            <h2 className="font-display text-[clamp(26px,2.4vw,34px)] leading-[1.02] text-forest">Your business may already be listed</h2>
            <p className="mt-2 text-sm text-muted-foreground">Search your business name and city. Claim your profile so locals find you on the map.</p>
            <DoorBenefits items={["Free profile on the local map", "Receive quote requests", "Free one-page website"]} />
            <div className="pt-5">
              <BusinessFinder events={HOME_FINDER_EVENTS} idPrefix="home-find" />
              <p className="mt-3 text-sm"><Link to="/marketplace" className="font-semibold text-forest underline underline-offset-4">Browse the map</Link></p>
            </div>
          </div>

          <p className="mt-5 border-t border-line pt-4 text-sm font-semibold text-forest" data-testid="doors-tie">One free account gives you both: your business profile and your referral tools.</p>
        </div>
      </div>
    </section>

    <section className="border-b border-line bg-card" aria-label="Getting started">
      <div className="mk-wrap flex flex-col items-center gap-x-8 gap-y-2 py-4 text-center text-sm md:flex-row md:justify-center">
        <p className="text-muted-foreground">
          <span>{HOME_SEO.underCta}</span>
          {SETUP_CALL_URL && (
            <>
              {" "}Or{" "}
              <a href={SETUP_CALL_URL} target="_blank" rel="noopener noreferrer" onClick={() => track("cta_clicked", { cta: "hero_setup_link" })} className="font-semibold text-forest underline underline-offset-4">
                Book a free 30-minute setup call
              </a>
              .
            </>
          )}
        </p>
        <p>
          Know a great local business?{" "}
          <Link to="/earn" onClick={() => track("cta_clicked", { cta: "home_earn" })} className="font-semibold text-forest underline underline-offset-4">Find ones that pay referral rewards</Link>
        </p>
      </div>
    </section>

    {/* Print kit band: the yard sign lives here, capped in height, and mirrors the hero form as it is typed. */}
    <section className="pb-4 pt-12" aria-labelledby="sign-heading">
      <div className="mk-wrap">
      <div className="grid items-center overflow-hidden rounded-2xl border border-line bg-card md:grid-cols-2">
        <div className="min-w-0 p-6 sm:p-8">
          <h2 id="sign-heading" className={DOOR_HEAD}>Your sign does the asking</h2>
          <p className="mt-3 text-base text-muted-foreground">Every account gets a free print-ready kit with your QR code: yard signs, door hangers and invoice inserts. A neighbor scans it and lands on your referral page.</p>
          <p className="mt-3 text-sm text-muted-foreground">{signExample ? "Your referral page preview. Not live yet." : "Example sign from the free print pack. Not a real business."}</p>
        </div>
        <div className="yard-fit min-w-0"><HeroYardSign example={signExample} preview={Boolean(signExample)} noCaption /></div>
      </div>
      </div>
    </section>

    {/* Journey */}
    <section className="mk-section border-y border-line bg-card" aria-labelledby="journey-heading">
      <div className="mk-wrap">
        <h2 id="journey-heading" className="mk-h2">How your customer list turns into booked jobs</h2>
        <p className="mk-intro">No app for your customers to download and no software to learn. Revvin emails every customer their own link, follows up twice, and every referral comes back to one inbox.</p>
        <StepTrack />
      </div>
    </section>

    <IndustryShowcase />

    {/* Worksheet */}
    <section className="mk-section" aria-labelledby="worth-heading">
      <div className="mk-wrap grid items-center gap-14 lg:grid-cols-[.9fr_1.1fr]">
        <div className="min-w-0">
          <h2 id="worth-heading" className="mk-h2">What is one referral worth to you?</h2>
          <p className="mk-intro">Put in your own numbers and see what a referred job leaves you after the reward, and how many it takes to cover Pro for a year.</p>
        </div>
        <div className="min-w-0"><ReferralWorthCalculator /></div>
      </div>
    </section>

    {/* Two ways */}
    <section className="mk-section bg-forest text-primary-foreground" aria-labelledby="ways-heading">
      <div className="mk-wrap">
        <h2 id="ways-heading" className="mk-h2 text-primary-foreground">Two ways referrals reach you</h2>
        <p className="mk-intro text-primary-foreground/80">Your own customers come first. Coming to your city: the Revvin network, where locals will earn rewards for recommending businesses they trust.</p>
        <div className={`mt-14 grid gap-0.5 overflow-hidden rounded-[18px] bg-primary-foreground/15 lg:grid-cols-2`}>
          <div className="min-w-0 bg-forest p-7 sm:p-10">
            <h3 className="font-display text-[38px] font-extrabold leading-none">Your customers</h3>
            <p className="mt-3 text-primary-foreground/80">Everyone you've ever worked for, asked the right way at the right time.</p>
            <ul className="mt-6">
              {YOUR_CUSTOMERS.map(([a, b]) => (
                <li key={a} className="flex flex-col justify-between gap-1 border-t border-primary-foreground/15 py-3.5 sm:flex-row sm:gap-4">
                  {a}<span className="text-primary-foreground/70">{b}</span>
                </li>
              ))}
            </ul>
          </div>
          {!earnLive && (
          <div className="flex min-w-0 flex-col justify-center bg-forest p-7 sm:p-10">
            <h3 className="font-display text-[38px] font-extrabold leading-none">Coming to your city</h3>
            <p className="mt-3 text-primary-foreground/80">As Revvin opens city by city, locals who earn rewards for referrals will be able to find businesses near them and get their own link to each.</p>
          </div>
          )}
          {earnLive && (
          <div className="min-w-0 bg-forest p-7 sm:p-10">
            <h3 className="font-display text-[38px] font-extrabold leading-none">Locals who earn</h3>
            <p className="mt-3 text-primary-foreground/80">Referrers see every business near them that pays for referrals, and get their own link to each.</p>
            <ul className="mt-6" aria-label="Example businesses">
              {LOCALS.map(([a, b]) => (
                <li key={a} className="flex items-center justify-between gap-4 border-t border-primary-foreground/15 py-3.5">
                  {a}<b className="font-display text-[26px] font-extrabold leading-none text-sign">{b}</b>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-primary-foreground/80">
              Examples. The Revvin network is opening city by city across the US and Canada.{" "}
              <Link to="/earn" onClick={() => track("cta_clicked", { cta: "home_earn" })} className="font-semibold text-sign underline underline-offset-4">How earning works</Link>
            </p>
          </div>
          )}
        </div>
      </div>
    </section>

    <TeamSection />

    {/* Pricing */}
    <section className="mk-section border-t border-line bg-card" aria-labelledby="pricing-heading">
      <div className="mk-wrap">
        <h2 id="pricing-heading" className="mk-h2">{PLAN_SPLIT.line}</h2>
        <div className="mt-14 grid gap-6 lg:grid-cols-2">
          <div className="mk-plan flex min-w-0 flex-col rounded-2xl border-[1.5px] border-line bg-paper p-7 sm:p-10">
            <h3 className="font-display text-[32px] font-extrabold leading-none text-forest">Free</h3>
            <p className="mt-3.5 font-display text-[72px] font-extrabold leading-[.9] text-forest">$0</p>
            <p className="text-muted-foreground">forever, no card</p>
            <p className="mt-5 font-semibold">Everything you need to get your first referral.</p>
            <ul className="mt-4">{FREE_FEATURES.map((f) => <li key={f.label}>{f.label}</li>)}</ul>
            <Button size="lg" className="mt-8 w-full sm:mt-auto sm:w-auto sm:self-start" asChild>
              <Link to="/signup" onClick={() => track("cta_clicked", { cta: "plans_free" })}>{FREE_CTA_LABEL}</Link>
            </Button>
          </div>
          <div className="mk-plan pro flex min-w-0 flex-col rounded-2xl bg-forest p-7 text-primary-foreground sm:p-10">
            <h3 className="font-display text-[32px] font-extrabold leading-none">Pro</h3>
            <p className="mt-3.5 flex flex-wrap items-baseline gap-3 font-display text-[72px] font-extrabold leading-[.9]">{saleLive && <del className="text-2xl text-primary-foreground/70">{PRICE_TEXT.monthly}</del>}<span>{prices.monthly}</span></p>
            <p className="text-primary-foreground/80">a month, or {saleLive && <del>{PRICE_TEXT.annual}</del>} {prices.annual} a year</p>
            <p className="mt-5 font-semibold">For owners with a real customer list to work.</p>
            <ul className="mt-4">
              <li>Everything in Free</li>
              {PRO_FEATURES.map((f) => <li key={f.label}>{f.label}</li>)}
              <li>Cancel anytime. Your page stays live.</li>
            </ul>
            <Button size="lg" variant="sign" className="mt-8 h-auto min-h-14 w-full whitespace-normal py-3 sm:w-auto sm:self-start" asChild>
              <Link to="/signup" onClick={() => track("cta_clicked", { cta: "plans_pro" })}>Start free, upgrade anytime</Link>
            </Button>
          </div>
        </div>
        <p className="mt-6">
          <Link to="/pricing" onClick={() => track("cta_clicked", { cta: "plans_pro" })} className="font-semibold text-forest underline underline-offset-4">See full pricing</Link>
        </p>
      </div>
    </section>

    {/* FAQ */}
    <section className="mk-section" aria-labelledby="faq-heading">
      <div className="mk-wrap grid gap-10 lg:grid-cols-[.8fr_1.2fr] lg:gap-14">
        <h2 id="faq-heading" className="mk-h2">Referral program questions owners ask first</h2>
        <div className="mk-faq min-w-0">
          {HOME_FAQS.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p className="pb-6 text-lg leading-relaxed text-muted-foreground">
                {f.a}
                {f.q.startsWith("Does it work with Jobber") && (
                  <> <Link to="/docs/zapier" className="font-semibold text-forest underline underline-offset-4">Read the Zapier guide</Link>.</>
                )}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>

    {/* Final */}
    <FinalBand cta="footer_signup" />
  </>
);
};

export default Index;
