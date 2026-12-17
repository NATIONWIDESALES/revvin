import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { paths } from "../config";
import { allowablePerInquiryCents, cohortStats, COLD_CAC_SCREEN_CENTS, CONTRIBUTION_SCREEN_CENTS, EXAMPLE_BUYER, EXAMPLE_SCENARIO, inquiriesNeeded, repeatStats, scenarioResult, type CohortStats, type MoneyStats } from "../data/economics";
import { useServer } from "../data/hooks";
import { formatUsd } from "../data/offers";
import { messageFor, type Cohort, type CostKind, type PilotReport, type ReminderView } from "../data/server";
import { FIXTURES } from "../data/session";
import { EXIT_REASONS } from "../data/share";
import { usePageTitle } from "../ui";
import { known } from "./Results";

const OP = FIXTURES.operator;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
/** A loss is written with a minus sign in front of the amount. */
const usd = (v: number | null) => known(v, (n) => (n < 0 ? `-${formatUsd(-n)}` : formatUsd(n)));

const BUSINESS_STEPS: [string, string][] = [["landing", "Landed on a business page"], ["draft_started", "Started a project"], ["usable_photo", "Added a usable photo"], ["preview_viewed", "Viewed the private preview"],
  ["saved_free", "Saved a free project"], ["approval_requested", "Asked the property owner"], ["approved", "Approved by the property owner"], ["checkout_started", "Started checkout"], ["paid", "Paid"],
  ["delivered", "Ad delivered"], ["refunded", "Refund settled"], ["reordered", "Ordered again"]];
const HOMEOWNER_STEPS: [string, string][] = [["landing", "Opened a project page"], ["form_started", "Opened the request form"], ["request", "Sent a request"], ["valid_request", "Valid request"], ["estimate", "Estimate issued"], ["won", "Paid job"]];
const COHORTS: [Cohort | "blended", string, string][] = [["cold", "Direct cold buyers", "Arrived from paid contractor traffic and bought without help."], ["assisted", "Assisted buyers", "Someone on the team helped them buy."],
  ["organic", "Organic buyers", "Arrived unpaid: direct, search or a pass-on link."], ["unknown", "Source not recorded", "No first visit was linked to these businesses."], ["blended", "All first-time buyers, blended", "Every cohort above, added once."]];
export const COST_KINDS: [CostKind, string][] = [["contractor_traffic", "Contractor traffic spend"], ["failed_free_signups", "Free signups that did not buy"], ["sales_labour", "Sales labour"], ["free_servicing", "Free servicing"],
  ["overhead", "Attributable overhead"], ["service_cost", "Order service cost"], ["handling_minutes", "Order handling, minutes"]];
const COHORT_NAMES: Record<string, string> = { cold: "Cold", assisted: "Assisted", organic: "Organic", unknown: "Source not recorded", repeat: "Repeat orders" };
const REMINDERS: Record<ReminderView["kind"], string> = { outcome_7: "Outcome check, day 7", outcome_30: "Outcome check, day 30", outcome_60: "Outcome check, day 60", outcome_90: "Outcome check, day 90", reorder_45: "Reorder measurement, day 45" };

function Money({ m }: { m: MoneyStats }) {
  return (
    <>
      <div><dt>Net revenue</dt><dd>{formatUsd(m.netRevenueCents)}</dd></div>
      <div><dt>Homeowner ad spend</dt><dd>{usd(m.mediaCents)}</dd></div>
      <div><dt>Payment fees</dt><dd>{usd(m.processorCents)}</dd></div>
      <div><dt>Service cost</dt><dd>{usd(m.serviceCents)}</dd></div>
    </>
  );
}

