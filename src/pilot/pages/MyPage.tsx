import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { paths } from "../config";
import { draftFromVersion, useMyBusiness, useOwnerImage, useRefreshServer, useRepo, useSaveDraft, useServer, useSession } from "../data/hooks";
import { pageFromStored } from "../data/model";
import { emptyDraft } from "../data/repository";
import { base64ToBlob, messageFor, type Attestation, type OwnerBusiness, type OwnerProject, type TakedownView } from "../data/server";
import { estimateCopy, projectLink, qrSvg } from "../data/share";
import { isPaidEligible } from "../data/validation";
import { Photo, ProjectPageView, usePageTitle } from "../ui";
import NotFound from "./NotFound";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const dayTime = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Never says an outside ad stopped before the provider confirms it. */
export function takedownLine(t: TakedownView): string {
  switch (t.provider_status) {
    case "acknowledged": return `The ad provider confirmed the stop${t.provider_ack_at ? ` on ${day(t.provider_ack_at)}` : ""}.`;
    case "requested": return "A stop was requested from the ad provider. It has not confirmed yet.";
    case "failed": return "The stop request to the ad provider failed and is being retried. The ad may still be showing.";
    case "escalated": return "The ad provider did not confirm after repeated tries. This was escalated to the REVVIN team. The ad may still be showing.";
    default: return "No ad was running, so there was nothing to stop with an ad provider.";
  }
}

export function statusOf(p: OwnerProject, b: OwnerBusiness): { label: string; tone?: "ok" | "warn" } {
  if (p.status === "published") return { label: "Published", tone: "ok" };
  if (p.status === "withdrawn") return { label: "Taken down", tone: "warn" };
  if (p.latest.screening === "rejected") return { label: "Needs a correction", tone: "warn" };
  if (p.latest.screening === "not_submitted") return { label: "Private" };
  if (p.latest.screening === "pending_review") return { label: "Waiting for photo review" };
  if (b.identity_status !== "verified_test") return { label: "Waiting for identity check" };
  const approved = p.permissions.some((x) => x.version_id === p.latest.version_id && !x.withdrawn_at);
  return approved ? { label: "Approved, not published" } : { label: "Needs property owner approval" };
}

function Gate({ children }: { children: (b: OwnerBusiness) => ReactNode }) {
  const session = useSession();
  const { data, isLoading, error } = useMyBusiness();
  if (!session) {
    return (
      <div className="pl-section"><div className="pl-wrap pl-narrow"><div className="pl-empty">
        <h1 className="pl-h2">You do not have a page yet.</h1>
        <p className="pl-muted">Add one finished job and save it. The page is free.</p>
        <Link to={paths.newProject()} className="pl-btn pl-btn-primary">Preview my project</Link>
      </div></div></div>
    );
  }
  if (isLoading) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
  if (error || !data) {
    return (
      <div className="pl-section"><div className="pl-wrap pl-narrow"><div className="pl-empty">
        <h1 className="pl-h2">Your projects could not be loaded.</h1>
        <p className="pl-error" role="alert">{messageFor(error)}</p>
        <Link to={paths.myPage()} reloadDocument className="pl-btn pl-btn-quiet">Try again</Link>
      </div></div></div>
    );
  }
  return <>{children(data)}</>;
}

function Row({ project, business }: { project: OwnerProject; business: OwnerBusiness }) {
  const url = useOwnerImage(project.latest.assets.find((a) => a.kind === "after")?.id);
  const title = project.latest.project_type;
  const st = statusOf(project, business);
  return (
    <li>
      <Link to={paths.myProject(project.id)} aria-label={title} tabIndex={-1}><Photo src={url} alt={`${title}, finished`} /></Link>
      <div>
        <h2 className="pl-card-title" style={{ marginTop: 0 }}><Link to={paths.myProject(project.id)}>{title}</Link></h2>
        <p className="pl-card-meta">{project.latest.area_label}</p>
        <p style={{ marginTop: 8 }}><span className="pl-chip" data-tone={st.tone}>{st.label}</span></p>
      </div>
    </li>
  );
}

