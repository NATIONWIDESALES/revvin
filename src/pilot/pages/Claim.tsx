import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { paths } from "../config";
import { useAccount, useDraft, useRefresh, useRepo } from "../data/hooks";
import { isValidDraft } from "../data/validation";
import { usePageTitle } from "../ui";

/** Stands in for sign-in or business claim. One tap, no email, no password. The draft is carried through. */
export default function Claim() {
  usePageTitle("Claim your business");
  const [params] = useSearchParams();
  const next = params.get("next") === "review" ? "review" : "save";
  const repo = useRepo();
  const refresh = useRefresh();
  const navigate = useNavigate();
  const { data: draft, isLoading } = useDraft();
  const { data: account } = useAccount();
  const [busy, setBusy] = useState(false);
  if (isLoading) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
  if (!isValidDraft(draft)) {
    return (
      <div className="pl-section"><div className="pl-wrap pl-narrow"><div className="pl-empty">
        <h1 className="pl-h2">There is no project to continue with.</h1>
        <p className="pl-muted">Start with one finished job. It takes a few minutes.</p>
        <Link to={paths.newProject()} className="pl-btn pl-btn-primary">Preview my project</Link>
      </div></div></div>
    );
  }
  const go = async () => {
    if (busy) return;
    setBusy(true);
    await repo.claim(draft.businessName);
    if (next === "save") {
      await repo.saveDraftAsProject();
      await refresh();
      navigate(paths.myPage(), { replace: true, state: { saved: true } });
    } else {
      await refresh();
      navigate(paths.review(), { replace: true });
    }
  };
  const name = account?.businessName ?? draft.businessName.trim();
  return (
    <section className="pl-section">
      <div className="pl-wrap pl-narrow pl-stack-lg">
        <div className="pl-stack">
          <p className="pl-kicker">Tester sign-in</p>
          <h1 className="pl-h1">{account ? `Continue as ${name}` : `Claim ${name}`}</h1>
          <p className="pl-lede">{next === "save" ? "Save this project to your free page. No card is needed." : "Review the promotion for this project. Nothing is charged in this step."}</p>
        </div>
        <p className="pl-note">In the live product this is the normal REVVIN sign-in or business claim. In the pilot, one tap stands in for it. No email, password or card, and nothing is sent.</p>
        <p className="pl-muted">Your project is waiting: <strong style={{ color: "var(--pl-ink)" }}>{draft.projectType.trim()}</strong></p>
        <p className="pl-actions">
          <button type="button" className="pl-btn pl-btn-primary" onClick={() => void go()} disabled={busy}>{account ? "Continue" : "Continue as the owner"}</button>
          <Link to={paths.preview()} className="pl-link">Back to the preview</Link>
        </p>
      </div>
    </section>
  );
}
