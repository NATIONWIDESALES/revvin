import { Link, useNavigate } from "react-router-dom";
import { useAccount, useCatalog, useJobDraft, useRepo } from "../data/hooks";
import type { JobDraft, ProAccount, Project } from "../data/types";
import { EMPTY_PROFILE, ProfileForm } from "../features/profile";
import { initialsFor } from "../data/validation";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button } from "../ui";
import { Loading } from "./NotFound";

export default function ProsStart() {
  usePageTitle("Set up your business", "Set up a free REVVIN page for your contracting business.");
  const repo = useRepo();
  const navigate = useNavigate();
  const catalog = useCatalog();
  const account = useAccount();
  const draft = useJobDraft();
  if (!catalog || account.isLoading || draft.isLoading) return <Loading />;

  if (account.data) {
    return (
      <div className="r2-section"><div className="r2-wrap r2-narrow" style={{ display: "grid", gap: 16, justifyItems: "start" }}>
        <h1 className="r2-h1">{account.data.contractor.name} is set up.</h1>
        <p className="r2-lede">This tab already has a simulated business. Change its details under Profile.</p>
        <Button asChild><Link to={paths.pro()}>Go to my business</Link></Button>
      </div></div>
    );
  }
  const d = draft.data;
  const initial = d ? { ...EMPTY_PROFILE, name: d.businessName, initials: initialsFor(d.businessName), citySlug: d.job.citySlug, tradeSlugs: [catalog.service(d.job.serviceSlug)?.tradeSlug ?? ""].filter(Boolean) } : EMPTY_PROFILE;
  return (
    <div className="r2-wrap r2-narrow">
      <header className="r2-page-head" style={{ display: "grid", gap: 10 }}>
        <p className="r2-kicker r2-kicker-clay">Free page</p>
        <h1 className="r2-h1">Set up your business.</h1>
        <p className="r2-lede">This makes your free REVVIN page. No card is asked for.</p>
        <p className="r2-notice">This preview has no real sign-in. The business you set up here lives in this browser tab and is cleared by a reload. No email is sent.</p>
        {d && <p className="r2-notice">Your job from the preview tool, "{d.job.title}", comes with you{d.intent === "boost" ? " and opens for boosting next." : d.intent === "page" ? " and goes on your free page." : "."}</p>}
      </header>
      <div style={{ paddingBottom: 56 }}>
        <ProfileForm catalog={catalog} initial={initial} submitLabel="Create my free page" onSave={(input) => repo.createAccount(input)}
          onSaved={(result) => {
            const { carried, intent } = result as { account: ProAccount; carried: Project | null; intent: JobDraft["intent"] };
            navigate(carried && intent === "boost" ? paths.proBoost(carried.id) : paths.pro());
          }} />
      </div>
    </div>
  );
}