export default function MyPage() {
  const session = useSession();
  usePageTitle(session?.business.name ?? "My page");
  return (
    <Gate>{(b) => {
      const live = b.projects.some((p) => p.status === "published");
      return (
        <section className="pl-section">
          <div className="pl-wrap pl-narrow" style={{ maxWidth: 860 }}>
            <div className="pl-stack" style={{ marginBottom: 28 }}>
              <p className="pl-kicker">My projects</p>
              <h1 className="pl-h1">{b.name}</h1>
              <p className="pl-muted">Saved privately on the pilot test server. A project is shown to others only after the property owner approves it and you publish it.</p>
              <p className="pl-actions" style={{ gap: "0 22px" }}>
                <Link to={paths.inbox()} className="pl-link">Requests inbox</Link>
                {live && <Link to={paths.business(b.slug)} className="pl-link">View my public page</Link>}
              </p>
            </div>
            {b.projects.length === 0 ? (
              <div className="pl-empty">
                <h2 className="pl-h3">No projects yet.</h2>
                <Link to={paths.newProject()} className="pl-btn pl-btn-primary">Add a project</Link>
              </div>
            ) : (
              <>
                <ul className="pl-list">{b.projects.map((p) => <Row key={p.id} project={p} business={b} />)}</ul>
                <p className="pl-actions" style={{ marginTop: 24 }}><Link to={paths.newProject()} className="pl-btn pl-btn-quiet">Add another project</Link></p>
              </>
            )}
          </div>
        </section>
      );
    }}</Gate>
  );
}

const QUESTIONS: [keyof Pick<Attestation, "street_numbers" | "faces" | "plates" | "personal_info">, string][] = [
  ["street_numbers", "A house or street number"], ["faces", "A person's face"], ["plates", "A licence plate"], ["personal_info", "A name, phone number or other personal detail"],
];

function AttestForm({ project, onDone }: { project: OwnerProject; onDone: () => void }) {
  const server = useServer();
  const session = useSession();
  const [authority, setAuthority] = useState(false);
  const [rights, setRights] = useState(false);
  const [seen, setSeen] = useState<Record<string, "visible" | "not_visible" | undefined>>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!authority || !rights) { setFailure("Confirm both statements about your right to publish."); return; }
    if (QUESTIONS.some(([k]) => !seen[k])) { setFailure("Answer each question about the photos."); return; }
    setBusy(true); setFailure("");
    try {
      await server.attest(session!.token, project.latest.version_id, { authority, photo_rights: rights, ...(seen as Pick<Attestation, "street_numbers" | "faces" | "plates" | "personal_info">) });
      onDone();
    } catch (err) { setFailure(messageFor(err)); } finally { setBusy(false); }
  };
  return (
    <form className="pl-form" onSubmit={(e) => void submit(e)} noValidate style={{ gap: 14 }}>
      <label className="pl-check"><input type="checkbox" checked={authority} onChange={(e) => setAuthority(e.target.checked)} /><span>I did this work and I am allowed to publish it for this business.</span></label>
      <label className="pl-check"><input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} /><span>I took these photos, or I have the right to use them.</span></label>
      <p className="pl-legend" style={{ marginTop: 6 }}>Is any of this visible in the photos?</p>
      {QUESTIONS.map(([key, label]) => (
        <fieldset key={key} className="pl-fieldset">
          <legend style={{ fontWeight: 400 }}>{label}</legend>
          <div className="pl-choice">
            <label><input type="radio" name={`seen-${key}`} checked={seen[key] === "not_visible"} onChange={() => setSeen((s) => ({ ...s, [key]: "not_visible" }))} /> Not visible</label>
            <label><input type="radio" name={`seen-${key}`} checked={seen[key] === "visible"} onChange={() => setSeen((s) => ({ ...s, [key]: "visible" }))} /> Visible</label>
          </div>
        </fieldset>
      ))}
      {failure && <p className="pl-error" role="alert">{failure}</p>}
      <p className="pl-actions"><button type="submit" className="pl-btn pl-btn-primary" disabled={busy}>Confirm and send for review</button></p>
    </form>
  );
}

