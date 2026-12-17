import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { paths } from "../config";
import { useServer, useSession, useSwitchSession } from "../data/hooks";
import { messageFor } from "../data/server";
import { runSamplePath, type SampleRun } from "../data/samplePath";
import { FIXTURES } from "../data/session";
import { resetVisitor } from "../data/session";
import { usePageTitle } from "../ui";

const OWNER = FIXTURES.owners[0];

/** Where a first-time tester starts. Tester only: no customer screen links here. */
export default function Guide() {
  usePageTitle("Pilot test guide");
  const server = useServer();
  const session = useSession();
  const switchSession = useSwitchSession();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState("");
  const [failure, setFailure] = useState("");
  const [done, setDone] = useState<SampleRun | null>(null);
  const [fresh, setFresh] = useState(false);
  const latest = useQuery({ queryKey: ["pilot", "srv", "guide-orders", session?.token ?? ""], queryFn: () => server.myOrders(session!.token), enabled: Boolean(session), staleTime: 0 });
  const order = done?.orderId ?? latest.data?.[0]?.id;
  const sample = async () => {
    if (busy) return;
    setBusy(true); setFailure(""); setDone(null);
    try {
      const run = await runSamplePath(server, setStep);
      switchSession({ token: OWNER.token, business: { ...OWNER.business } });
      setDone(run);
    } catch (err) { setFailure(`The sample stopped. ${messageFor(err)}`); }
    finally { setBusy(false); setStep(""); await qc.invalidateQueries({ queryKey: ["pilot", "srv"] }); }
  };
  return (
    <section className="pl-section"><div className="pl-wrap pl-narrow pl-stack-lg" style={{ maxWidth: 820 }}>
      <div className="pl-stack">
        <p className="pl-kicker">Testers only</p>
        <h1 className="pl-h1">Pilot test guide</h1>
        <p className="pl-lede">Two ways in: run the whole sample with one tap, or walk the path yourself.</p>
        <p className="pl-small pl-muted">Everything here is test data in this draft. The payment processor, the ad provider and the clock are simulated. Nothing is charged, sent or published.</p>
      </div>

      <div className="pl-sim">
        <h2 className="pl-h3">One tap: the full sample</h2>
        <p>A fictional Phoenix roofer saves a tile roof job, the property owner approves it, the test payment is made, the simulated ad runs seven days, one fictional homeowner sends a request, and the order is closed with its refund.</p>
        <p className="pl-small pl-muted">It starts from empty: earlier pilot test data in this draft is deleted first. The sample business is marked as having arrived from a contractor ad, the provider's impression count is a simulated figure, and example costs are loaded into the pilot report.</p>
        <p className="pl-actions"><button type="button" className="pl-btn pl-btn-primary" onClick={() => void sample()} disabled={busy}>{busy ? "Running..." : "Run the full sample"}</button></p>
        <p className="pl-small" role="status" aria-live="polite">{busy ? step : done ? `Done. Request ${done.reference} was saved. You are now acting as the owner of ${OWNER.business.name}.` : ""}</p>
        {failure && <p className="pl-error" role="alert">{failure}</p>}
        {done && (
          <ul className="pl-small" style={{ display: "grid", gap: 2 }}>
            <li><Link className="pl-link" to={paths.results(done.orderId)}>Contractor: results for this promotion</Link></li>
            <li><Link className="pl-link" to={paths.order(done.orderId)}>Contractor: promotion status and refund</Link></li>
            <li><Link className="pl-link" to={paths.inbox()}>Contractor: requests inbox</Link></li>
            <li><Link className="pl-link" to={paths.workDetail(done.slug)}>Homeowner: the project page</Link></li>
            <li><Link className="pl-link" to={paths.report()}>Team: pilot report</Link></li>
          </ul>
        )}
      </div>

      <div className="pl-stack">
        <h2 className="pl-h2">Walk it yourself</h2>
        <ol className="pl-guide-steps">
          <li><strong>Homeowner front door</strong><span className="pl-small"><Link className="pl-link" to={paths.home()}>Open the homeowner page</Link>, then <Link className="pl-link" to={paths.work()}>browse work</Link>. Sample work is labelled and takes no requests.</span></li>
          <li><strong>Contractor front door</strong><span className="pl-small"><Link className="pl-link" to={paths.pros()}>Open the business page</Link>, or arrive as if from a contractor ad on the <Link className="pl-link" to={`${paths.roofersPhoenix()}?src=ad`}>Phoenix roofers page</Link>.</span></li>
          <li><strong>Preview a project</strong><span className="pl-small"><Link className="pl-link" to={paths.newProject("phoenix-roofing")}>Add a photo and a few lines</Link>, or <Link className="pl-link" to={paths.sample()}>see the labelled sample</Link>. Use a photo with no people, plates or house numbers.</span></li>
          <li><strong>Save and ask the property owner</strong><span className="pl-small">Choose Review promotion or Save free project, then one tap stands in for sign-in. In <Link className="pl-link" to={paths.myPage()}>My projects</Link> answer the photo questions. Clear the photo in the <Link className="pl-link" to={paths.tester()}>tester panel</Link>, then create the owner's review link and open it.</span></li>
          <li><strong>Approve as the property owner</strong><span className="pl-small">On the review link, choose the free page, paid advertising or both. Keep the withdrawal link it gives you.</span></li>
          <li><strong>Review promotion and pay in the simulator</strong><span className="pl-small">From the project, open Review promotion, confirm once, and complete the test payment.</span></li>
          <li><strong>Launch and deliver</strong><span className="pl-small">Launch in the <Link className="pl-link" to={paths.ops()}>operator queue</Link>. The ad provider's review, delivery, spend and the seven days are driven from the <Link className="pl-link" to={paths.promoTest()}>paid promotion test</Link>.</span></li>
          <li><strong>Send a request as a homeowner</strong><span className="pl-small">Open the sponsored destination from the paid promotion test and send the short form. Use a made-up name and an example.com address.</span></li>
          <li><strong>Record the outcome</strong><span className="pl-small">In the <Link className="pl-link" to={paths.inbox()}>inbox</Link>, check whether the request was valid and set its status.</span></li>
          <li><strong>Read the results</strong><span className="pl-small">{order ? <Link className="pl-link" to={paths.results(order)}>Open the contractor's results</Link> : "The contractor's results open from the promotion page once an order exists"}, then the <Link className="pl-link" to={paths.report()}>pilot report</Link>.</span></li>
        </ol>
      </div>

      <div className="pl-panel">
        <h2 className="pl-h3">Who you are acting as</h2>
        <p className="pl-small">Now: <strong>{session ? `Owner of ${session.business.name}` : "A visitor with no account"}</strong></p>
        <p className="pl-btn-row">
          {FIXTURES.owners.map((o) => <button key={o.token} type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={session?.business.id === o.business.id} onClick={() => switchSession({ token: o.token, business: { ...o.business } })}>{o.label}</button>)}
          <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" disabled={!session} onClick={() => switchSession(null)}>Visitor with no account</button>
          <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" onClick={() => { resetVisitor(); setFresh(true); }}>Count me as a new visitor</button>
        </p>
        {fresh && <p className="pl-small" role="status">Done. The next page you open is counted as a new anonymous visitor.</p>}
        <p className="pl-small pl-muted">The two businesses are fictional. Use both to confirm that one cannot see the other's projects, requests, orders or results.</p>
      </div>

      <div className="pl-panel">
        <h2 className="pl-h3">All pilot pages</h2>
        <nav className="pl-tools-links" aria-label="All pilot pages">
          <Link to={paths.home()}>Homeowners</Link><Link to={paths.work()}>Browse work</Link><Link to={paths.pros()}>Businesses</Link><Link to={paths.roofersPhoenix()}>Phoenix roofers</Link>
          <Link to={paths.newProject()}>New project</Link><Link to={paths.sample()}>Sample project</Link><Link to={paths.myPage()}>My projects</Link><Link to={paths.inbox()}>Inbox</Link>
          <Link to={paths.tester()}>Tester panel</Link><Link to={paths.promoTest()}>Paid promotion test</Link><Link to={paths.ops()}>Operator queue</Link><Link to={paths.report()}>Pilot report</Link>
        </nav>
        <p className="pl-small pl-muted">Approval and withdrawal links are private and are made per project, from My projects and the tester panel. The route list, tested sequences, gaps and the release plan are in the project's docs.</p>
      </div>
    </div></section>
  );
}
