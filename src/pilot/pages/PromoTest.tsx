import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { paths } from "../config";
import { TILE_SAMPLE } from "../data/catalog";
import { useServer, useSwitchSession } from "../data/hooks";
import { formatUsd } from "../data/offers";
import { blobFromAsset, processPhoto } from "../data/photo";
import { messageFor, type OrderView, type PilotServer } from "../data/server";
import { FIXTURES } from "../data/session";
import { activeDaysText, ORDER_STATES } from "../data/share";
import { usePageTitle } from "../ui";

const T = FIXTURES.tester, OP = FIXTURES.operator, OWNER = FIXTURES.owners[0];
const lastMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

async function buildExample(server: PilotServer): Promise<string> {
  const file = await blobFromAsset(TILE_SAMPLE.hero.src);
  const derivative = await processPhoto(new File([file], "sample.jpg", { type: file.type || "image/jpeg" }));
  const saved = await server.saveProject(OWNER.token, null, {
    trade: "roofing", metro: "greater-phoenix", area_label: "North Phoenix", postal_code: "85032", project_type: "Tile roof underlayment replacement (fictional example)",
    problem: "Rain got in under the original clay tiles.", work: "We lifted the original clay tiles, replaced the worn underlayment and reset the same tiles.", kept: "The original clay tiles.",
    duration_days: "3", completed_month: lastMonth(), materials: "",
  }, [{ kind: "after", derivative, original: derivative }]);
  await server.attest(OWNER.token, saved.version_id, { authority: true, photo_rights: true, street_numbers: "not_visible", faces: "not_visible", plates: "not_visible", personal_info: "not_visible" });
  await server.testerAct(T, "screen", saved.version_id, "cleared_test");
  const link = await server.createReviewLink(OWNER.token, saved.version_id, 72);
  const opened = await server.reviewOpen(link.token);
  await server.reviewDecide(link.token, { name: "Pat Example (fictional)", assetIds: (opened.images ?? []).map((i) => i.id), free: true, paid: true, locationLabel: "North Phoenix", rightsSource: "contractor_took_photos_with_my_permission", confirm: true });
  await server.setPublish(OWNER.token, saved.project_id, true);
  return saved.project_id;
}

/** The next step of the clean path, for whoever would normally do it. */
export function nextStep(o: OrderView | null): { who: string; label: string } | null {
  if (!o) return { who: "Owner", label: "Confirm and start checkout" };
  switch (o.state) {
    case "payment_pending": return o.payment?.status === "processing" ? { who: "Payment processor (simulated)", label: "Deliver the payment confirmation" } : { who: "Owner", label: "Complete the test payment" };
    case "eligible": return { who: "Owner", label: "Try the test payment again" };
    case "paid": return { who: "Operator", label: "Check and launch" };
    case "in_review": return { who: "Ad provider (simulated)", label: "Approve the ad" };
    case "scheduled": return { who: "Ad provider (simulated)", label: "Start delivery" };
    case "delivering": return (o.campaign?.landing_visits ?? 0) === 0 ? { who: "Homeowner", label: "Open the ad's destination once" } : { who: "Clock and ad provider (simulated)", label: "Run all seven active days and report spend" };
    case "pause_requested": return { who: "Ad provider (simulated)", label: `Confirm the ${o.pending_action ?? "pause"}` };
    case "paused": return { who: "Operator", label: "Report fresh spend and resume" };
    case "completed": case "stopped": case "rejected": {
      const r = o.refunds.find((x) => x.status !== "settled");
      if (!r) return o.refunds.length === 0 && (o.payment?.charges ?? 0) > 0 ? { who: "Operator", label: "Confirm final spend and work out any refund" } : { who: "Operator", label: "Reconcile and close" };
      return r.status === "due" ? { who: "Operator", label: "Submit the refund (simulated)" } : { who: "Payment processor (simulated)", label: "Confirm the refund settled" };
    }
    default: return null;
  }
}

const FLAGS: [string, string][] = [["pay_fail", "Next test payment fails"], ["webhook_hold", "Hold the payment confirmation"], ["eligibility_unknown", "Provider eligibility unknown"], ["targeting_unsupported", "Targeting unsupported"], ["provider_fail", "Provider does not confirm pause or stop"]];