function CopyBox({ label, value, rows, editable }: { label: string; value: string; rows?: number; editable?: boolean }) {
  const [text, setText] = useState(value);
  const [note, setNote] = useState("");
  const shown = editable ? text : value;
  const copy = async () => {
    try { await navigator.clipboard.writeText(shown); setNote("Copied."); }
    catch { setNote("Select the text and copy it."); }
  };
  return (
    <div className="pl-copy">
      <label className="pl-legend">{label}
        {rows
          ? <textarea className="pl-textarea" rows={rows} value={shown} readOnly={!editable} onChange={(e) => setText(e.target.value)} style={{ marginTop: 6, fontWeight: 400 }} />
          : <input className="pl-input" value={shown} readOnly onFocus={(e) => e.currentTarget.select()} style={{ marginTop: 6, fontWeight: 400 }} />}
      </label>
      <p className="pl-actions" style={{ gap: "0 16px" }}><button type="button" className="pl-linkbtn" onClick={() => void copy()}>Copy</button><span className="pl-small pl-muted" role="status">{note}</span></p>
    </div>
  );
}

function ShareTools({ project, business }: { project: OwnerProject; business: OwnerBusiness }) {
  const origin = window.location.origin;
  const share = projectLink(origin, project.slug, "share");
  const qrLink = projectLink(origin, project.slug, "qr");
  const svg = qrSvg(qrLink);
  const download = () => {
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const a = document.createElement("a");
    a.href = url; a.download = `${project.slug}-qr.svg`;
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="pl-stack-lg">
      <p className="pl-small pl-muted">These links open the pilot on this preview address only. Nothing is sent for you.</p>
      <CopyBox label="Share link" value={share} />
      <div className="pl-stack">
        <p className="pl-legend">QR code</p>
        <div className="pl-qr" role="img" aria-label="QR code for this project page" dangerouslySetInnerHTML={{ __html: svg }} />
        <p><button type="button" className="pl-linkbtn" onClick={download}>Download QR code</button></p>
      </div>
      <CopyBox label="Send with an estimate" rows={5} editable value={estimateCopy(business.name, project.latest.project_type, projectLink(origin, project.slug, "estimate"))} />
      <CopyBox label="Link for an ad you run yourself" value={projectLink(origin, project.slug, "own_ad")} />
    </div>
  );
}

export function MyProject() {
  const { id } = useParams();
  return <Gate>{(b) => { const p = b.projects.find((x) => x.id === id); return p ? <Manage project={p} business={b} /> : <NotFound />; }}</Gate>;
}

