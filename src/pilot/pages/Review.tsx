import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { paths } from "../config";
import { useAccount, useDraft, useOffer, usePhotoUrl, useProjects, useRefresh, useRepo } from "../data/hooks";
import { adFromDraft, pageFromDraft } from "../data/model";
import { isPaidEligible, isValidDraft } from "../data/validation";
import { OfferBox, SponsoredAd, usePageTitle } from "../ui";

/** Where "Review promotion" lands. It shows the whole offer; payment belongs to a later pilot step. */
export default function Review() {
  usePageTitle("Review your promotion");
  const [params] = useSearchParams();
  const repo = useRepo();
  const refresh = useRefresh();
  const navigate = useNavigate();
  const offer = useOffer();
  const { data: account, isLoading: a } = useAccount();
  const { data: draft, isLoading: b } = useDraft();
  const { data: projects, isLoading: c } = useProjects();
  const [busy, setBusy] = useState(false);
  const projectId = params.get("project");
  const saved = projectId ? projects?.find((p) => p.id === projectId) ?? null : null;
  const subject = saved ?? (isValidDraft(draft) ? draft : null);
  const photoUrl = usePhotoUrl(subject?.photoId);
  if (a || b || c) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
  if (!subject) {
    return (
      <div className="pl-section"><div className="pl-wrap pl-narrow"><div className="pl-empty">
        <h1 className="pl-h2">There is no project to review.</h1>
        <p className="pl-muted">Start with one finished job.</p>
        <Link to={paths.newProject()} className="pl-btn pl-btn-primary">Preview my project</Link>
      </div></div></div>
    );
  }
  if (!account) return <Navigate to={paths.claim("review")} replace />;
  const eligible = isPaidEligible(subject);
  const page = pageFromDraft(subject, photoUrl, null);
  const saveFree = async () => {
    if (busy) return;
    setBusy(true);
    await repo.saveDraftAsProject();
    await refresh();
    navigate(paths.myPage(), { replace: true, state: { saved: true } });
  };
  return (
    <section className="pl-section">
      <div className="pl-wrap">
        <div className="pl-stack" style={{ marginBottom: 32 }}>
          <p className="pl-kicker">{account.businessName}</p>
          <h1 className="pl-h1">Review your promotion</h1>
          <p className="pl-lede">One project, one ad, one price. Check it before anything else happens.</p>
        </div>
        <div className="pl-split pl-split-top">
          <div className="pl-stack">
            <SponsoredAd ad={adFromDraft(subject)} photo={page.photo} />
            <p className="pl-small pl-muted">A proposed sponsored placement for {page.title}. The setup is a simulation until REVVIN confirms it.</p>
          </div>
          <div className="pl-stack-lg">
            {eligible && offer
              ? <OfferBox offer={offer} />
              : <p className="pl-note">Paid promotion is open for Phoenix-area roofing first. This project can be saved to your free page today.</p>}
            {eligible && (
              <ol className="pl-steps" style={{ gridTemplateColumns: "1fr" }}>
                <li><div><strong>You approve the project and the ad.</strong><span className="pl-muted">You can still edit both.</span></div></li>
                <li><div><strong>REVVIN checks it.</strong><span className="pl-muted">Nothing runs before that.</span></div></li>
                <li><div><strong>The ad is active for {offer?.activeDays ?? 7} days.</strong><span className="pl-muted">Then it stops. It does not renew.</span></div></li>
              </ol>
            )}
            <p className="pl-note">Payment is not part of this pilot step. Nothing is charged and no ad runs.</p>
            <p className="pl-actions">
              {saved
                ? <Link to={paths.myPage()} className="pl-btn pl-btn-primary">Back to my page</Link>
                : <>
                    <button type="button" className="pl-btn pl-btn-primary" onClick={() => void saveFree()} disabled={busy}>Save free project</button>
                    <Link to={paths.newProject()} className="pl-link">Edit project</Link>
                  </>}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