/** A guided walk through the paid path, with failure controls. Tester only; no customer screen links here. */
export default function PromoTest() {
  usePageTitle("Paid promotion test");
  const server = useServer();
  const qc = useQueryClient();
  const switchSession = useSwitchSession();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const state = useQuery({ queryKey: ["pilot", "srv", "promo-test"], staleTime: 0, queryFn: async () => {
    const biz = await server.myBusiness(OWNER.token);
    const project = biz.projects.find((p) => p.status === "published" && p.paid_ok) ?? null;
    const orders = await server.myOrders(OWNER.token);
    const latest = project ? orders.find((x) => x.project_id === project.id) : orders[0];
    const order = latest ? await server.orderView(OWNER.token, latest.id) : null;
    const tester = await server.testerState(T);
    return { project, order, settings: tester.settings, hasAnyProject: biz.projects.length > 0 };
  } });
  const d = state.data;
  const o = d?.order ?? null;
  const run = async (label: string, fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setFailure("");
    try { const r = await fn(); const res = (r as { result?: string } | undefined)?.result; setLog((l) => [`${label}${res && res !== "ok" ? `: ${res.replace(/_/g, " ")}` : ""}`, ...l].slice(0, 30)); }
    catch (err) { setFailure(`${label}: ${messageFor(err)}`); } finally { setBusy(false); await qc.invalidateQueries({ queryKey: ["pilot", "srv"] }); }
  };
  const sim = (label: string, action: string, value: string | null = null, id: string | null = o?.id ?? null) => run(label, () => server.simAct(T, action, id, value));
  const ops = (label: string, action: string, id: string | null = o?.id ?? null) => run(label, () => server.opsAct(OP, action, id, null));
  const step = d?.project && o?.state !== "reconciled" ? nextStep(o) : null;
  const doNext = () => run(step?.label ?? "Step", async () => {
    if (!d?.project) return;
    if (!o || o.state === "reconciled") {
      const review = await server.promotionReview(OWNER.token, d.project.id);
      return server.orderStart(OWNER.token, d.project.id, crypto.randomUUID(), true, review.offer);
    }
    switch (o.state) {
      case "payment_pending": return o.payment?.status === "processing" ? server.simAct(T, "deliver_webhooks", o.id, null) : server.checkoutPay(OWNER.token, o.id);
      case "eligible": await server.orderRetry(OWNER.token, o.id, crypto.randomUUID(), true); return server.checkoutPay(OWNER.token, o.id);
      case "paid": return server.opsAct(OP, "launch", o.id, null);
      case "in_review": return server.simAct(T, "review_approve", o.id, null);
      case "scheduled": return server.simAct(T, "start_delivery", o.id, null);
      case "delivering":
        if ((o.campaign?.landing_visits ?? 0) === 0) return server.sponsoredVisit(d.project.slug);
        await server.simAct(T, "advance", o.id, "168");
        return server.simAct(T, "report", o.id, "31000:fresh");
      case "pause_requested": {
        const r = await server.simAct(T, "ack", o.id, null);
        if (r.result === "ok") await server.simAct(T, "report", o.id, `${o.campaign?.spend_cents ?? 0}:fresh`).catch(() => undefined);
        return r;
      }
      case "paused": await server.simAct(T, "report", o.id, `${o.campaign?.spend_cents ?? 0}:fresh`); return server.opsAct(OP, "resume", o.id, null);
      default: {
        const r = o.refunds.find((x) => x.status !== "settled");
        if (r) return r.status === "due" ? server.opsAct(OP, "refund_submit", r.id, null) : server.simAct(T, "settle_refund", r.id, null);
        if (o.refunds.length === 0 && (o.payment?.charges ?? 0) > 0) {
          if (o.campaign) await server.simAct(T, "report", o.id, `${o.campaign.spend_cents}:fresh`);
          const c = await server.opsAct(OP, "refund_compute", o.id, null);
          if (c.result === "due") return c;
        }
        return server.opsAct(OP, "reconcile", o.id, null);
      }
    }
  });
  const quarter = o ? Math.ceil(o.media_cents / 4) : 0;
  return (
    <section className="pl-section"><div className="pl-wrap pl-narrow pl-stack-lg" style={{ maxWidth: 860 }}>
      <div className="pl-stack">
        <p className="pl-kicker">Testers only</p>
        <h1 className="pl-h1">Paid promotion test</h1>
        <p className="pl-muted">One fictional Phoenix roofing job, taken through the paid path. Every step uses the same server rules as the real screens. The payment processor, the ad provider and the clock are simulated. No money moves and no ad runs.</p>
        <p className="pl-actions" style={{ gap: "0 20px" }}><Link to={paths.ops()} className="pl-link">Operator queue</Link><Link to={paths.tester()} className="pl-link">Tester panel</Link></p>
      </div>
      {failure && <p className="pl-error" role="alert">{failure}</p>}
      {state.error && <p className="pl-error" role="alert">The test could not load. {messageFor(state.error)}</p>}

      <div className="pl-sim">
        <h2 className="pl-h3">Clean path</h2>
        {!d ? <p className="pl-small" aria-busy="true">Loading...</p> : !d.project ? (
          <>
            <p>Start with an approved, published project that the property owner cleared for advertising.</p>
            <p><button type="button" className="pl-btn pl-btn-primary" disabled={busy} onClick={() => void run("Example project built", async () => { await buildExample(server); switchSession({ token: OWNER.token, business: { ...OWNER.business } }); })}>Build the fictional example</button></p>
          </>
        ) : (
          <>
            <p><strong>{d.project.latest.project_type}</strong></p>
            <div className="pl-meta">
              <span><b>State</b> <span data-testid="order-state">{o ? ORDER_STATES[o.state] : "No order yet"}</span></span>
              {o && <span><b>Price</b> {formatUsd(o.total_cents)}</span>}
              {o?.payment && <span><b>Payment</b> {o.payment.status}, {o.payment.charges} charge</span>}
              {o?.campaign && <span><b>Spend</b> {o.campaign.spend_confirmed_at ? formatUsd(o.campaign.spend_cents) : "not confirmed"}</span>}
              {o?.campaign && <span><b>Visits</b> {o.campaign.landing_visits}</span>}
              {o?.campaign && <span><b>Active</b> {activeDaysText(o.active_seconds, o.active_days)}</span>}
              {o && o.refunds.length > 0 && <span><b>Refunds</b> {o.refunds.map((r) => `${formatUsd(r.amount_cents)} ${r.status}`).join(", ")}</span>}
            </div>
            {o?.state === "reconciled"
              ? <p className="pl-note" role="status">Closed and reconciled. Start another order to test again; it needs a new confirmation and valid permission.</p>
              : step && <p className="pl-small">Next: <strong>{step.who}</strong>. {step.label}.</p>}
            <p className="pl-btn-row">
              <button type="button" className="pl-btn pl-btn-primary" onClick={() => void doNext()} disabled={busy}>{o?.state === "reconciled" ? "Start another order" : "Run next step"}</button>
              <button type="button" className="pl-btn pl-btn-quiet" disabled={busy} onClick={() => switchSession({ token: OWNER.token, business: { ...OWNER.business } })}>Act as the owner</button>
            </p>
            <p className="pl-actions" style={{ gap: "0 20px" }}>
              <Link to={paths.review(d.project.id)} className="pl-link">Owner: Review promotion</Link>
              {o && <Link to={paths.order(o.id)} className="pl-link">Owner: promotion status</Link>}
              <Link to={`${paths.workDetail(d.project.slug)}?src=sponsored`} className="pl-link">Homeowner: sponsored visit</Link>
            </p>
            <p className="pl-small pl-muted">The owner links work after "Act as the owner".</p>
          </>
        )}
      </div>

      <div className="pl-panel">
        <h2 className="pl-h3">Failure controls</h2>
        {FLAGS.map(([k, label]) => (
          <label key={k} className="pl-check"><input type="checkbox" checked={Boolean(d?.settings[k])} disabled={busy} onChange={(e) => void sim(label, "flag", `${k}:${e.target.checked ? "on" : "off"}`, null)} /><span>{label}</span></label>
        ))}
        {o && (
          <>
            <p className="pl-legend">Payment</p>
            <p className="pl-btn-row">
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void sim("Payment confirmation delivered", "deliver_webhooks")}>Deliver held confirmation</button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void sim("Confirmation sent again", "redeliver_webhook")}>Send the confirmation again</button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void run("Second pay tap", () => server.checkoutPay(OWNER.token, o.id))}>Tap pay again</button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void sim("Payment aged nine days", "age_paid", "9")}>Age the payment nine days</button>
            </p>
            <p className="pl-legend">Ad provider</p>
            <p className="pl-btn-row">
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void ops("Second launch", "launch")}>Launch again</button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void sim("Ad rejected", "review_reject")}>Reject the ad</button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void sim("Spend unknown", "report", "5000:unknown")}>Spend unknown</button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void sim("Spend stale", "report", "5000:stale")}>Spend a day old</button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void sim("25% spent", "report", `${quarter}:fresh`)}>25% spent</button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void sim("Overspend", "report", `${o.media_cents + 1}:fresh`)}>Spend over the budget</button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void sim("Two days, no spend", "advance", "49").then(() => sim("No spend", "report", "0:fresh"))}>Two days with no spend</button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void sim("One active day", "advance", "24")}>Advance one active day</button>
            </p>
            <p className="pl-legend">Account</p>
            <p className="pl-btn-row">
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void sim("Partner question raised", "attribution", "unresolved", OWNER.business.id)}>Raise a partner question</button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void sim("Offer A assigned", "assign_offer", "A", OWNER.business.id)}>Assign comparison offer A</button>
              <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={busy} onClick={() => void sim("Offer B assigned", "assign_offer", "B", OWNER.business.id)}>Assign offer B</button>
            </p>
          </>
        )}
        <p className="pl-small pl-muted">Withdrawal by the property owner is tested from the withdrawal link in the tester panel's example. Emergency stop, pause, resume and refunds are in the operator queue.</p>
        <p><button type="button" className="pl-linkbtn" disabled={busy} onClick={() => void run("Orders deleted", () => server.simAct(T, "reset_orders", null, null))}>Delete all test orders and reset the ad account</button></p>
      </div>

      {log.length > 0 && <div className="pl-panel"><h2 className="pl-h3">What just happened</h2><ol className="pl-small" style={{ display: "grid", gap: 3 }}>{log.map((l, i) => <li key={log.length - i}>{l}</li>)}</ol></div>}
    </div></section>
  );
}
