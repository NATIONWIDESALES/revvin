import { useAccount, useCatalog, useJobDraft } from "../data/hooks";
import { JobStudio } from "../features/job";
import { usePageTitle } from "../Shell";
import { Loading } from "./NotFound";

export default function ProsTry() {
  usePageTitle("See your job as an ad", "Add a finished job and see it as a REVVIN ad, a story frame and a project page. Free, with no sign-in.");
  const catalog = useCatalog();
  const draft = useJobDraft();
  const account = useAccount();
  if (!catalog || draft.isLoading || account.isLoading) return <Loading />;
  return (
    <div className="r2-wrap r2-wrap-wide">
      <header className="r2-page-head" style={{ display: "grid", gap: 10 }}>
        <p className="r2-kicker r2-kicker-clay">Free preview</p>
        <h1 className="r2-h1">See your job as an ad.</h1>
        <p className="r2-lede">Add a finished job. The ad, the story frame and the page it links to appear beside the form and change as you type. No sign-in.</p>
      </header>
      <JobStudio mode="try" catalog={catalog} initial={draft.data?.job} initialName={draft.data?.businessName} />
    </div>
  );
}
