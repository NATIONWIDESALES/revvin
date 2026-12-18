import { useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { paths } from "../config";
import { useServer, useSession } from "../data/hooks";
import { formatUsd } from "../data/offers";
import { messageFor, type OrderView } from "../data/server";
import { activeDaysText, ORDER_STATES, REFUND_KINDS } from "../data/share";
import { usePageTitle } from "../ui";
import NotFound from "./NotFound";
import { OrderAd } from "./OrderAd";

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function useOrder(id: string | undefined) {
  const server = useServer();
  const session = useSession();
  const ok = Boolean(session) && /^[0-9a-f-]{36}$/.test(id ?? "");
  return useQuery({ queryKey: ["pilot", "srv", "order", session?.token ?? "", id ?? ""], queryFn: () => server.orderView(session!.token, id!), enabled: ok, staleTime: 0 });
}

export function Sums({ o }: { o: Pick<OrderView, "total_cents" | "media_cents" | "fee_cents" | "active_days" | "area_label" | "sponsor"> }) {
  return (
    <dl className="pl-sums">
      <div><dt>Sponsor</dt><dd>{o.sponsor}</dd></div>
      <div><dt>Ad budget</dt><dd>{formatUsd(o.media_cents)}</dd></div>
      <div><dt>REVVIN fee</dt><dd>{formatUsd(o.fee_cents)}</dd></div>
      <div><dt>Total, once, in US dollars</dt><dd>{formatUsd(o.total_cents)}</dd></div>
      <div><dt>Active</dt><dd>{o.active_days} days</dd></div>
      <div><dt>Example coverage</dt><dd>{o.area_label}, roughly</dd></div>
    </dl>
  );
}

/** The payment simulator. Loading or reloading this page never pays; only the button does, once. */
export function Checkout() {
  usePageTitle("Test checkout");
  const { id } = useParams();
  const server = useServer();
  const session = useSession();
  const navigate = useNavigate();
  const { data: o, isLoading, isFetching, error } = useOrder(id);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  if (!session) return <Navigate to={paths.pros()} replace />;
  const payable = o?.state === "payment_pending" && o.payment?.status === "pending";
  // An older copy of the order is never trusted to decide anything: wait for the server's answer.
  if (isLoading || (isFetching && !payable && !busy)) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
  if (error || !o) return <NotFound />;
  if (!payable) return <Navigate to={paths.order(o.id)} replace />;
  const pay = async () => {
    if (busy) return;
    setBusy(true); setFailure("");
    try {
      await server.checkoutPay(session.token, o.id);
      // The result is read from the server on the next page. Arriving there proves nothing.
      navigate(paths.order(o.id), { replace: true });
    } catch (err) { setFailure(messageFor(err)); setBusy(false); }
  };
  return (
    <section className="pl-section"><div className="pl-wrap pl-narrow pl-stack-lg">
      <div className="pl-stack">
        <p className="pl-kicker">Step 2 of 2</p>
        <h1 className="pl-h1">Test checkout</h1>
        <p className="pl-lede">{o.creative.headline}</p>
      </div>
      <div className="pl-stack">
        <OrderAd creative={o.creative} sponsor={o.sponsor} destination={o.destination} projectType={o.creative.headline} />
        <p className="pl-small pl-muted">The ad as stored on this order. It is not changed by later edits to the project.</p>
      </div>
      <Sums o={o} />
      <div className="pl-sim">
        <p><strong>Payment simulator.</strong> This stands in for a card payment. No card is asked for, no money moves and no ad is submitted.</p>
        {failure && <p className="pl-error" role="alert">{failure}</p>}
        <p className="pl-actions"><button type="button" className="pl-btn pl-btn-primary" onClick={() => void pay()} disabled={busy}>{busy ? "Working..." : `Complete test payment of ${formatUsd(o.total_cents)}`}</button></p>
        <p className="pl-small pl-muted">One tap, one test payment. Nothing recurs.</p>
      </div>
      <p><Link to={paths.order(o.id)} className="pl-link">Not now</Link></p>
    </div></section>
  );
}

function stateNote(o: OrderView): string {
  if (o.state === "payment_pending") return o.payment?.status === "processing" ? "The payment was sent to the test processor. It is not confirmed yet, so this is not treated as paid." : "Checkout was started and not finished. Nothing was charged.";
  if (o.state === "eligible" && o.payment?.status === "failed") return "The test payment failed. Nothing was charged.";
  if (o.state === "pause_requested") return o.pending_action === "stop" ? "A stop was requested. It is not stopped until the ad provider confirms. The ad may still be showing." : "A pause was requested. It is not paused until the ad provider confirms.";
  switch (o.state) {
    case "awaiting_rights": return "The property owner's permission for advertising is missing or was withdrawn. Nothing can run.";
    case "paid": return "Paid in the simulator. REVVIN checks the project before anything is submitted.";
    case "in_review": return "Submitted to the simulated ad provider for review. Active days have not started.";
    case "scheduled": return "Approved. Delivery has not started, so no active time has been used.";
    case "delivering": return "The simulated ad is running.";
    case "paused": return "Paused. Paused time does not use up active days.";
    case "rejected": return "The ad was rejected. A full refund is due.";
    case "completed": return "All active days were delivered.";
    case "stopped": return o.stop_reason === "permission_lost" ? "Stopped because advertising permission was withdrawn." : o.stop_reason === "not_launched_in_5_business_days" ? "Not launched within five business days of payment." : !o.launched_at && (o.payment?.charges ?? 0) > 0 ? "Stopped before launch. A full refund is due." : o.stop_reason === "emergency_stop" ? "Stopped by the REVVIN team." : "Stopped.";
    case "reconciled": return "Closed. Payments, spend and refunds were matched up.";
    default: return "";
  }
}
const refundLine = (r: OrderView["refunds"][number]) => r.status === "settled" ? `Settled ${when(r.settled_at!)}` : r.status === "submitted" ? `Submitted ${when(r.submitted_at!)}. Not settled yet.` : "Due. Not sent yet.";

export default function Order() {
  const { id } = useParams();
  const server = useServer();
  const session = useSession();
  const navigate = useNavigate();
  const q = useOrder(id);
  const o = q.data;
  const retryKey = useRef(crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  usePageTitle(o ? `Promotion: ${ORDER_STATES[o.state]}` : "Promotion");
  if (!session) return <Navigate to={paths.pros()} replace />;
  if (q.isLoading) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
  if (q.error || !o) return <NotFound />;
  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setFailure("");
    try { await fn(); } catch (err) { setFailure(messageFor(err)); } finally { setBusy(false); await q.refetch(); }
  };
  const retry = () => run(async () => { await server.orderRetry(session.token, o.id, retryKey.current, true); await q.refetch(); navigate(paths.checkout(o.id)); });
  const ask = (action: "pause" | "stop" | "cancel") => run(() => server.orderRequest(session.token, o.id, action));
  const tone = ["delivering", "completed", "reconciled", "paid", "scheduled"].includes(o.state) ? "ok" : ["rejected", "stopped", "awaiting_rights", "pause_requested"].includes(o.state) ? "warn" : undefined;
  return (
    <section className="pl-section"><div className="pl-wrap pl-narrow pl-stack-lg" style={{ maxWidth: 760 }}>
      <p><Link to={paths.myProject(o.project_id)} className="pl-link">Back to the project</Link></p>
      <div className="pl-stack">
        <p className="pl-kicker">Promotion</p>
        <h1 className="pl-h1">{o.creative.headline}</h1>
        <p><span className="pl-chip" data-tone={tone}>{ORDER_STATES[o.state]}</span></p>
        <p role="status">{stateNote(o)}</p>
        <p className="pl-small pl-muted">Simulation. No ads run and no money moves in this pilot.</p>
      </div>
      {failure && <p className="pl-error" role="alert">{failure}</p>}
      <p className="pl-actions" style={{ gap: "8px 12px" }}>
        {o.state === "payment_pending" && o.payment?.status === "pending" && <Link to={paths.checkout(o.id)} className="pl-btn pl-btn-primary">Go to test checkout</Link>}
        {o.state === "payment_pending" && o.payment?.status === "processing" && <button type="button" className="pl-btn pl-btn-quiet" onClick={() => void q.refetch()} disabled={q.isFetching}>Check again</button>}
        {o.state === "eligible" && <button type="button" className="pl-btn pl-btn-primary" onClick={() => void retry()} disabled={busy}>Try the test payment again</button>}
        {["eligible", "awaiting_rights"].includes(o.state) && <button type="button" className="pl-btn pl-btn-quiet" onClick={() => void ask("cancel")} disabled={busy}>Cancel this promotion</button>}
        {o.state === "delivering" && <button type="button" className="pl-btn pl-btn-quiet" onClick={() => void ask("pause")} disabled={busy}>Pause</button>}
        {["paid", "in_review", "scheduled", "delivering", "paused"].includes(o.state) && <button type="button" className="pl-btn pl-btn-danger" onClick={() => void ask("stop")} disabled={busy}>Stop promotion</button>}
      </p>
      {(o.payment?.charges ?? 0) > 0 && <p><Link to={paths.results(o.id)} className="pl-link">See results for this promotion</Link></p>}
      <Sums o={o} />
      {o.campaign && (
        <div className="pl-stack">
          <h2 className="pl-h3">Delivery so far</h2>
          <dl className="pl-facts">
            <div><dt>Active time</dt><dd>{activeDaysText(o.active_seconds, o.active_days)}</dd></div>
            <div><dt>Ad spend confirmed</dt><dd>{o.campaign.spend_confirmed_at ? formatUsd(o.campaign.spend_cents) : "Not confirmed"}</dd></div>
            <div><dt>Sponsored visits</dt><dd>{o.campaign.landing_visits}</dd></div>
            <div><dt>Requests from the ad</dt><dd>{o.campaign.requests}</dd></div>
          </dl>
          {o.campaign.spend_confirmed_at && <p className="pl-small pl-muted">Spend as of {when(o.campaign.spend_confirmed_at)}. Only confirmed figures are shown.</p>}
          {o.alerts.some((a) => a.status === "open") && <p className="pl-note">Paused for a check by the REVVIN team. A check is not a refund and not a request.</p>}
        </div>
      )}
      {o.refunds.length > 0 && (
        <div className="pl-stack">
          <h2 className="pl-h3">Refunds</h2>
          <ul className="pl-rows">{o.refunds.map((r) => <li key={r.id}><div className="pl-meta"><b>{formatUsd(r.amount_cents)}</b><span>{REFUND_KINDS[r.kind]}</span><span>{refundLine(r)}</span></div>
            {r.kind === "partial_delivery" && <p className="pl-small pl-muted">{formatUsd(r.media_part_cents)} unused ad budget plus {formatUsd(r.fee_part_cents)} of the fee for active days not delivered.</p>}</li>)}</ul>
          <p className="pl-small pl-muted">Simulated ledger. No money has moved.</p>
        </div>
      )}
      <details className="pl-more"><summary>History</summary><div className="pl-more-body">
        <ul className="pl-small" style={{ display: "grid", gap: 4 }}>{o.events.map((e, i) => <li key={i}>{when(e.at)}: {e.from && e.from !== e.to ? `${ORDER_STATES[e.from]} to ${ORDER_STATES[e.to]}` : e.kind.replace(/_/g, " ")}</li>)}</ul>
      </div></details>
    </div></section>
  );
}
