import { useState } from "react";
import { Link } from "react-router-dom";
import { Car, Home, Building2, Radio } from "lucide-react";
import { track } from "@/lib/track";

// Example rewards only. Real estate and mortgage show no amounts until the
// owner confirms consumer referral rewards are allowed there (RESPA).
const GROUPS = [
  {
    id: "home", label: "Home services", icon: Home,
    blurb: "Past customers send neighbors your way. You pay a fixed reward once the job is done and paid.",
    rows: [["Solar or roof install", "$500"], ["HVAC system replacement", "$250"], ["Windows and doors", "$200"], ["Plumbing, cleaning or pest control", "$50"]],
  },
  {
    id: "auto", label: "Auto and detailing", icon: Car,
    blurb: "Buyers and regulars refer friends. Set one reward for a sold car and a smaller one for service work.",
    rows: [["Vehicle sale", "$150"], ["Full detail package", "$40"], ["Repair or service visit", "$25"]],
  },
  {
    id: "telecom", label: "Telecom and door to door", icon: Radio,
    blurb: "Give every rep and every happy customer a trackable link, and see who brought each sale.",
    rows: [["Fiber or internet install", "$150"], ["Security or smart home system", "$100"], ["Door-to-door sale", "$75"]],
  },
  {
    id: "realty", label: "Real estate and mortgage", icon: Building2,
    blurb: "Realtors and loan officers can use a branded page and QR code to collect introductions from their network.",
    rows: [["Buyer or seller introduction", null], ["Home loan introduction", null]],
  },
] as const;

export default function IndustryShowcase() {
  const [active, setActive] = useState<(typeof GROUPS)[number]["id"]>("home");
  const g = GROUPS.find((x) => x.id === active)!;
  return (
    <section className="mk-section" aria-labelledby="industries-heading">
      <div className="mk-wrap">
        <h2 id="industries-heading" className="mk-h2">Built for businesses that grow by word of mouth</h2>
        <p className="mk-intro">Pick your industry to see how a reward could look. You set your own amount.</p>
        <div className="mt-8 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Industries">
          {GROUPS.map((x) => {
            const Icon = x.icon;
            const on = x.id === active;
            return (
              <button key={x.id} type="button" role="tab" aria-selected={on} aria-controls="industry-panel"
                onClick={() => { setActive(x.id); track("cta_clicked", { cta: `home_industry_${x.id}` }); }}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${on ? "border-forest bg-forest text-primary-foreground" : "border-line bg-card text-foreground hover:border-forest/40"}`}>
                <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />{x.label}
              </button>
            );
          })}
        </div>
        <div id="industry-panel" role="tabpanel" aria-label={g.label} className="mt-5 grid gap-6 rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8 lg:grid-cols-[.9fr_1.1fr]">
          <div className="min-w-0">
            <h3 className="font-display text-2xl font-bold tracking-tight">{g.label}</h3>
            <p className="mt-3 text-muted-foreground">{g.blurb}</p>
            <Link to="/signup" onClick={() => track("cta_clicked", { cta: `home_industry_start_${g.id}` })} className="mt-5 inline-block font-semibold text-forest underline underline-offset-4">Start free</Link>
          </div>
          <div className="min-w-0">
            <ul className="divide-y divide-line rounded-xl border border-line">
              {g.rows.map(([name, amt]) => (
                <li key={name} className="flex items-center justify-between gap-4 px-4 py-3">
                  <span>{name}</span>
                  {amt ? <span className="font-display text-lg font-bold tabular-nums text-forest">{amt}</span> : <span className="text-sm text-muted-foreground">No reward amount shown</span>}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
              {g.id === "realty" ? "Rules on referral rewards differ for real estate and mortgage. Check what applies to you before offering one." : "Example rewards, not real businesses. You choose the amount and pay it directly to the referrer."}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
