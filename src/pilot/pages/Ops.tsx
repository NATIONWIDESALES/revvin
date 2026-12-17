import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { paths } from "../config";
import { useServer } from "../data/hooks";
import { formatUsd } from "../data/offers";
import { messageFor, type OpsOrder } from "../data/server";
import { FIXTURES } from "../data/session";
import { activeDaysText, ORDER_STATES, REFUND_KINDS } from "../data/share";
import { usePageTitle } from "../ui";
import { checkText } from "./Review";

const OP = FIXTURES.operator;
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const ALERTS: Record<string, string> = { zero_visits: "No landing visits after 25% of the ad budget", stale_spend: "Spend figure missing or out of date", spend_over_limit: "Spend above the order's ad budget", no_delivery: "No delivery after two active days", permission_lost: "Advertising permission lost" };

function OrderCard({ o, act, busy }: { o: OpsOrder; act: (action: string, id: string | null, value?: string | null) => void; busy: boolean }) {
  const failing = o.checks.filter((c) => !c.ok && c.key !== "single_order");
  const openAlerts = o.alerts.filter((a) => a.status === "open");
  const Btn = ({ action, label, danger }: { action: string; label: string; danger?: boolean }) => <button type="button" className={`pl-btn pl-btn-sm ${danger ? "pl-btn-danger" : "pl-btn-quiet"}`} onClick={() => act(action, o.id)} disabled={busy}>{label}</button>;
  return (
    <li>
      <div className="pl-flow-head"><strong>{o.creative.headline}</strong><span className="pl-chip">{ORDER_STATES[o.state]}{o.pending_action ? ` (${o.pending_action})` : ""}</span></div>
      <div className="pl-meta">
        <span><b>Business</b> {o.business}</span><span><b>Offer</b> {o.offer_id} v{o.offer_version}, {formatUsd(o.total_cents)}</span>
        <span><b>Identity</b> {o.identity_status === "verified_test" ? "checked (test)" : "not checked"}</span>
        <span><b>Rights</b> {o.checks.find((c) => c.key === "rights")?.ok && o.checks.find((c) => c.key === "version")?.ok ? "valid" : "missing or changed"}</span>
        <span><b>Payment</b> {o.payment?.status ?? "none"}, {o.payment?.charges ?? 0} charge</span>
        {o.business_days_since_paid !== null && !o.launched_at && <span><b>Business days since paid</b> {o.business_days_since_paid}</span>}
        {o.campaign && <span><b>Spend</b> {o.campaign.spend_confirmed_at ? `${formatUsd(o.campaign.spend_cents)} at ${when(o.campaign.spend_confirmed_at)}` : "not confirmed"}</span>}
        {o.campaign && <span><b>Visits</b> {o.campaign.landing_visits}</span>}
        {o.campaign && <span><b>Active</b> {activeDaysText(o.active_seconds, o.active_days)}</span>}
        {o.stop_reason && <span><b>Reason</b> {o.stop_reason.replace(/_/g, " ")}</span>}
      </div>
      {failing.length > 0 && !["reconciled", "rejected", "stopped", "completed"].includes(o.state) && <ul className="pl-checks pl-small">{failing.map((c) => <li key={c.key} data-ok="false">{checkText(c)}</li>)}</ul>}
      {openAlerts.map((a) => (
        <div key={a.id} className="pl-note">
          <p><strong>Alert, not confirmed:</strong> {ALERTS[a.kind] ?? a.kind}. {a.note}</p>
          <p className="pl-btn-row" style={{ marginTop: 8 }}><button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" onClick={() => act("alert_confirm", a.id)} disabled={busy}>Confirm alert</button><button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" onClick={() => act("alert_dismiss", a.id)} disabled={busy}>Dismiss alert</button></p>
        </div>
      ))}
      {o.refunds.map((r) => (
        <div key={r.id} className="pl-meta"><b>Refund {formatUsd(r.amount_cents)}</b><span>{REFUND_KINDS[r.kind]}</span><span>{r.status === "due" ? "Due" : r.status === "submitted" ? "Submitted, not settled" : "Settled"}</span>
          {r.status === "due" && <button type="button" className="pl-linkbtn" onClick={() => act("refund_submit", r.id)} disabled={busy}>Submit refund (simulated)</button>}</div>
      ))}
      <p className="pl-btn-row">
        {o.state === "paid" && <Btn action="launch" label="Launch" />}
        {o.state === "paid" && <Btn action="non_launch_check" label="Check five-day rule" />}
        {o.state === "delivering" && <Btn action="pause" label="Pause" />}
        {o.state === "paused" && <Btn action="resume" label="Resume" />}
        {o.campaign && !["reconciled"].includes(o.state) && <Btn action="poll" label="Fetch spend" />}
        {["paid", "in_review", "scheduled", "delivering", "paused"].includes(o.state) && <Btn action="stop" label="Stop" danger />}
        {["rejected", "stopped", "completed"].includes(o.state) && <Btn action="refund_compute" label="Work out refund" />}
        {["rejected", "stopped", "completed"].includes(o.state) && <Btn action="reconcile" label="Reconcile" />}
      </p>
      {o.reconciliation && <div className="pl-meta"><span><b>Paid</b> {formatUsd(o.reconciliation.paid_cents)}</span><span><b>Processor fee</b> {formatUsd(o.reconciliation.processor_fee_cents)}</span><span><b>Ad spend</b> {formatUsd(o.reconciliation.confirmed_spend_cents)}</span><span><b>Refunded</b> {formatUsd(o.reconciliation.refunds_settled_cents)}</span><span><b>Charges</b> {o.reconciliation.successful_charges}</span></div>}
      <details className="pl-more"><summary>Event log</summary><div className="pl-more-body">
        <ul className="pl-small" style={{ display: "grid", gap: 3 }}>{o.events.map((e, i) => <li key={i}>{when(e.at)} · {e.actor} · {e.from && e.from !== e.to ? `${e.from} to ${e.to}` : e.kind}{e.note ? ` · ${e.note}` : ""}</li>)}</ul>
        <p className="pl-legend">Provider calls</p>
        <ul className="pl-small" style={{ display: "grid", gap: 3 }}>{(o.calls ?? []).map((c, i) => <li key={i}>{when(c.at)} · {c.method} · {c.result} · {c.acknowledged ? "acknowledged" : "not acknowledged"}</li>)}</ul>
      </div></details>
    </li>
  );
}

