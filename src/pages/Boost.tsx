import { Suspense, lazy, useEffect } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { track } from "@/lib/track";
import { BOOST_GETS, BOOST_HONEST_LINE, BOOST_PRICE_LINE, BOOST_WHAT } from "@/lib/boost";

const BoostRequestForm = lazy(() => import("@/components/boost/BoostRequestForm"));

export default function Boost() {
  const { user, loading } = useAuth();
  useEffect(() => { track("boost_page_viewed"); }, []);
  return (
    <main className="bg-paper">
      <SEOHead title="Boost your business profile for 7 days | Revvin" description="Revvin runs Facebook and Instagram ads for your business profile to people in your service area for 7 days, then sends you a results summary." path="/boost" />
      <section className="mk-wrap py-8 sm:py-14">
        <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <h1 className="font-display text-[clamp(32px,5vw,56px)] leading-[.95] text-forest">Boost your business</h1>
            <p className="mt-3 text-2xl font-bold text-foreground">{BOOST_PRICE_LINE}</p>
            <p className="mt-3 text-lg text-muted-foreground">{BOOST_WHAT}</p>
            <h2 className="mt-6 text-lg font-bold text-forest">What you get</h2>
            <ul className="mt-3 grid gap-2">
              {BOOST_GETS.map((g) => <li key={g} className="flex gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green" aria-hidden />{g}</li>)}
            </ul>
            <p className="mt-5 rounded-lg border border-line bg-card p-4 text-sm font-semibold text-foreground">{BOOST_HONEST_LINE}</p>
          </div>
          <div className="rounded-2xl border border-line bg-card p-5 sm:p-6" id="request">
            <h2 className="text-xl font-bold text-forest">Request a Boost</h2>
            <div className="mt-4">
              {loading ? null : user ? (
                <Suspense fallback={null}><BoostRequestForm userId={user.id} /></Suspense>
              ) : (
                <div className="grid gap-3">
                  <p className="text-sm text-muted-foreground">Log in to your business account to request a Boost. Your profile needs to be claimed and published first.</p>
                  <Button asChild className="h-11"><Link to="/login?redirect=/boost">Log in</Link></Button>
                  <Button asChild variant="outline" className="h-11"><Link to="/claim">Claim your business free</Link></Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
