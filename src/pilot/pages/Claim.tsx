import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { paths } from "../config";
import { visitorId } from "../data/session";
import { useDraft, useRepo, useSaveDraftToServer, useServer, useSession, useSwitchSession } from "../data/hooks";
import { FIXTURES } from "../data/session";
import { messageFor } from "../data/server";
import { isValidDraft } from "../data/validation";
import { usePageTitle } from "../ui";

/** Stands in for sign-in or business claim. One tap, no email, no password. The draft is carried through. */
export default function Claim() {
  usePageTitle("Claim your business");
  const [params] = useSearchParams();
  const next = params.get("next") === "review" ? "review" : "save";
  const server = useServer();
  const repo = useRepo();
  const session = useSession();
  const switchSession = useSwitchSession();
  const saveToServer = useSaveDraftToServer();
  const navigate = useNavigate();
  const { data: draft, isLoading } = useDraft();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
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
    setBusy(true); setFailure("");
    try {
      let who = session;
      if (!who) {
        who = await server.createBusiness(draft.businessName.trim(), draft.trade, draft.metro, [draft.area.trim()]);
        switchSession(who);
        // Ties the new business to this browser's anonymous id, so its first source is known. A failure leaves the source unknown.
        await server.acquisitionLink(who.token, visitorId()).catch(() => undefined);
        // A tester who chose the comparison offer keeps it through checkout. Only the tester role can set it.
        if ((await repo.getOffer()) === "A") await server.simAct(FIXTURES.tester, "assign_offer", who.business.id, "A");
      }
      // The project is saved privately either way. Review then shows what is still needed before any checkout.
      const saved = await saveToServer(who, draft);
      if (next === "save") navigate(paths.myProject(saved.project_id), { replace: true, state: { saved: true } });
      else navigate(paths.review(saved.project_id), { replace: true });
    } catch (err) {
      setFailure(messageFor(err));
      setBusy(false);
    }
  };
  const name = session?.business.name ?? draft.businessName.trim();
  return (
    <section className="pl-section">
      <div className="pl-wrap pl-narrow pl-stack-lg">
        <div className="pl-stack">
          <p className="pl-kicker">Tester sign-in</p>
          <h1 className="pl-h1">{session ? `Continue as ${name}` : `Claim ${name}`}</h1>
          <p className="pl-lede">{next === "save" ? "Save this project privately. No card is needed, and nothing is published yet." : "Save this project privately and review its promotion. Nothing is charged."}</p>
        </div>
        <p className="pl-note">In the live product this is the normal REVVIN sign-in or business claim. In the pilot, one tap stands in for it. No email, password or card, and nothing is sent.</p>
        <p className="pl-muted">Your project is waiting: <strong style={{ color: "var(--pl-ink)" }}>{draft.projectType.trim()}</strong></p>
        {failure && <p className="pl-error" role="alert">{failure}</p>}
        <p className="pl-actions">
          <button type="button" className="pl-btn pl-btn-primary" onClick={() => void go()} disabled={busy}>{busy ? "Saving..." : session ? "Continue" : "Continue as the owner"}</button>
          <Link to={paths.preview()} className="pl-link">Back to the preview</Link>
        </p>
      </div>
    </section>
  );
}