function CohortCard({ title, note, s, cold }: { title: string; note: string; s: CohortStats; cold: boolean }) {
  const loss = s.noPurchases && s.acquisitionCents !== null && s.acquisitionCents > 0;
  return (
    <div className="pl-panel">
      <div className="pl-flow-head"><h3 className="pl-h3">{title}</h3>{s.hasExample && <span className="pl-chip" data-tone="warn">Includes example costs</span>}</div>
      <p className="pl-small pl-muted">{note}</p>
      <dl className="pl-facts">
        <div><dt>Businesses</dt><dd>{s.businesses}</dd></div>
        <div><dt>Buyers</dt><dd>{s.buyers}</dd></div>
        <div><dt>Signed up, did not buy</dt><dd>{s.failedFree}</dd></div>
        <Money m={s} />
        <div><dt>Acquisition cost</dt><dd>{usd(s.acquisitionCents)}</dd></div>
        <div><dt>CAC</dt><dd>{s.noPurchases ? "No purchases" : usd(s.cacCents)}</dd></div>
        <div><dt>Contribution</dt><dd>{usd(s.contributionCents)}</dd></div>
        <div><dt>Per first order</dt><dd>{s.noPurchases ? "No purchases" : usd(s.perOrderCents)}</dd></div>
        {cold && <div><dt>Paid-traffic visitors</dt><dd>{s.visitors ?? 0}</dd></div>}
        {cold && <div><dt>Per paid visitor</dt><dd>{s.visitors ? usd(s.perVisitorCents) : "No paid visitors"}</dd></div>}
        <div><dt>Handling per order</dt><dd>{known(s.handlingMinutesPerOrder, (n) => `${n} min`)}</dd></div>
      </dl>
      {loss && <p className="pl-note" role="status">No purchases. The {formatUsd(s.acquisitionCents!)} spent on this cohort is a loss.</p>}
      {s.openRefundsCents > 0 && <p className="pl-small pl-muted">{formatUsd(s.openRefundsCents)} in refunds is due and not settled, so net revenue will fall by that much.</p>}
    </div>
  );
}

