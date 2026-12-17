import { useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { paths } from "../config";
import { useDraft, useOwnerImage, useServer, useSession } from "../data/hooks";
import { formatUsd } from "../data/offers";
import { messageFor, type CheckKey, type PromoCheck, type ServerOffer } from "../data/server";
import { ORDER_STATES } from "../data/share";
import { isValidDraft } from "../data/validation";
import { ExitReason, SponsoredAd, usePageTitle } from "../ui";
import Coverage from "./Coverage";

const CHECKS: Record<CheckKey, [string, string]> = {
  business: ["Business identity checked", "The business identity has not been checked yet."],
  rights: ["Property owner approved paid advertising", "Needs a published project and the property owner's approval for advertising."],
  version: ["The approved version is the current one", "An edit to this project is waiting for approval."],
  service_area: ["Phoenix-area roofing project", "Paid promotion is open for Phoenix-area roofing only."],
  creative: ["Ad text and photo fit", "The ad text or photo cannot be used as it is."],
  delivery: ["Ads can be delivered in this area", "Ad delivery cannot be confirmed for this area."],
  budget: ["Pilot ad budget is available", "The pilot's total ad budget is fully committed right now."],
  attribution: ["No partner question open", "A partner referral on this account needs a manual review before checkout."],
  single_order: ["No other open promotion for this project", "This project already has an open promotion."],
};
export function checkText(c: PromoCheck): string {
  if (c.ok) return CHECKS[c.key][0];
  if (c.key === "delivery" && c.code === "unknown") return "We could not confirm that ads can be delivered here. Checkout stays closed until that is known.";
  if (c.key === "delivery" && c.code === "unsupported_targeting") return "This area cannot be targeted by the ad provider.";
  if (c.key === "delivery" && c.code === "stopped") return "New promotions are on hold.";
  return CHECKS[c.key][1];
}

/** The server's price, shown whole. The same numbers are stored on the order. */
export function ServerOfferBox({ offer }: { offer: ServerOffer }) {
  return (
    <div className="pl-offer" data-testid="offer">
      <p className="pl-kicker">Project promotion</p>
      <p className="pl-offer-price" style={{ marginTop: 8 }}>{formatUsd(offer.total_cents)}<small>once, in US dollars</small></p>
      <dl>
        <div><dt>Ad budget</dt><dd>{formatUsd(offer.media_cents)}</dd></div>
        <div><dt>REVVIN fee</dt><dd>{formatUsd(offer.fee_cents)}</dd></div>
        <div><dt>Active</dt><dd>{offer.active_days} days</dd></div>
        <div><dt>Shown in</dt><dd>{offer.area_label}, roughly</dd></div>
      </dl>
    </div>
  );
}

export function Terms({ offer }: { offer: ServerOffer }) {
  return (
    <div className="pl-stack">
      <ul className="pl-ticks">
        <li>One business, one approved project, one area. One payment. Nothing renews or tops up.</li>
        <li>{offer.active_days} active days. Review time and pauses do not count.</li>
        <li>You can pause or stop. A stop counts as done only when the ad provider confirms it.</li>
        <li>No promised leads or jobs. An ad can run and bring no requests.</li>
      </ul>
      <p className="pl-legend">Proposed refund terms for the pilot</p>
      <ul className="pl-ticks">
        <li>Full refund if the ad is not launched within five business days of payment, or is finally rejected.</li>
        <li>If it stops early: the unused ad budget, plus the share of the fee for the active days not delivered.</li>
        <li>If it runs all {offer.active_days} days: any unused ad budget. The fee is then earned.</li>
        <li>A refund is never more than you paid.</li>
      </ul>
    </div>
  );
}

/** "Review promotion": the whole proposal and the checks, before any checkout. */
export default function Review() {
  usePageTitle("Review your promotion");
  const [params] = useSearchParams();
  const projectId = params.get("project") ?? "";
  const server = useServer();
  const session = useSession();
  const navigate = useNavigate();
  const { data: draft, isLoading: draftLoading } = useDraft();
  const valid = /^[0-9a-f-]{36}$/.test(projectId);
  const q = useQuery({ queryKey: ["pilot", "srv", "promo", session?.token ?? "", projectId], queryFn: () => server.promotionReview(session!.token, projectId), enabled: Boolean(session) && valid, staleTime: 0 });
  const photo = useOwnerImage(q.data?.creative?.asset_id ?? undefined);
  const key = useRef(crypto.randomUUID());
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  if (!valid || !session) {
    if (draftLoading) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
    if (isValidDraft(draft)) return <Navigate to={paths.claim("review")} replace />;
    return (
      <div className="pl-section"><div className="pl-wrap pl-narrow"><div className="pl-empty">
        <h1 className="pl-h2">There is no project to review.</h1>
        <p className="pl-muted">Promotion starts from one saved project.</p>
        <Link to={session ? paths.myPage() : paths.newProject()} className="pl-btn pl-btn-primary">{session ? "My projects" : "Preview my project"}</Link>
      </div></div></div>
    );
  }
  if (q.isLoading) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
  if (q.error || !q.data) return <div className="pl-section"><div className="pl-wrap pl-narrow"><p className="pl-error" role="alert">{messageFor(q.error)}</p><p><Link to={paths.myPage()} className="pl-link">My projects</Link></p></div></div>;
  const r = q.data;
  const start = async () => {
    if (busy || !agree || !r.eligible) return;
    setBusy(true); setFailure("");
    try {
      const made = await server.orderStart(session.token, r.project_id, key.current, true, r.offer);
      navigate(paths.checkout(made.order_id));
    } catch (err) { setFailure(messageFor(err)); setBusy(false); void q.refetch(); }
  };
  const open = r.order?.open ? r.order : null;
  return (
    <section className="pl-section">
      <div className="pl-wrap">
        <p style={{ marginBottom: 12 }}><Link to={paths.myProject(r.project_id)} className="pl-link">Back to the project</Link></p>
        <div className="pl-stack" style={{ marginBottom: 28, maxWidth: 680 }}>
          <p className="pl-kicker">Proposed sponsor: {r.sponsor}</p>
          <h1 className="pl-h1">Review your promotion</h1>
          <p className="pl-lede">One project, one ad, one price. This is a proposal. No ads run in this pilot.</p>
        </div>
        <div className="pl-cols">
          <div className="pl-stack-lg">
            {r.creative
              ? <div className="pl-stack">
                  <SponsoredAd ad={{ business: r.sponsor, headline: r.creative.headline, body: r.creative.body, destination: `/work/${r.slug}` }} photo={photo ? { src: photo, alt: `${r.project_type}, finished` } : null} />
                  <p className="pl-small pl-muted">Ad preview, built from the approved project only. It opens <Link to={r.destination} style={{ textDecoration: "underline", color: "var(--pl-action)" }}>this project page</Link>, marked as sponsored, with no other businesses on it.</p>
                </div>
              : <p className="pl-note">There is no ad to preview yet. The ad is built from the approved, published project.</p>}
            <Coverage projectArea={r.creative?.headline ?? ""} areaLabel={r.offer.area_label} />
          </div>
          <div className="pl-stack-lg">
            <ServerOfferBox offer={r.offer} />
            <Terms offer={r.offer} />
            <div className="pl-stack">
              <p className="pl-legend">Checks before checkout</p>
              <ul className="pl-checks">{r.checks.map((c) => <li key={c.key} data-ok={c.ok}>{checkText(c)}</li>)}</ul>
            </div>
            {open ? (
              <div className="pl-panel">
                <p><strong>This project has a promotion in progress.</strong> {ORDER_STATES[open.state]}.</p>
                <p><Link to={open.state === "payment_pending" ? paths.checkout(open.id) : paths.order(open.id)} className="pl-btn pl-btn-primary">{open.state === "payment_pending" ? "Go to test checkout" : "Open the promotion"}</Link></p>
              </div>
            ) : (
              <>
                {!r.eligible && <p className="pl-note">Checkout is closed until every check passes. The free page works without it.</p>}
                <label className="pl-check"><input type="checkbox" checked={agree} disabled={!r.eligible} onChange={(e) => setAgree(e.target.checked)} /><span>I want one promotion for this project at {formatUsd(r.offer.total_cents)}. It is a single payment and nothing renews.</span></label>
                {failure && <p className="pl-error" role="alert">{failure}</p>}
                <p className="pl-actions"><button type="button" className="pl-btn pl-btn-primary" onClick={() => void start()} disabled={busy || !agree || !r.eligible}>Continue to test checkout</button></p>
                <p className="pl-small pl-muted">The next step is a payment simulator. No card is asked for and no money moves.</p>
                <ExitReason />
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
