import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { paths } from "../config";
import { TILE_SAMPLE } from "../data/catalog";
import { useServer, useSession, useSwitchSession } from "../data/hooks";
import { blobFromAsset, processPhoto } from "../data/photo";
import { messageFor } from "../data/server";
import { FIXTURES } from "../data/session";
import { usePageTitle } from "../ui";

const T = FIXTURES.tester;
const lastMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

/** Tester-only controls, kept away from every customer screen. They work only against a draft's example data. */
export default function Tester() {
  usePageTitle("Tester panel");
  const server = useServer();
  const session = useSession();
  const switchSession = useSwitchSession();
  const qc = useQueryClient();
  const key = ["pilot", "srv", "tester"];
  const { data, error, isLoading } = useQuery({ queryKey: key, queryFn: () => server.testerState(T), staleTime: 0 });
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [example, setExample] = useState<{ slug: string; business: string; review?: string; revoke?: string } | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setFailure("");
    try { await fn(); } catch (err) { setFailure(messageFor(err)); } finally { setBusy(false); await qc.invalidateQueries({ queryKey: ["pilot", "srv"] }); }
  };
  const act = (action: string, id: string | null = null, value: string | null = null) => run(() => server.testerAct(T, action, id, value));
  const actAs = (businessId: string) => run(async () => {
    const fixture = FIXTURES.owners.find((o) => o.business.id === businessId);
    if (fixture) { switchSession({ token: fixture.token, business: { ...fixture.business } }); return; }
    const made = await server.testerAct(T, "owner_token", businessId, null);
    if (made.token && made.business) switchSession({ token: made.token, business: made.business });
  });
  const runExample = (through: "link" | "published") => run(async () => {
    const owner = FIXTURES.owners[0];
    const file = await blobFromAsset(TILE_SAMPLE.hero.src);
    const derivative = await processPhoto(new File([file], "sample.jpg", { type: file.type || "image/jpeg" }));
    const saved = await server.saveProject(owner.token, null, {
      trade: "roofing", metro: "greater-phoenix", area_label: "North Phoenix", postal_code: "85032", project_type: "Tile roof underlayment replacement (fictional example)",
      problem: "Rain got in under the original clay tiles.", work: "We lifted the original clay tiles, replaced the worn underlayment and reset the same tiles.", kept: "The original clay tiles.",
      duration_days: "3", completed_month: lastMonth(), materials: "",
    }, [{ kind: "after", derivative, original: derivative }]);
    await server.attest(owner.token, saved.version_id, { authority: true, photo_rights: true, street_numbers: "not_visible", faces: "not_visible", plates: "not_visible", personal_info: "not_visible" });
    await server.testerAct(T, "screen", saved.version_id, "cleared_test");
    const link = await server.createReviewLink(owner.token, saved.version_id, 72);
    switchSession({ token: owner.token, business: { ...owner.business } });
    if (through === "link") { setExample({ slug: saved.slug, business: owner.business.slug, review: link.token }); return; }
    const opened = await server.reviewOpen(link.token);
    const done = await server.reviewDecide(link.token, { name: "Pat Example (fictional)", assetIds: (opened.images ?? []).map((i) => i.id), free: true, paid: true, locationLabel: "North Phoenix", rightsSource: "contractor_took_photos_with_my_permission", confirm: true });
    await server.setPublish(owner.token, saved.project_id, true);
    setExample({ slug: saved.slug, business: owner.business.slug, revoke: done.revoke_token });
  });
  const flag = (k: string) => Boolean(data?.settings[k]);
  return (
    <section className="pl-section">
      <div className="pl-wrap pl-narrow pl-stack-lg" style={{ maxWidth: 860 }}>
        <div className="pl-stack">
          <p className="pl-kicker">Testers only</p>
          <h1 className="pl-h1">Tester panel</h1>
          <p className="pl-muted">Everything here is test data in this draft. These controls stand in for the REVVIN team and for outside services. No customer screen shows them.</p>
        </div>
        {failure && <p className="pl-error" role="alert">{failure}</p>}
        {error && <p className="pl-error" role="alert">The tester panel could not load. {messageFor(error)}</p>}

        <div className="pl-panel">
          <h2 className="pl-h3">Fictional example</h2>
          <p className="pl-small pl-muted">Saguaro Sample Roofing (fictional) and a made-up tile roof job, with a sample photo. Run it all at once, or stop at the review link and act as the property owner yourself.</p>
          <p className="pl-actions" style={{ gap: "8px 12px" }}>
            <button type="button" className="pl-btn pl-btn-primary" onClick={() => void runExample("published")} disabled={busy}>Run the whole example</button>
            <button type="button" className="pl-btn pl-btn-quiet" onClick={() => void runExample("link")} disabled={busy}>Stop at the review link</button>
          </p>
          {busy && <p className="pl-small" role="status">Working...</p>}
          {example && (
            <ul className="pl-small" style={{ display: "grid", gap: 2 }}>
              {example.review && <li><a className="pl-link" href={paths.approve(example.review)}>Open the review link as the property owner</a></li>}
              {example.revoke && <li><Link className="pl-link" to={paths.workDetail(example.slug)}>Open the public project as a homeowner</Link></li>}
              {example.revoke && <li><Link className="pl-link" to={paths.business(example.business)}>Open the business page</Link></li>}
              {example.revoke && <li><Link className="pl-link" to={`${paths.workDetail(example.slug)}?src=sponsored`}>Open it as a sponsored visit</Link></li>}
              {example.revoke && <li><a className="pl-link" href={paths.withdraw(example.revoke)}>Open the withdrawal link as the property owner</a></li>}
              <li><Link className="pl-link" to={paths.myPage()}>Open the owner's projects</Link></li>
              <li><Link className="pl-link" to={paths.inbox()}>Open the owner's inbox</Link></li>
            </ul>
          )}
        </div>

        <div className="pl-panel">
          <h2 className="pl-h3">Act as</h2>
          <p className="pl-small">Now: <strong>{session ? `Owner of ${session.business.name}` : "A visitor with no account"}</strong></p>
          <ul className="pl-rows">
            {(data?.businesses ?? []).map((b) => (
              <li key={b.id}>
                <div className="pl-flow-head"><span>{b.name}</span><span className="pl-chip" data-tone={b.identity_status === "verified_test" ? "ok" : "warn"}>{b.identity_status === "verified_test" ? "Identity checked (test)" : "Identity not checked"}</span></div>
                <p className="pl-actions" style={{ gap: "0 18px" }}>
                  <button type="button" className="pl-linkbtn" onClick={() => void actAs(b.id)} disabled={busy || session?.business.id === b.id}>Act as owner</button>
                  <button type="button" className="pl-linkbtn" onClick={() => void act("identity", b.id, b.identity_status === "verified_test" ? "unverified" : "verified_test")} disabled={busy}>{b.identity_status === "verified_test" ? "Mark identity unchecked" : "Mark identity checked"}</button>
                </p>
              </li>
            ))}
          </ul>
          <p><button type="button" className="pl-linkbtn" onClick={() => switchSession(null)} disabled={!session}>Act as a visitor with no account</button></p>
        </div>

        <div className="pl-panel">
          <h2 className="pl-h3">Photo review queue</h2>
          <p className="pl-small pl-muted">Stands in for a content review. Clearing a version here is a test decision, not a human check.</p>
          {(data?.versions ?? []).length === 0 ? <p className="pl-small">{isLoading ? "Loading..." : "Nothing is waiting."}</p> : (
            <ul className="pl-rows">{data!.versions.map((v) => (
              <li key={v.version_id}>
                <div className="pl-meta"><b>{v.project_type}</b><span>{v.business}</span><span>Version {v.version_no}</span></div>
                <p className="pl-actions" style={{ gap: "0 18px" }}><button type="button" className="pl-linkbtn" onClick={() => void act("screen", v.version_id, "cleared_test")} disabled={busy}>Clear for test</button><button type="button" className="pl-linkbtn" onClick={() => void act("screen", v.version_id, "rejected")} disabled={busy}>Reject</button></p>
              </li>
            ))}</ul>
          )}
        </div>

        <div className="pl-panel">
          <h2 className="pl-h3">Published projects</h2>
          {(data?.projects ?? []).length === 0 ? <p className="pl-small">None.</p> : (
            <ul className="pl-rows">{data!.projects.map((p) => (
              <li key={p.project_id}>
                <div className="pl-meta"><b><Link to={paths.workDetail(p.slug)}>{p.slug}</Link></b><span>{p.business}</span><span>{p.paid_ok ? "Advertising approved" : "No advertising approval"}</span><span>Promotion: {p.promotion ?? "none"}</span></div>
                <p className="pl-actions" style={{ gap: "0 18px" }}>
                  <button type="button" className="pl-linkbtn" onClick={() => void act("start_promotion", p.project_id)} disabled={busy || !p.paid_ok}>Start simulated promotion</button>
                  <button type="button" className="pl-linkbtn" onClick={() => void act("end_promotion", p.project_id)} disabled={busy || p.promotion !== "simulated_active"}>End promotion</button>
                  <button type="button" className="pl-linkbtn" onClick={() => void act("expire_link", p.project_id)} disabled={busy || !p.link_open}>Expire open review link</button>
                </p>
              </li>
            ))}</ul>
          )}
        </div>

        <div className="pl-panel">
          <h2 className="pl-h3">Ad provider stand-in</h2>
          <p className="pl-small pl-muted">No ad provider is connected. These answer a stop request the way a provider would.</p>
          {(data?.takedowns ?? []).length === 0 ? <p className="pl-small">No withdrawals yet.</p> : (
            <ul className="pl-rows">{data!.takedowns.map((t) => (
              <li key={t.id}>
                <div className="pl-meta"><b>{t.scope === "all" ? "Everything" : "Advertising only"}</b><span>Provider: {t.provider_status}</span><span>Tries: {t.attempts}</span></div>
                {(t.provider_status === "requested" || t.provider_status === "failed" || t.provider_status === "escalated") && (
                  <p className="pl-actions" style={{ gap: "0 18px" }}>
                    <button type="button" className="pl-linkbtn" onClick={() => void act("provider_ack", t.id)} disabled={busy}>Confirm the stop</button>
                    {t.provider_status !== "escalated" && <button type="button" className="pl-linkbtn" onClick={() => void act("provider_retry", t.id)} disabled={busy}>Retry the stop request</button>}
                  </p>
                )}
              </li>
            ))}</ul>
          )}
        </div>

        <div className="pl-panel">
          <h2 className="pl-h3">Failure switches</h2>
          {[["fail_saves", "Make saves fail"], ["notify_fail", "Make business notices fail"], ["provider_fail", "Make ad provider stop requests fail"]].map(([k, label]) => (
            <label key={k} className="pl-check"><input type="checkbox" checked={flag(k)} disabled={busy} onChange={(e) => void act("setting", null, `${k}:${e.target.checked ? "on" : "off"}`)} /><span>{label}</span></label>
          ))}
          <p className="pl-small">Notices: {(data?.notifications ?? []).filter((n) => n.status === "failed").length} failed, {(data?.notifications ?? []).filter((n) => n.status === "delivered").length} delivered to the test inbox.</p>
          <p className="pl-actions" style={{ gap: "0 18px" }}>
            <button type="button" className="pl-linkbtn" onClick={() => void act("retry_notifications")} disabled={busy}>Retry failed notices</button>
            <button type="button" className="pl-linkbtn" onClick={() => void run(async () => { await server.testerAct(T, "reset", null, null); switchSession(null); setExample(null); })} disabled={busy}>Delete all pilot test data</button>
          </p>
        </div>
      </div>
    </section>
  );
}