function ScenarioPanel() {
  const [s, setS] = useState({ price: "599", media: "350", pct: "4", service: "29", cac: "75" });
  const [b, setB] = useState({ job: "12000", margin: "30", win: "15", share: "20" });
  const n = (v: string) => { const x = Number(v); return Number.isFinite(x) && x >= 0 ? x : 0; };
  const sc = { priceCents: Math.round(n(s.price) * 100), mediaCents: Math.round(n(s.media) * 100), paymentPct: n(s.pct), serviceCents: Math.round(n(s.service) * 100), cacCents: Math.round(n(s.cac) * 100) };
  const r = scenarioResult(sc);
  const isExample = JSON.stringify(sc) === JSON.stringify(EXAMPLE_SCENARIO);
  const allowable = allowablePerInquiryCents({ jobValueCents: Math.round(n(b.job) * 100), marginPct: n(b.margin), winPct: n(b.win), sharePct: n(b.share) });
  const need = inquiriesNeeded(sc.priceCents, allowable);
  const buyerExample = Number(b.job) * 100 === EXAMPLE_BUYER.jobValueCents && n(b.margin) === EXAMPLE_BUYER.marginPct && n(b.win) === EXAMPLE_BUYER.winPct && n(b.share) === EXAMPLE_BUYER.sharePct;
  const field = (id: string, label: string, value: string, set: (v: string) => void) => (
    <div className="pl-field"><label htmlFor={id}>{label}</label><input id={id} className="pl-input" inputMode="decimal" maxLength={9} value={value} onChange={(e) => set(e.target.value.replace(/[^\d.]/g, ""))} /></div>
  );
  return (
    <>
      <div className="pl-sim">
        <div className="pl-flow-head"><h2 className="pl-h3">Scenario</h2><span className="pl-chip" data-tone="warn">{isExample ? "Example figures" : "Your figures, not observed"}</span></div>
        <p className="pl-small pl-muted">A worked example, not a result. Change any figure. Nothing here is saved or mixed into the records above.</p>
        <div className="pl-inline-form">
          {field("sc-price", "Price, US$", s.price, (v) => setS({ ...s, price: v }))}
          {field("sc-media", "Homeowner ad spend, US$", s.media, (v) => setS({ ...s, media: v }))}
          {field("sc-pct", "Payment allowance, %", s.pct, (v) => setS({ ...s, pct: v }))}
          {field("sc-service", "Service cost, US$", s.service, (v) => setS({ ...s, service: v }))}
          {field("sc-cac", "Fully loaded CAC, US$", s.cac, (v) => setS({ ...s, cac: v }))}
        </div>
        <dl className="pl-sums">
          <div><dt>Price</dt><dd>{formatUsd(sc.priceCents)}</dd></div>
          <div><dt>Less homeowner ad spend</dt><dd>{formatUsd(sc.mediaCents)}</dd></div>
          <div><dt>Less payment allowance</dt><dd>{formatUsd(r.allowanceCents)}</dd></div>
          <div><dt>Less service cost</dt><dd>{formatUsd(sc.serviceCents)}</dd></div>
          <div><dt>Less CAC, taken once</dt><dd>{formatUsd(sc.cacCents)}</dd></div>
          <div><dt>Left before overhead and tax</dt><dd data-testid="scenario-left">{usd(r.contributionCents)}</dd></div>
        </dl>
        <p className="pl-small pl-muted">CAC already holds contractor traffic, free signups that did not buy, sales labour, free servicing and attributable overhead. None of them is taken off a second time. No partner payout is in this pilot; if one is added it belongs inside CAC.</p>
        <ul className="pl-rows">
          <li><div className="pl-flow-head"><span>{formatUsd(CONTRIBUTION_SCREEN_CENTS)} contribution screen</span><span className="pl-chip" data-tone={r.meetsContribution ? "ok" : "warn"}>{r.meetsContribution ? "Passes" : "Does not pass"}</span></div></li>
          <li><div className="pl-flow-head"><span>{formatUsd(COLD_CAC_SCREEN_CENTS)} cold CAC screen</span><span className="pl-chip" data-tone={r.cacWithinScreen ? "ok" : "warn"}>{r.cacWithinScreen ? "Passes" : "Does not pass"}</span></div></li>
        </ul>
        <p><button type="button" className="pl-linkbtn" onClick={() => setS({ price: "599", media: "350", pct: "4", service: "29", cac: "75" })} disabled={isExample}>Back to the example</button></p>
      </div>

      <div className="pl-sim">
        <div className="pl-flow-head"><h2 className="pl-h3">The buyer's own allowable cost per valid inquiry</h2><span className="pl-chip" data-tone="warn">{buyerExample ? "Example figures" : "Your figures, not observed"}</span></div>
        <p className="pl-small pl-muted">The contractor's side, kept apart from REVVIN's numbers above. Replace the example with a contractor's own figures.</p>
        <div className="pl-inline-form">
          {field("by-job", "Average job value, US$", b.job, (v) => setB({ ...b, job: v }))}
          {field("by-margin", "Gross margin, %", b.margin, (v) => setB({ ...b, margin: v }))}
          {field("by-win", "Valid inquiries won, %", b.win, (v) => setB({ ...b, win: v }))}
          {field("by-share", "Profit they will spend to win it, %", b.share, (v) => setB({ ...b, share: v }))}
        </div>
        <dl className="pl-sums">
          <div><dt>Allowable cost per valid inquiry</dt><dd data-testid="buyer-allowable">{formatUsd(allowable)}</dd></div>
          <div><dt>Valid inquiries needed at {formatUsd(sc.priceCents)}</dt><dd>{need === null ? "Cannot be worked out" : need}</dd></div>
        </dl>
      </div>
    </>
  );
}