/** The REVVIN team's queue for paid promotions. Needs the operator test role; owners and visitors are refused by the server. */
export default function Ops() {
  usePageTitle("Operator queue");
  const server = useServer();
  const qc = useQueryClient();
  const { data, error, isLoading } = useQuery({ queryKey: ["pilot", "srv", "ops"], queryFn: () => server.opsState(OP), staleTime: 0 });
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [note, setNote] = useState("");
  const act = async (action: string, id: string | null, value: string | null = null) => {
    if (busy) return;
    setBusy(true); setFailure(""); setNote("");
    try { const r = await server.opsAct(OP, action, id, value); if (r.result !== "ok") setNote(`Result: ${r.result.replace(/_/g, " ")}.`); }
    catch (err) { setFailure(messageFor(err)); } finally { setBusy(false); await qc.invalidateQueries({ queryKey: ["pilot", "srv"] }); }
  };
  const a = data?.account;
  return (
    <section className="pl-section"><div className="pl-wrap pl-narrow pl-stack-lg" style={{ maxWidth: 900 }}>
      <div className="pl-stack">
        <p className="pl-kicker">REVVIN team, test role</p>
        <h1 className="pl-h1">Operator queue</h1>
        <p className="pl-muted">Paid promotions in this pilot. The ad provider and the payment processor are simulated. No money moves and no ad runs.</p>
        <p><Link to={paths.promoTest()} className="pl-link">Paid promotion test</Link></p>
      </div>
      {failure && <p className="pl-error" role="alert">{failure}</p>}
      {note && <p className="pl-note" role="status">{note}</p>}
      {error && <p className="pl-error" role="alert">The queue could not load. {messageFor(error)}</p>}
      {a && (
        <div className="pl-panel">
          <h2 className="pl-h3">Ad account</h2>
          <div className="pl-meta"><span><b>Eligibility</b> {data!.provider === "ok" ? "ok" : data!.provider.replace(/_/g, " ")}</span><span><b>Total limit</b> {formatUsd(a.aggregate_limit_cents)}</span><span><b>Held for orders</b> {formatUsd(a.reserved_cents)}</span><span><b>Spent</b> {formatUsd(a.spent_cents)}</span></div>
          {a.global_stop
            ? <><p className="pl-note"><strong>Emergency stop is on.</strong> Nothing can launch or resume, and running promotions were asked to stop.</p><p><button type="button" className="pl-btn pl-btn-quiet" onClick={() => void act("global_stop", null, "off")} disabled={busy}>Lift the emergency stop</button></p></>
            : <p><button type="button" className="pl-btn pl-btn-danger" onClick={() => void act("global_stop", null, "on")} disabled={busy}>Emergency stop for everything</button></p>}
        </div>
      )}
      {(data?.attribution_queue ?? []).length > 0 && (
        <div className="pl-panel">
          <h2 className="pl-h3">Partner attribution to review</h2>
          <p className="pl-small pl-muted">A partner may be tied to these accounts. No commission is worked out here. Checkout stays closed until someone reviews it.</p>
          <ul className="pl-rows">{data!.attribution_queue.map((b) => <li key={b.business_id}><div className="pl-flow-head"><span>{b.business}</span><button type="button" className="pl-linkbtn" onClick={() => void act("attribution_clear", b.business_id)} disabled={busy}>Mark reviewed</button></div></li>)}</ul>
        </div>
      )}
      <div className="pl-stack">
        <h2 className="pl-h2">Orders</h2>
        {isLoading ? <div aria-busy="true" style={{ minHeight: 120 }} /> : (data?.orders ?? []).length === 0 ? <div className="pl-empty"><p className="pl-muted">No orders yet.</p></div>
          : <ul className="pl-rows">{data!.orders.map((o) => <OrderCard key={o.id} o={o} act={(x, id, v) => void act(x, id, v ?? null)} busy={busy} />)}</ul>}
      </div>
    </div></section>
  );
}