function Manage({ project, business }: { project: OwnerProject; business: OwnerBusiness }) {
  const server = useServer();
  const session = useSession()!;
  const repo = useRepo();
  const saveDraft = useSaveDraft();
  const refresh = useRefreshServer();
  const navigate = useNavigate();
  const location = useLocation();
  const v = project.latest;
  const after = v.assets.find((a) => a.kind === "after");
  const before = v.assets.find((a) => a.kind === "before");
  const photoUrl = useOwnerImage(after?.id);
  const beforeUrl = useOwnerImage(before?.id);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [link, setLink] = useState<{ url: string; expires: string } | null>(null);
  usePageTitle(v.project_type);
  const st = statusOf(project, business);
  const justSaved = Boolean((location.state as { saved?: boolean } | null)?.saved);
  const mine = project.permissions.filter((x) => x.version_id === v.version_id && x.asset_id === null && !x.withdrawn_at);
  const freeOk = mine.some((x) => x.scope === "free_publication");
  const paidOk = mine.some((x) => x.scope === "paid_promotion");
  const published = project.status === "published";
  const stale = published && project.public_version_id !== v.version_id;
  const cleared = v.screening === "cleared_test" && business.identity_status === "verified_test";

  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setFailure("");
    try { await fn(); await refresh(); } catch (err) { setFailure(messageFor(err)); } finally { setBusy(false); }
  };
  const makeLink = () => run(async () => {
    const made = await server.createReviewLink(session.token, v.version_id, 72);
    setLink({ url: `${window.location.origin}${paths.approve(made.token)}`, expires: made.expires_at });
  });
  const loadIntoDraft = async () => {
    const ids: Record<string, string | null> = { after: null, before: null };
    for (const a of v.assets) {
      const b64 = await server.myAsset(session.token, a.id);
      const blob = base64ToBlob(b64);
      ids[a.kind] = await repo.putPhoto(blob);
    }
    await saveDraft(emptyDraft({ ...draftFromVersion(v, business.name, project.id), photoId: ids.after, keptPhotoId: ids.after, beforeId: ids.before, keptBeforeId: ids.before }));
  };
  const edit = () => run(async () => { await loadIntoDraft(); navigate(paths.newProject()); });
  const promote = () => run(async () => { await loadIntoDraft(); navigate(paths.review()); });
  const page = pageFromStored(v, business.name, photoUrl, beforeUrl, business.fixture ? "Fictional example" : undefined);
  const openLink = project.review_link && project.review_link.version_id === v.version_id && !project.review_link.used && !project.review_link.expired;

  return (
    <section className="pl-section">
      <div className="pl-wrap">
        <p style={{ marginBottom: 12 }}><Link to={paths.myPage()} className="pl-link">My projects</Link></p>
        {justSaved && <p className="pl-note" role="status" style={{ marginBottom: 20 }}>Saved privately. No card was needed, and nothing is published yet.</p>}
        <div className="pl-cols">
          <div><ProjectPageView model={page} heading="h1" /></div>
          <div className="pl-stack-lg">
            <div className="pl-stack">
              <p><span className="pl-chip" data-tone={st.tone}>{st.label}</span> <span className="pl-small pl-muted">Version {v.version_no}</span></p>
              {stale && <p className="pl-note">Your public page still shows the earlier approved version. This edit needs fresh approval before it replaces it.</p>}
              {failure && <p className="pl-error" role="alert">{failure}</p>}
            </div>
            <ol className="pl-flow">
              <li data-state={v.attested ? "done" : "now"}>
                <div className="pl-flow-head"><strong>1. Confirm the photos</strong>{v.attested && v.screening !== "rejected" && <span className="pl-chip" data-tone="ok">Confirmed</span>}</div>
                {v.screening === "not_submitted" && <AttestForm project={project} onDone={() => void refresh()} />}
                {v.screening === "rejected" && (
                  <>
                    <p className="pl-note">This version cannot be shown. A photo shows something that identifies a person or a home, or the review turned it down. Replace the photo, then confirm again.</p>
                    <p><button type="button" className="pl-btn pl-btn-primary" onClick={() => void edit()} disabled={busy}>Replace the photo</button></p>
                  </>
                )}
              </li>
              <li data-state={cleared ? "done" : v.attested ? "now" : "todo"}>
                <div className="pl-flow-head"><strong>2. Review</strong>{cleared && <span className="pl-chip" data-tone="ok">Cleared in test</span>}</div>
                {v.screening === "pending_review" && <p className="pl-note">Held for review. The pilot has no automated photo check, so nothing is shown until a reviewer clears it. No person has looked at it yet.</p>}
                {v.screening === "cleared_test" && business.identity_status !== "verified_test" && <p className="pl-note">The business identity has not been checked yet. Nothing can be shared until it is.</p>}
              </li>
              <li data-state={freeOk || paidOk ? "done" : cleared ? "now" : "todo"}>
                <div className="pl-flow-head"><strong>3. Property owner approval</strong>{(freeOk || paidOk) && <span className="pl-chip" data-tone="ok">{freeOk && paidOk ? "Free page and advertising" : freeOk ? "Free page only" : "Advertising only"}</span>}</div>
                {cleared && !(freeOk || paidOk) && (
                  <>
                    <p>The property owner sees exactly this project and chooses what you may show. Create a private link and send it yourself.</p>
                    {link
                      ? <><CopyBox label="Private review link" value={link.url} /><p className="pl-small pl-muted">Works until {dayTime(link.expires)}. It is shown once. We do not send it.</p></>
                      : <>
                          {openLink && <p className="pl-small pl-muted">A link is open until {dayTime(project.review_link!.expires_at)}. A new link replaces it.</p>}
                          {project.review_link?.expired && project.review_link.version_id === v.version_id && <p className="pl-small pl-muted">The last link expired without an answer.</p>}
                          <p><button type="button" className="pl-btn pl-btn-primary" onClick={() => void makeLink()} disabled={busy}>{openLink ? "Create a new review link" : "Create review link"}</button></p>
                        </>}
                  </>
                )}
              </li>
              <li data-state={published && !stale ? "done" : freeOk ? "now" : "todo"}>
                <div className="pl-flow-head"><strong>4. Free project page</strong>{published && <span className="pl-chip" data-tone="ok">Published</span>}</div>
                {freeOk && !published && <p><button type="button" className="pl-btn pl-btn-primary" onClick={() => void run(() => server.setPublish(session.token, project.id, true))} disabled={busy}>Publish free page</button></p>}
                {!freeOk && paidOk && <p className="pl-small">The property owner approved advertising only, so there is no free page for this version.</p>}
                {published && <p className="pl-actions" style={{ gap: "0 20px" }}><Link to={paths.workDetail(project.slug)} className="pl-link">View public page</Link><button type="button" className="pl-linkbtn" onClick={() => void run(() => server.setPublish(session.token, project.id, false))} disabled={busy}>Unpublish</button></p>}
              </li>
              <li data-state={paidOk ? "now" : "todo"}>
                <div className="pl-flow-head"><strong>5. Paid promotion</strong>{project.promotion && <span className="pl-chip">{project.promotion.status === "simulated_active" ? "Simulated, running" : project.promotion.status === "stop_requested" ? "Stop requested" : project.promotion.status === "stopped_confirmed" ? "Stopped" : "Ended"}</span>}</div>
                {!isPaidEligible({ trade: v.trade as never, metro: v.metro as never })
                  ? <p className="pl-small">Paid promotion is open for Phoenix-area roofing first. The free page works without it.</p>
                  : paidOk
                    ? <p className="pl-actions" style={{ gap: "0 20px" }}><button type="button" className="pl-linkbtn" onClick={() => void promote()} disabled={busy}>Review promotion</button><span className="pl-small pl-muted">Optional. Payment is not part of this step.</span></p>
                    : <p className="pl-small">Needs the property owner's approval for advertising. It is a separate choice from the free page.</p>}
                {project.promotion?.status === "ended" && published && <p className="pl-small">The promotion ended. The free page stays up while permission is valid.</p>}
              </li>
            </ol>
            {published && <details className="pl-more" open><summary>Share this project</summary><div className="pl-more-body"><ShareTools project={project} business={business} /></div></details>}
            {project.takedown && <p className="pl-note" role="status">{project.takedown.scope === "all" ? "This project was taken down and is hidden everywhere we control. " : "Advertising permission was withdrawn. "}{takedownLine(project.takedown)}</p>}
            <details className="pl-more">
              <summary>Edit or take down</summary>
              <div className="pl-more-body">
                <p className="pl-small pl-muted">Any change to the photos or the text needs the property owner's approval again.</p>
                <p className="pl-actions" style={{ gap: "8px 12px" }}>
                  <button type="button" className="pl-btn pl-btn-quiet" onClick={() => void edit()} disabled={busy}>Edit project</button>
                  {(published || freeOk || paidOk) && <button type="button" className="pl-btn pl-btn-danger" onClick={() => void run(() => server.ownerWithdraw(session.token, project.id, "all"))} disabled={busy}>Take down everywhere</button>}
                </p>
                {project.permissions.length > 0 && (
                  <div className="pl-stack">
                    <p className="pl-legend">Permission history</p>
                    <ul className="pl-rows">{project.permissions.filter((x) => x.asset_id === null).map((x, i) => (
                      <li key={i}><div className="pl-meta"><b>{x.scope === "free_publication" ? "Free page" : "Paid advertising"}</b><span>Location shown: {x.location_label}</span><span>Granted {dayTime(x.granted_at)}</span>{x.withdrawn_at && <span>Withdrawn {dayTime(x.withdrawn_at)}</span>}</div></li>
                    ))}</ul>
                  </div>
                )}
              </div>
            </details>
          </div>
        </div>
      </div>
    </section>
  );
}
