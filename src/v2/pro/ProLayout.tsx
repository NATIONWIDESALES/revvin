import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { FolderOpen, Megaphone, Inbox, BarChart3, Store } from "lucide-react";
import { useAccount, useLeads, useRepo } from "../data/hooks";
import type { ProfileInput } from "../data/types";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button, Logo } from "../ui";
import { Loading } from "../pages/NotFound";

/** Invented details for looking around without filling in the form. */
export const SAMPLE_PROFILE: ProfileInput = {
  name: "Northbank Paving (sample)", tradeSlugs: ["hardscaping-paving", "concrete"], citySlug: "maple-ridge", otherCitySlugs: ["langley", "coquitlam"],
  phone: "604-555-0150", email: "owner@northbank.example", initials: "NP", logo: "", about: "A sample business for looking around this preview. Paver patios and driveways east of the Pitt River.",
};

function Gate() {
  usePageTitle("My business");
  const repo = useRepo();
  const sample = useMutation({ mutationFn: () => repo.createAccount(SAMPLE_PROFILE) });
  return (
    <div className="r2-section"><div className="r2-wrap r2-narrow" style={{ display: "grid", gap: 18, justifyItems: "start" }}>
      <p className="r2-kicker r2-kicker-clay">Contractor app</p>
      <h1 className="r2-h1">Set up a business to look around.</h1>
      <p className="r2-lede">This preview has no real sign-in. A business you set up here lives in this browser tab and is cleared by a reload.</p>
      <div className="r2-inline-actions">
        <Button asChild><Link to={paths.prosStart()}>Set up my business</Link></Button>
        <Button variant="secondary" disabled={sample.isPending} onClick={() => sample.mutate()}>Use a sample business</Button>
      </div>
      <p className="r2-small r2-muted">The sample business is in Maple Ridge, BC, so its prices show in Canadian dollars.</p>
    </div></div>
  );
}

const NAV = [
  { to: paths.pro(), label: "Projects", icon: FolderOpen, end: true },
  { to: paths.proBoosts(), label: "Boosts", icon: Megaphone },
  { to: paths.proRequests(), label: "Requests", icon: Inbox },
  { to: paths.proInsights(), label: "Insights", icon: BarChart3 },
  { to: paths.proAccount(), label: "Account", icon: Store, also: [paths.proProfile(), paths.proBilling(), paths.proWebsite(), paths.proGrowth()] },
];

/** The contractor app: a side list on wide screens, a bottom bar on a phone. */
export default function ProLayout() {
  const { data: account, isLoading } = useAccount();
  const { data: leads } = useLeads();
  const { pathname } = useLocation();
  if (isLoading) return <Loading />;
  if (!account) return <Gate />;
  const fresh = (leads ?? []).filter((l) => l.stage === "new").length;
  return (
    <div className="r2-wrap r2-pro">
      <aside className="r2-pro-side">
        <div className="r2-pro-id">
          <Logo contractor={account.contractor} />
          <div><p className="r2-pro-name">{account.contractor.name}</p><p className="r2-small r2-muted">Simulated sign-in</p></div>
        </div>
        <nav className="r2-pro-nav" aria-label="My business">
          {NAV.map(({ to, label, icon: Icon, end, also }) => (
            <NavLink key={to} to={to} end={end} data-active={also?.some((p) => pathname.startsWith(p)) || undefined}>
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>{label}</span>
              {label === "Requests" && fresh > 0 && <span className="r2-count" aria-label={`${fresh} new`}>{fresh}</span>}
            </NavLink>
          ))}
        </nav>
        <Link className="r2-link r2-pro-public" to={paths.company(account.contractor.slug)}>See my public page</Link>
      </aside>
      <div className="r2-pro-main"><Outlet /></div>
    </div>
  );
}
