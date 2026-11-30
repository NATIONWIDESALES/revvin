import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { BOOST_HONEST_LINE, BOOST_PRICE_LINE, BOOST_STATUS_LABEL, boostResultLines, type MyBoost } from "@/lib/boost";

const fmtDay = (d: string) => new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Dashboard and owner profile view: the Boost offer, open requests and completed results. */
export default function BoostCard({ showResults = true }: { showResults?: boolean }) {
  const [boosts, setBoosts] = useState<MyBoost[]>([]);
  useEffect(() => {
    let live = true;
    void supabase.rpc("fn_my_boosts").then(({ data }) => { if (live) setBoosts(((data as { boosts?: MyBoost[] } | null)?.boosts) ?? []); });
    return () => { live = false; };
  }, []);
  const completed = boosts.filter((b) => b.status === "completed");
  const open = boosts.find((b) => b.status === "requested" || b.status === "approved" || b.status === "running");
  return (
    <div className="grid gap-4">
      {showResults && completed.map((b) => (
        <section key={b.id} className="rounded-xl border border-line bg-card p-5" data-testid="boost-results">
          <h3 className="text-base font-bold text-forest">Boost results{b.started_at && b.ended_at ? `, ${fmtDay(b.started_at)} to ${fmtDay(b.ended_at)}` : ""}</h3>
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {boostResultLines(b).map((l) => <div key={l.label}><dt className="text-xs text-muted-foreground">{l.label}</dt><dd className="text-xl font-bold">{l.value.toLocaleString()}</dd></div>)}
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">Impressions and clicks come from the ad account. Profile views, quote requests and referrals are counted in Revvin for the Boost dates.</p>
        </section>
      ))}
      <section className="rounded-xl border border-line bg-card p-5" data-testid="boost-card">
        <div className="flex items-start gap-3">
          <Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-forest" aria-hidden />
          <div className="min-w-0">
            <h3 className="text-base font-bold text-forest">Boost your business</h3>
            <p className="mt-1 text-sm text-muted-foreground">Revvin promotes your profile on Facebook and Instagram to people in your service area for 7 days, then sends you a results summary. {BOOST_PRICE_LINE}.</p>
            <p className="mt-1 text-sm text-muted-foreground">{BOOST_HONEST_LINE}</p>
            {open ? (
              <p className="mt-3 text-sm font-semibold">Your request is {BOOST_STATUS_LABEL[open.status].toLowerCase()}, starting {new Date(open.start_date + "T12:00:00").toLocaleDateString()}.</p>
            ) : (
              <Button asChild className="mt-3 h-11"><Link to="/boost#request">Request a Boost</Link></Button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
