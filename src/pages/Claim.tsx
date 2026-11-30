import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { INVITE_KEY, validInviteCode } from "@/lib/earnFind";
import { Check, MapPin, MessageSquareQuote, HandCoins } from "lucide-react";
import SEOHead from "@/components/SEOHead";
import BusinessFinder, { CLAIM_FINDER_EVENTS } from "@/components/marketing/BusinessFinder";
import { FREE_FEATURES, PRO_FEATURES } from "@/config/planFeatures";
import { PAGE_META } from "@/content/pageMeta";
import { track } from "@/lib/track";

export const CLAIM_BENEFITS = [
  { icon: MapPin, title: "Get found on the map", body: "Locals searching Revvin see your profile, logo and photos." },
  { icon: MessageSquareQuote, title: "Get quote requests", body: "People nearby can ask you for a quote straight from your profile." },
  { icon: HandCoins, title: "Pay only when a job closes", body: "Set a referral reward you pay yourself, only for closed jobs. Revvin takes no cut." },
] as const;

/** Focused claim landing for ads and outreach. /claim?q=NAME&city=CITY prefills and runs the search. */
export default function Claim() {
  const [params] = useSearchParams();
  // Business-invite attribution: remembered for this tab only, marked joined on the dashboard after signup.
  useEffect(() => { const c = params.get("invite"); if (validInviteCode(c)) { try { sessionStorage.setItem(INVITE_KEY, c); } catch { /* storage blocked */ } } }, [params]);
  const q = (params.get("q") ?? "").slice(0, 80);
  const city = (params.get("city") ?? "").slice(0, 60);
  useEffect(() => { track("claim_page_viewed"); }, []);
  return (
    <main className="bg-paper">
      <SEOHead title={PAGE_META["/claim"].title} description={PAGE_META["/claim"].description} path="/claim" />
      <section className="mk-wrap py-8 sm:py-14">
        <div className="mx-auto max-w-3xl">
          <h1 className="font-display text-[clamp(32px,5vw,56px)] leading-[.95] text-forest">Claim your free business profile</h1>
          <p className="mt-3 text-lg text-muted-foreground">Search your business name. If it is listed, claim it free. If not, add it free.</p>
          <div className="mt-5"><BusinessFinder key={`${q}|${city}`} events={CLAIM_FINDER_EVENTS} initialName={q} initialCity={city} idPrefix="claim-find" /></div>
        </div>
      </section>
      <section className="border-t border-line bg-card" aria-labelledby="claim-benefits-h">
        <div className="mk-wrap py-10">
          <h2 id="claim-benefits-h" className="text-2xl font-bold text-forest">What a claimed profile gets you</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-3">
            {CLAIM_BENEFITS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="rounded-xl border border-line bg-paper p-5">
                <Icon className="h-6 w-6 text-green" aria-hidden />
                <h3 className="mt-2 font-semibold text-forest">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="mk-wrap py-10" aria-labelledby="claim-plans-h">
        <h2 id="claim-plans-h" className="text-2xl font-bold text-forest">Free and Pro</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-card p-5" data-testid="claim-free">
            <h3 className="font-semibold text-forest">Free includes</h3>
            <ul className="mt-3 grid gap-2 text-sm">{FREE_FEATURES.slice(0, 5).map((f) => <li key={f.label} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green" aria-hidden />{f.label}</li>)}</ul>
          </div>
          <div className="rounded-xl border border-line bg-card p-5" data-testid="claim-pro">
            <h3 className="font-semibold text-forest">Pro adds</h3>
            <ul className="mt-3 grid gap-2 text-sm">{PRO_FEATURES.slice(0, 5).map((f) => <li key={f.label} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green" aria-hidden />{f.label}</li>)}</ul>
          </div>
        </div>
        <p className="mt-4 text-sm"><Link to="/pricing" className="font-semibold text-forest underline underline-offset-4">See full pricing</Link></p>
      </section>
    </main>
  );
}
