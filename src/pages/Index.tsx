import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import SEOHead from "@/components/SEOHead";
import { track } from "@/lib/track";
import TeamSection from "@/components/marketing/TeamSection";
import ReferralWorthCalculator from "@/components/marketing/ReferralWorthCalculator";
import InstantPreview from "@/components/marketing/InstantPreview";
import StepTrack from "@/components/marketing/StepTrack";
import BusinessFinder, { HOME_FINDER_EVENTS } from "@/components/marketing/BusinessFinder";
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

const Index = () => {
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


    {/* Hero: two equal doors. Get found sits first visually on every width; the referral pitch keeps the page h1. */}
    <section className="overflow-hidden pt-10 sm:pt-14" aria-label="Get found and get referred">
      <div className="mk-wrap">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="min-w-0 rounded-2xl border border-line bg-card p-6 sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-wide text-green">Get referred</p>
            <h1 className="mt-2 font-display text-[clamp(32px,4.2vw,56px)] leading-[.95] text-forest">
              <span className="mb-3 block font-sans text-sm font-semibold leading-normal text-muted-foreground">{HOME_SEO.eyebrow}</span>{" "}
              Your happy customers are your best salespeople.{" "}
              <span className="block text-foreground">Put them to work.</span>
            </h1>
            <p className="mt-4 text-lg leading-normal text-muted-foreground">{HOME_SEO.sub}</p>
            <InstantPreview showSign />
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button size="lg" variant="line" className="h-auto min-h-14 w-full whitespace-normal py-3 sm:w-auto" asChild>
                <Link to="/sample" onClick={() => track("cta_clicked", { cta: "hero_sample" })}>See an example referral page</Link>
              </Button>
            </div>
            <p className="mt-[18px] text-base text-muted-foreground">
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
          </div>
          <div id="find-your-business" className="order-first min-w-0 scroll-mt-20 rounded-2xl border-2 border-green bg-card p-6 sm:p-8" data-testid="door-found">
            <p className="text-sm font-semibold uppercase tracking-wide text-green">Get found</p>
            <h2 className="mt-2 font-display text-[clamp(32px,4.2vw,56px)] leading-[.95] text-forest">Your business is probably already on Revvin. Claim it free.</h2>
            <p className="mt-4 text-lg text-muted-foreground">Search your business name or city. Claim your profile to get found on the map and receive quote requests.</p>
            <div className="mt-5"><BusinessFinder events={HOME_FINDER_EVENTS} idPrefix="home-find" /></div>
            <p className="mt-4"><Link to="/marketplace" className="font-semibold text-forest underline underline-offset-4">Browse the map</Link></p>
          </div>
        </div>
        <p className="mt-6 text-center text-lg font-semibold text-forest" data-testid="doors-tie">One free account gives you both: your business profile and your referral tools.</p>
        <p className="mt-4 rounded-xl border border-line bg-secondary px-4 py-3 text-center text-base">
          Know a great local business?{" "}
          <Link to="/earn" onClick={() => track("cta_clicked", { cta: "home_earn" })} className="font-semibold text-forest underline underline-offset-4">Find ones that pay referral rewards</Link>
        </p>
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
          <div className="min-w-0 bg-forest p-7 sm:p-10">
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
          <div className="mk-plan min-w-0 rounded-2xl border-[1.5px] border-line bg-paper p-7 sm:p-10">
            <h3 className="font-display text-[32px] font-extrabold leading-none text-forest">Free</h3>
            <p className="mt-3.5 font-display text-[72px] font-extrabold leading-[.9] text-forest">$0</p>
            <p className="text-muted-foreground">forever, no card</p>
            <p className="mt-5 font-semibold">Everything you need to get your first referral.</p>
            <ul className="mt-4">{FREE_FEATURES.map((f) => <li key={f.label}>{f.label}</li>)}</ul>
            <Button size="lg" className="mt-8 w-full sm:w-auto" asChild>
              <Link to="/signup" onClick={() => track("cta_clicked", { cta: "plans_free" })}>{FREE_CTA_LABEL}</Link>
            </Button>
          </div>
          <div className="mk-plan pro min-w-0 rounded-2xl bg-forest p-7 text-primary-foreground sm:p-10">
            <h3 className="font-display text-[32px] font-extrabold leading-none">Pro</h3>
            <p className="mt-3.5 flex flex-wrap items-baseline gap-3 font-display text-[72px] font-extrabold leading-[.9]">{saleLive && <del className="text-2xl text-primary-foreground/70">{PRICE_TEXT.monthly}</del>}<span>{prices.monthly}</span></p>
            <p className="text-primary-foreground/80">a month, or {saleLive && <del>{PRICE_TEXT.annual}</del>} {prices.annual} a year</p>
            <p className="mt-5 font-semibold">For owners with a real customer list to work.</p>
            <ul className="mt-4">
              <li>Everything in Free</li>
              {PRO_FEATURES.map((f) => <li key={f.label}>{f.label}</li>)}
              <li>Cancel anytime. Your page stays live.</li>
            </ul>
            <Button size="lg" variant="sign" className="mt-8 h-auto min-h-14 w-full whitespace-normal py-3 sm:w-auto" asChild>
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
