import { Button } from "@/components/ui/button";
import { TEAM_HEADING, TEAM_BIO } from "@/config/brand";
import { SETUP_CALL_URL } from "@/config/setupCall";
import { track } from "@/lib/track";

const TeamSection = () => (
  <section id="team" aria-labelledby="team-heading" className="mk-section scroll-mt-20">
    <div className="mk-wrap">
      <div className="grid gap-8 rounded-2xl border border-line bg-card p-7 sm:p-10 md:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] md:gap-14">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-green">The team behind Revvin</p>
        <h2 id="team-heading" className="mt-3 max-w-[22ch] font-display text-[clamp(30px,3.2vw,44px)] font-bold leading-[1.05] text-forest [text-wrap:balance]">{TEAM_HEADING}</h2>
      </div>
      <div className="min-w-0">
        <p className="max-w-[36em] text-lg leading-relaxed text-muted-foreground">{TEAM_BIO}</p>
        <p className="mt-6 font-bold text-foreground">The Revvin team</p>
        {SETUP_CALL_URL && (
          <Button size="lg" variant="line" className="mt-7 h-auto min-h-14 w-full whitespace-normal py-3 sm:w-auto" asChild>
            <a href={SETUP_CALL_URL} target="_blank" rel="noopener noreferrer" onClick={() => track("cta_clicked", { cta: "home_founder_call" })}>
              Book a free 30-minute setup call
            </a>
          </Button>
        )}
      </div>
      </div>
    </div>
  </section>
);

export default TeamSection;
