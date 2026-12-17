import { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { paths } from "../config";
import { costPerValidCents } from "../data/economics";
import { useDraft, useMyBusiness, useSaveDraft, useServer, useSession } from "../data/hooks";
import { formatUsd } from "../data/offers";
import { emptyDraft } from "../data/repository";
import type { ResultsView } from "../data/server";
import { activeDaysText, ORDER_STATES, REQUEST_CLASSES, SOURCE_GROUPS } from "../data/share";
import type { ProjectDraft } from "../data/types";
import { usePageTitle } from "../ui";
import NotFound from "./NotFound";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const moment = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
/** A figure nobody observed is shown as unknown, never as a zero. */
export const known = (v: number | null | undefined, format: (n: number) => string = (n) => n.toLocaleString("en-US")) => (v === null || v === undefined ? "Unknown" : format(v));

export function deliveryText(r: Pick<ResultsView, "delivery_started_at" | "delivery_ended_at">): string {
  if (!r.delivery_started_at) return "The ad has not run";
  return r.delivery_ended_at ? `${day(r.delivery_started_at)} to ${day(r.delivery_ended_at)}` : `${day(r.delivery_started_at)} to now, still running`;
}

const EXCLUDED = ["duplicate_30d", "spam_or_invalid", "existing_opportunity", "not_decision_maker", "other_service"] as const;

/** A contractor's results for one promotion. Only what was recorded is shown. */
export default function Results() {
  const { order } = useParams();
  const server = useServer();
  const session = useSession();
  const navigate = useNavigate();
  const { data: mine } = useMyBusiness();
  const { data: stored } = useDraft();
  const saveDraft = useSaveDraft();
  const [busy, setBusy] = useState(false);
  const ok = Boolean(session) && /^[0-9a-f-]{36}$/.test(order ?? "");
  const { data: r, isLoading, error } = useQuery({ queryKey: ["pilot", "srv", "results", session?.token ?? "", order ?? ""], queryFn: () => server.results(session!.token, order!), enabled: ok, staleTime: 0 });
  usePageTitle("Promotion results");
  if (!session) return <Navigate to={paths.pros()} replace />;
  if (isLoading) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
  if (error || !r) return <NotFound />;

  const perValid = costPerValidCents(r.net_cents, r.paid.valid);
  const excluded = EXCLUDED.filter((k) => r.paid[k] > 0);
  // A reorder starts with the business and nothing else: a new job, new permission and a new confirmation at checkout.
  const another = async () => {
    if (busy) return;
    setBusy(true);
    const inProgress = stored && (stored.projectType.trim() || stored.photoId);
    if (!inProgress) await saveDraft(emptyDraft({ businessName: mine?.name ?? session.business.name, trade: (mine?.trade ?? "") as ProjectDraft["trade"], metro: (mine?.metro ?? "") as ProjectDraft["metro"] }));
    navigate(paths.newProject());
  };
  return (
    <section className="pl-section"><div className="pl-wrap pl-narrow pl-stack-lg" style={{ maxWidth: 760 }}>
      <p><Link to={paths.order(r.order_id)} className="pl-link">Back to the promotion</Link></p>
      <div className="pl-stack">
        <p className="pl-kicker">Results</p>
        <h1 className="pl-h1">{r.headline}</h1>
        <p className="pl-meta"><span><b>Business</b> {r.business}</span><span><b>Status</b> {ORDER_STATES[r.state]}</span></p>
        <p className="pl-actions" style={{ gap: 8 }}>{r.sample && <span className="pl-chip" data-tone="warn">Sample record</span>}<span className="pl-chip">Simulation, no ads ran</span></p>
        <p className="pl-small pl-muted">Figures as of {moment(r.cutoff)}. Only what was recorded is shown. Anything not measured says so.</p>
      </div>

      <div className="pl-stack">
        <h2 className="pl-h3">Cost per valid request</h2>
        <p className="pl-figure" data-testid="cost-per-valid">{perValid === null ? "No valid requests" : formatUsd(perValid)}</p>
        <p className="pl-small pl-muted">{perValid === null ? "There is no cost per request to show until one request is valid." : `${formatUsd(r.net_cents)} paid after refunds, divided by ${r.paid.valid} valid ${r.paid.valid === 1 ? "request" : "requests"}.`} This uses the full price you paid, not the ad spend alone.</p>
        {r.paid.unreviewed > 0 && <p className="pl-note">{r.paid.unreviewed} {r.paid.unreviewed === 1 ? "request has" : "requests have"} not been checked yet, so this can change. <Link to={paths.inbox()}>Check requests</Link></p>}
        {r.refunds_pending_cents > 0 && <p className="pl-note">A refund of {formatUsd(r.refunds_pending_cents)} is due and not settled yet. It is not taken off until it settles.</p>}
      </div>

      <div className="pl-stack">
        <h2 className="pl-h3">Delivery</h2>
        <dl className="pl-sums">
          <div><dt>Active delivery dates</dt><dd>{deliveryText(r)}</dd></div>
          <div><dt>Active time</dt><dd>{r.delivery_started_at ? activeDaysText(r.active_seconds, r.active_days) : "None"}</dd></div>
          <div><dt>Example coverage</dt><dd>{r.area_label}, roughly</dd></div>
        </dl>
      </div>

      <div className="pl-stack">
        <h2 className="pl-h3">Money</h2>
        <dl className="pl-sums">
          <div><dt>Paid, once</dt><dd>{formatUsd(r.paid_cents)}</dd></div>
          <div><dt>Ad budget in the price</dt><dd>{formatUsd(r.media_cents)}</dd></div>
          <div><dt>Ad spend confirmed</dt><dd>{r.spend_cents === null ? (r.delivery_started_at ? "Unknown, not confirmed yet" : "None, the ad has not run") : formatUsd(r.spend_cents)}</dd></div>
          <div><dt>REVVIN fee</dt><dd>{formatUsd(r.fee_cents)}</dd></div>
          <div><dt>Credits</dt><dd>{r.credits_cents > 0 ? formatUsd(r.credits_cents) : "None issued"}</dd></div>
          <div><dt>Refunds settled</dt><dd>{r.refunds_settled_cents > 0 ? formatUsd(r.refunds_settled_cents) : "None"}</dd></div>
          {r.refunds_pending_cents > 0 && <div><dt>Refunds due, not settled</dt><dd>{formatUsd(r.refunds_pending_cents)}</dd></div>}
          <div><dt>Net price</dt><dd>{formatUsd(r.net_cents)}</dd></div>
        </dl>
        {r.spend_confirmed_at && <p className="pl-small pl-muted">Ad spend as confirmed on {moment(r.spend_confirmed_at)}.</p>}
        <p className="pl-small pl-muted">Simulated ledger. No money has moved.</p>
      </div>

      <div className="pl-stack">
        <h2 className="pl-h3">What the promotion did</h2>
        <dl className="pl-sums">
          <div><dt>Impressions</dt><dd>{r.impressions === null ? (r.delivery_started_at ? "Unknown, not reported" : "None, the ad has not run") : r.impressions.toLocaleString("en-US")}</dd></div>
          <div><dt>Landing visits</dt><dd>{r.delivery_started_at ? known(r.landing_visits) : "None, the ad has not run"}</dd></div>
          <div><dt>Phone reveals</dt><dd>Not measured</dd></div>
          <div><dt>Forms sent</dt><dd>{r.paid.forms}</dd></div>
          <div><dt>Two-way conversations</dt><dd>{r.paid.two_way}{r.paid.two_way_unknown > 0 ? `, ${r.paid.two_way_unknown} not recorded` : ""}</dd></div>
          <div><dt>Valid requests</dt><dd>{r.paid.valid}</dd></div>
          <div><dt>Unanswered</dt><dd>{r.paid.unanswered}</dd></div>
          <div><dt>Not checked yet</dt><dd>{r.paid.unreviewed}</dd></div>
          {excluded.map((k) => <div key={k}><dt>Excluded: {REQUEST_CLASSES[k].toLowerCase()}</dt><dd>{r.paid[k]}</dd></div>)}
          <div><dt>Estimates issued</dt><dd>{r.paid.estimates}</dd></div>
          <div><dt>Paid jobs</dt><dd>{r.paid.won}</dd></div>
          <div><dt>Job value</dt><dd>Not recorded</dd></div>
        </dl>
        <p className="pl-small pl-muted">A request is valid only when you reached a decision-maker who allowed contact about this kind of work in the agreed area. Spam, people you were already quoting and repeats within 30 days are left out. Project pages show no phone number in this pilot, so phone reveals are not measured.</p>
      </div>

      <div className="pl-stack">
        <h2 className="pl-h3">Where requests came from</h2>
        <table className="pl-table">
          <thead><tr><th scope="col">Source</th><th scope="col">Visits</th><th scope="col">Requests</th><th scope="col">Valid</th></tr></thead>
          <tbody>{r.sources.map((s) => <tr key={s.group}><th scope="row">{SOURCE_GROUPS[s.group]}</th><td>{known(s.visits)}</td><td>{s.requests}</td><td>{s.valid}</td></tr>)}</tbody>
        </table>
        <p className="pl-small pl-muted">Counted for this project since {r.delivery_started_at ? "the ad started" : "the order was created"}. Only the first row is the promotion you paid for. The others are your own sharing and people who found the project themselves.</p>
      </div>

      <div className="pl-stack">
        <h2 className="pl-h3">Next</h2>
        <p className="pl-actions" style={{ gap: "10px 12px" }}>
          <Link to={`${paths.myProject(r.project_id)}#share`} className="pl-btn pl-btn-primary">Use this in an estimate</Link>
          <button type="button" className="pl-btn pl-btn-quiet" onClick={() => void another()} disabled={busy}>Promote another project</button>
        </p>
        <p className="pl-small pl-muted">The project page stays yours to share while its permission stands. Another promotion starts with a new job, its own permission from the property owner and a new confirmation at checkout. Nothing is carried over except your business.</p>
      </div>
    </div></section>
  );
}
