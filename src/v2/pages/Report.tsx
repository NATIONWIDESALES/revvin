import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FEATURED } from "../data";
import { SCENARIOS, draftHash, reportTotals, usd } from "../logic";
import { useV2 } from "../state";
import { DemoTag, companyName, path } from "../ui";

const n = (v: number) => v.toLocaleString("en-US");

export default function Report() {
  const [params, setParams] = useSearchParams();
  const { lastOrder, outcome, setOutcome, draft, orders, startAnother } = useV2();
  const navigate = useNavigate();
  const scenario = SCENARIOS.find((s) => s.key === params.get("scenario")) ?? SCENARIOS[0];
  const t = reportTotals(scenario);
  const company = companyName(FEATURED.companySlug);

  const updated = outcome.estimates !== null;
  const estimates = Math.min(t.valid, updated ? outcome.estimates! : scenario.estimates);
  const wins = updated ? outcome.wins : "unknown";
  const [estInput, setEstInput] = useState(String(estimates));
  const [winInput, setWinInput] = useState(wins);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [share, setShare] = useState("");

  const projectUrl = `${window.location.origin}${path(`/projects/${FEATURED.slug}`)}`;

  const choose = (key: string) => {
    setSaved(""); setError("");
    setParams(key === "sample" ? {} : { scenario: key }, { replace: true, preventScrollReset: true });
  };

  const saveOutcome = (e: FormEvent) => {
    e.preventDefault();
    const est = Number(estInput);
    if (!Number.isInteger(est) || est < 0 || est > t.valid) { setError(`Enter a whole number from 0 to ${t.valid}.`); setSaved(""); return; }
    if (winInput !== "unknown" && Number(winInput) > est) { setError("Jobs won cannot be more than estimates given."); setSaved(""); return; }
    setError("");
    setOutcome({ estimates: est, wins: winInput });
    setSaved("Outcome updated for this demo session.");
  };

  // An ad that was already ordered is cleared so the next order starts fresh;
  // an unfinished ad is kept.
  const again = () => {
    if (draft && orders.some((o) => o.hash === draftHash(draft))) startAnother();
    navigate(path("/promote?step=job"));
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(projectUrl); setShare("Link copied."); }
    catch { setShare("Copy this link:"); }
  };

  return (
    <section className="v2-wrap v2-report">
      {lastOrder && (
        <aside className="v2-notice" aria-label="Your demo order">
          <p><strong>Your demo order {lastOrder.id}</strong> ({lastOrder.draft.work}, {lastOrder.draft.company}) is simulated, so it has no results. The statement below is a separate, illustrative example.</p>
          <p><Link to={path("/promote?step=done")} className="v2-link">View your demo order</Link></p>
        </aside>
      )}

      <header className="v2-report-head">
        <div>
          <p className="v2-eyebrow">Project Boost <DemoTag>Sample statement</DemoTag></p>
          <h1 className="v2-display v2-display-sm">Spend and results</h1>
        </div>
        <dl className="v2-report-meta">
          <div><dt>Project</dt><dd><Link to={path(`/projects/${FEATURED.slug}`)}>{FEATURED.title}</Link></dd></div>
          <div><dt>Business</dt><dd>{company}, {FEATURED.city}</dd></div>
          <div><dt>Active</dt><dd>October 14 to 20, 2026</dd></div>
          <div><dt>Statement date</dt><dd>October 22, 2026</dd></div>
        </dl>
      </header>

      <div className="v2-tabs" role="group" aria-label="Example scenario">
        <span className="v2-filter-label">Example</span>
        {SCENARIOS.map((s) => (
          <button key={s.key} type="button" aria-pressed={s.key === scenario.key} onClick={() => choose(s.key)}>{s.label}</button>
        ))}
      </div>
      <p className="v2-body v2-report-note">{scenario.note}</p>

      <div className="v2-report-grid">
        <section aria-labelledby="v2-spend">
          <h2 id="v2-spend" className="v2-label">Spend</h2>
          <table className="v2-table">
            <tbody>
              <tr><th scope="row">Paid</th><td>{usd(scenario.paid)}</td></tr>
              <tr><th scope="row">Media budget</th><td>{usd(scenario.mediaBudget)}</td></tr>
              <tr><th scope="row">Media delivered</th><td>{usd(scenario.mediaSpent)}</td></tr>
              <tr><th scope="row">Service fee</th><td>{usd(scenario.service)}</td></tr>
              <tr><th scope="row">Unused media refunded</th><td>{t.refund ? `${usd(t.refund)}` : "$0"}</td></tr>
              <tr className="v2-total"><th scope="row">Net cost</th><td>{usd(t.netPaid)}</td></tr>
            </tbody>
          </table>
        </section>

        <section aria-labelledby="v2-reach">
          <h2 id="v2-reach" className="v2-label">Attention</h2>
          <table className="v2-table">
            <tbody>
              <tr><th scope="row">Impressions</th><td>{n(scenario.impressions)}</td></tr>
              <tr><th scope="row">Clicks to the project page</th><td>{n(scenario.clicks)}</td></tr>
              <tr><th scope="row">Phone number reveals</th><td>{n(scenario.phoneReveals)}</td></tr>
            </tbody>
          </table>
          <p className="v2-small v2-muted">Counted separately. A reveal is not a call, and a click is not a request.</p>
        </section>

        <section aria-labelledby="v2-requests">
          <h2 id="v2-requests" className="v2-label">Estimate requests</h2>
          <table className="v2-table">
            <tbody>
              <tr><th scope="row">Form submissions</th><td>{scenario.forms}</td></tr>
              <tr><th scope="row">Duplicates removed</th><td>{scenario.duplicates ? `-${scenario.duplicates}` : "0"}</td></tr>
              <tr><th scope="row">Outside service area</th><td>{scenario.outsideArea ? `-${scenario.outsideArea}` : "0"}</td></tr>
              <tr className="v2-total"><th scope="row">Valid requests</th><td>{t.valid}</td></tr>
              <tr><th scope="row">Cost per valid request</th><td>{t.costPerValid === null ? "Not applicable" : usd(t.costPerValid)}</td></tr>
            </tbody>
          </table>
        </section>

        <section aria-labelledby="v2-outcomes">
          <h2 id="v2-outcomes" className="v2-label">Outcomes, reported by the business</h2>
          {t.valid === 0 ? (
            <p className="v2-body">There were no valid requests, so there are no outcomes to record.</p>
          ) : (
            <>
              <table className="v2-table">
                <tbody>
                  <tr><th scope="row">Estimates given</th><td>{estimates}</td></tr>
                  <tr><th scope="row">Jobs won</th><td>{wins === "unknown" ? "Unknown" : wins}</td></tr>
                </tbody>
              </table>
              <form onSubmit={saveOutcome} className="v2-outcome" noValidate>
                <div className="v2-field">
                  <label htmlFor="v2-o-est">Estimates given</label>
                  <input id="v2-o-est" type="number" inputMode="numeric" min={0} max={t.valid} value={estInput} onChange={(e) => setEstInput(e.target.value)} aria-invalid={!!error} />
                </div>
                <div className="v2-field">
                  <label htmlFor="v2-o-win">Jobs won</label>
                  <select id="v2-o-win" value={winInput} onChange={(e) => setWinInput(e.target.value)}>
                    <option value="unknown">Unknown</option>
                    {Array.from({ length: t.valid + 1 }, (_, i) => <option key={i} value={String(i)}>{i}</option>)}
                  </select>
                </div>
                <button type="submit" className="v2-btn v2-btn-ghost">Update outcome</button>
                {error && <p className="v2-error" role="alert">{error}</p>}
                {saved && <p className="v2-small" role="status">{saved}</p>}
              </form>
            </>
          )}
        </section>
      </div>

      <div className="v2-report-next">
        <div>
          <h2 className="v2-h3">Run it again, or share the work.</h2>
          <p className="v2-body v2-muted">A Project Boost never renews by itself. Each one is a new, single order.</p>
        </div>
        <div className="v2-actions">
          <button type="button" className="v2-btn" onClick={again}>Promote another job</button>
          <button type="button" className="v2-btn v2-btn-ghost" onClick={copy}>Copy project link</button>
          <Link to={path(`/projects/${FEATURED.slug}`)} className="v2-link">Open the project</Link>
        </div>
        {share && (
          <p className="v2-small" role="status">{share} {share.startsWith("Copy") && <input className="v2-copy" readOnly value={projectUrl} onFocus={(e) => e.currentTarget.select()} aria-label="Project link" />}</p>
        )}
      </div>
      <p className="v2-sample"><span aria-hidden="true">Sample</span><span>Illustrative figures for a fictional company. They are not results from a real campaign and do not predict yours.</span></p>
    </section>
  );
}