/** The private pilot report. Team only. REVVIN's unit economics stay apart from what a contractor sees. */
export default function Report() {
  usePageTitle("Pilot report");
  const server = useServer();
  const qc = useQueryClient();
  const [scope, setScope] = useState<"test" | "live">("test");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [cost, setCost] = useState({ cohort: "cold", kind: "contractor_traffic" as CostKind, amount: "" });
  const { data, error, isLoading } = useQuery({ queryKey: ["pilot", "srv", "report", scope], queryFn: () => server.report(OP, scope), staleTime: 0 });
  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setFailure("");
    try { await fn(); } catch (err) { setFailure(messageFor(err)); } finally { setBusy(false); await qc.invalidateQueries({ queryKey: ["pilot", "srv", "report"] }); }
  };
  const act = (action: string, id: string | null = null, value: string | null = null) => run(() => server.reportAct(OP, action, id, value));
  const addCost = () => {
    const minutes = cost.kind === "handling_minutes";
    const amount = Number(cost.amount);
    if (!cost.amount || !Number.isFinite(amount) || amount < 0) { setFailure("Enter an amount first."); return; }
    void act("cost_add", null, `${cost.cohort}:${cost.kind}:${minutes ? Math.round(amount) : Math.round(amount * 100)}`).then(() => setCost((c) => ({ ...c, amount: "" })));
  };
  const empty = (d: PilotReport) => d.businesses.length === 0 && Object.keys(d.funnel).length === 0;
  const rep = data ? repeatStats(data) : null;
  return (
    <section className="pl-section"><div className="pl-wrap pl-narrow pl-stack-lg" style={{ maxWidth: 900 }}>
      <div className="pl-stack">
        <p className="pl-kicker">Internal, team only</p>
        <h1 className="pl-h1">Pilot report</h1>
        <p className="pl-muted">REVVIN's own numbers for the pilot. Contractors never see this page; their results are a separate screen. Counts come from recorded steps. Costs are typed in by the team or loaded as marked examples.</p>
        <p className="pl-actions" style={{ gap: "0 20px" }}><Link to={paths.guide()} className="pl-link">Pilot test guide</Link><Link to={paths.ops()} className="pl-link">Operator queue</Link></p>
        <div className="pl-btn-row" role="group" aria-label="Which records">
          <button type="button" className={`pl-btn pl-btn-sm ${scope === "test" ? "pl-btn-primary" : "pl-btn-quiet"}`} aria-pressed={scope === "test"} onClick={() => setScope("test")}>Test records</button>
          <button type="button" className={`pl-btn pl-btn-sm ${scope === "live" ? "pl-btn-primary" : "pl-btn-quiet"}`} aria-pressed={scope === "live"} onClick={() => setScope("live")}>Live records</button>
        </div>
      </div>
      {failure && <p className="pl-error" role="alert">{failure}</p>}
      {error && <p className="pl-error" role="alert">The report could not load. {messageFor(error)}</p>}
      {isLoading && <div aria-busy="true" style={{ minHeight: 200 }} />}

      {data && scope === "live" && empty(data) && (
        <div className="pl-empty"><h2 className="pl-h3">No live records.</h2><p className="pl-muted">The pilot has taken no real orders. Test payments and sample businesses are kept out of this view, so there is nothing to report.</p></div>
      )}

      {data && !(scope === "live" && empty(data)) && (
        <>
          {scope === "test" && <p className="pl-note">Test records. Every payment here was made in the simulator, and businesses marked fictional are samples. None of this is a live result.</p>}

          <div className="pl-stack">
            <h2 className="pl-h2">Steps reached</h2>
            <div className="pl-row">
              <div className="pl-stack"><h3 className="pl-h3">Business acquisition</h3>
                <table className="pl-table"><tbody>{BUSINESS_STEPS.map(([k, l]) => <tr key={k}><th scope="row">{l}</th><td>{data.funnel[`business:${k}`] ?? 0}</td></tr>)}</tbody></table>
              </div>
              <div className="pl-stack"><h3 className="pl-h3">Homeowner delivery</h3>
                <table className="pl-table"><tbody>{HOMEOWNER_STEPS.map(([k, l]) => <tr key={k}><th scope="row">{l}</th><td>{data.funnel[`homeowner:${k}`] ?? 0}</td></tr>)}</tbody></table>
              </div>
            </div>
            <p className="pl-small pl-muted">Each step is counted once per visitor, project, order or request. Steps hold an anonymous random id, the offer version, a fixed source and ids. No names, contact details or typed text.</p>
            <h3 className="pl-h3">Why visitors did not go ahead</h3>
            <table className="pl-table"><tbody>{EXIT_REASONS.map(([k, l]) => <tr key={k}><th scope="row">{l}</th><td>{data.exits[k] ?? 0}</td></tr>)}</tbody></table>
            <p className="pl-small pl-muted">Optional. Only visitors who chose to answer are counted.</p>
          </div>

          <div className="pl-stack">
            <h2 className="pl-h2">First-time buyers</h2>
            <p className="pl-small pl-muted">First orders only. Homeowner ad spend is the money spent showing a contractor's ad and is never part of acquisition cost. Acquisition cost is everything entered for the cohort, counted once, including the cost of free signups that did not buy.</p>
            {COHORTS.map(([c, title, note]) => <CohortCard key={c} title={title} note={note} s={cohortStats(data, c)} cold={c === "cold"} />)}
          </div>

          {rep && (
            <div className="pl-stack">
              <h2 className="pl-h2">Repeat buyers</h2>
              <div className="pl-panel">
                <dl className="pl-facts">
                  <div><dt>Buyers</dt><dd>{rep.buyers}</dd></div>
                  <div><dt>Bought again</dt><dd>{rep.repeatBuyers}</dd></div>
                  <div><dt>Repeat purchase rate</dt><dd>{rep.ratePct === null ? "No buyers yet" : `${rep.ratePct}%`}</dd></div>
                  <div><dt>Within 45 days</dt><dd>{rep.measured45 === 0 ? "Not measurable yet" : `${rep.reordered45} of ${rep.measured45}`}</dd></div>
                  <div><dt>Repeat orders</dt><dd>{rep.orders}</dd></div>
                  <Money m={rep} />
                  <div><dt>Contribution</dt><dd>{usd(rep.contributionCents)}</dd></div>
                  <div><dt>Handling per order</dt><dd>{known(rep.handlingMinutesPerOrder, (n) => `${n} min`)}</dd></div>
                </dl>
                <p className="pl-small pl-muted">A repeat order carries no acquisition cost. {rep.notDue45 > 0 ? `${rep.notDue45} 45-day ${rep.notDue45 === 1 ? "check is" : "checks are"} not due yet.` : ""}</p>
              </div>
            </div>
          )}

          {scope === "test" && (
            <>
              <div className="pl-stack">
                <h2 className="pl-h2">Costs entered</h2>
                <p className="pl-small pl-muted">Nothing is filled in automatically. Until a cost is entered, the figures that depend on it read Unknown. Each entry belongs to one cohort and one kind.</p>
                {data.costs.length === 0 ? <p className="pl-small">No costs entered.</p> : (
                  <ul className="pl-rows">{data.costs.map((c) => (
                    <li key={c.id}><div className="pl-flow-head">
                      <span>{COHORT_NAMES[c.cohort]}: {COST_KINDS.find(([k]) => k === c.kind)?.[1]}, <strong>{c.kind === "handling_minutes" ? `${c.minutes} min` : formatUsd(c.amount_cents ?? 0)}</strong> {c.is_example && <span className="pl-chip" data-tone="warn">Example</span>}</span>
                      <button type="button" className="pl-linkbtn" onClick={() => void act("cost_delete", c.id)} disabled={busy}>Remove</button>
                    </div></li>
                  ))}</ul>
                )}
                <div className="pl-inline-form">
                  <div className="pl-field"><label htmlFor="cost-cohort">Cohort</label><select id="cost-cohort" className="pl-select" value={cost.cohort} onChange={(e) => setCost({ ...cost, cohort: e.target.value })}>{Object.entries(COHORT_NAMES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
                  <div className="pl-field"><label htmlFor="cost-kind">Kind</label><select id="cost-kind" className="pl-select" value={cost.kind} onChange={(e) => setCost({ ...cost, kind: e.target.value as CostKind })}>{COST_KINDS.filter(([k]) => cost.cohort !== "repeat" || k === "service_cost" || k === "handling_minutes").map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
                  <div className="pl-field"><label htmlFor="cost-amount">{cost.kind === "handling_minutes" ? "Minutes" : "Amount, US$"}</label><input id="cost-amount" className="pl-input" inputMode="decimal" maxLength={8} value={cost.amount} onChange={(e) => setCost({ ...cost, amount: e.target.value.replace(/[^\d.]/g, "") })} /></div>
                  <div><button type="button" className="pl-btn pl-btn-quiet" onClick={addCost} disabled={busy}>Add cost</button></div>
                </div>
                <p className="pl-actions" style={{ gap: "0 18px" }}>
                  <button type="button" className="pl-linkbtn" onClick={() => void act("cost_examples")} disabled={busy}>Load example costs for the cold cohort</button>
                  <button type="button" className="pl-linkbtn" onClick={() => void act("cost_clear_examples")} disabled={busy || !data.costs.some((c) => c.is_example)}>Remove the examples</button>
                </p>
              </div>

              <div className="pl-stack">
                <h2 className="pl-h2">Businesses</h2>
                {data.businesses.length === 0 ? <p className="pl-small">None.</p> : (
                  <ul className="pl-rows">{data.businesses.map((b) => (
                    <li key={b.id}>
                      <div className="pl-flow-head"><span>{b.name} {b.fixture && <span className="pl-chip" data-tone="warn">Sample</span>}</span><span className="pl-chip">{COHORT_NAMES[b.cohort]}</span></div>
                      <div className="pl-meta"><span><b>Projects</b> {b.projects}</span><span><b>Paid orders</b> {b.orders.length}</span><span><b>Valid requests</b> {b.orders.reduce((a, o) => a + o.valid_requests, 0)}</span></div>
                      <label className="pl-check"><input type="checkbox" checked={b.sales_assisted} disabled={busy} onChange={(e) => void act("assisted", b.id, e.target.checked ? "on" : "off")} /><span>Someone on the team helped this business buy</span></label>
                    </li>
                  ))}</ul>
                )}
              </div>

              <div className="pl-stack">
                <h2 className="pl-h2">Outcome follow-ups</h2>
                <p className="pl-small pl-muted">Internal notes for the team at 7, 30, 60 and 90 days after delivery ends, and a reorder measurement at 45 days. Nothing is sent to anyone from here.</p>
                {data.reminders.length === 0 ? <p className="pl-small">None yet. They appear when a promotion that ran comes to an end.</p> : (
                  <ul className="pl-rows">{data.reminders.map((m) => (
                    <li key={m.id}>
                      <div className="pl-flow-head"><span>{REMINDERS[m.kind]}</span><span className="pl-chip" data-tone={m.done_at ? "ok" : m.due ? "warn" : undefined}>{m.done_at ? `Done: ${(m.outcome ?? "").replace("_", " ")}` : m.due ? "Due" : "Not due"}</span></div>
                      <div className="pl-meta"><span>{m.business}</span><span><b>Due</b> {day(m.due_at)}</span>{m.kind === "reorder_45" && <span><b>Ordered again</b> {m.reordered === null ? "Not measurable yet" : m.reordered ? "Yes" : "No"}</span>}<span>Not sent</span></div>
                      {m.due && !m.done_at && (
                        <p className="pl-actions" style={{ gap: "0 18px" }}>
                          <button type="button" className="pl-linkbtn" onClick={() => void act("reminder_done", m.id, "recorded")} disabled={busy}>Outcome recorded</button>
                          <button type="button" className="pl-linkbtn" onClick={() => void act("reminder_done", m.id, "no_answer")} disabled={busy}>No answer</button>
                          <button type="button" className="pl-linkbtn" onClick={() => void act("reminder_done", m.id, "declined")} disabled={busy}>Declined to say</button>
                        </p>
                      )}
                    </li>
                  ))}</ul>
                )}
              </div>
            </>
          )}
        </>
      )}

      <ScenarioPanel />
    </div></section>
  );
}
