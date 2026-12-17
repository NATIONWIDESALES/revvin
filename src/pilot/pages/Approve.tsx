import { useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { paths } from "../config";
import { useServer } from "../data/hooks";
import { pageFromStored } from "../data/model";
import { messageFor, type RevokeView } from "../data/server";
import { Photo, ProjectPageView, usePageTitle } from "../ui";
import { takedownLine } from "./MyPage";

const useLinkToken = () => useLocation().hash.replace(/^#/, "");
const CLOSED: Record<string, [string, string]> = {
  expired: ["This link has expired.", "Ask the contractor to send a new one. Nothing was approved."],
  used: ["This link was already used.", "To change your mind, use the withdrawal link you were given when you approved."],
  replaced: ["This link was replaced.", "The project changed or a newer link was made. Ask the contractor for the current one."],
  not_found: ["This link does not open anything.", "Check that the whole link was copied."],
};

function Closed({ state }: { state: string }) {
  const [title, body] = CLOSED[state] ?? CLOSED.not_found;
  return <div className="pl-section"><div className="pl-wrap pl-narrow"><div className="pl-empty"><h1 className="pl-h2">{title}</h1><p className="pl-muted">{body}</p></div></div></div>;
}

/** The property owner's private review. Opened from a link; no account. */
export default function Approve() {
  usePageTitle("Review a project");
  const token = useLinkToken();
  const server = useServer();
  const { data, isLoading, error } = useQuery({ queryKey: ["pilot", "srv", "review", token], queryFn: () => server.reviewOpen(token), enabled: token.length > 0, staleTime: 0, gcTime: 0 });
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [free, setFree] = useState(false);
  const [paid, setPaid] = useState(false);
  const [label, setLabel] = useState("");
  const [rights, setRights] = useState("");
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ revoke: string; free: boolean; paid: boolean } | null>(null);

  if (!token) return <Closed state="not_found" />;
  if (done) {
    const url = `${window.location.origin}${paths.withdraw(done.revoke)}`;
    return (
      <section className="pl-section"><div className="pl-wrap pl-narrow pl-stack-lg">
        <div className="pl-stack">
          <h1 className="pl-h1">Thank you. Your choice is saved.</h1>
          <p className="pl-lede">You approved {done.free && done.paid ? "the free project page and paid advertising" : done.free ? "the free project page only" : "paid advertising only"}.</p>
        </div>
        <div className="pl-panel">
          <p className="pl-legend">Keep this withdrawal link</p>
          <p className="pl-small pl-muted">It lets you take the project down or stop advertising at any time. It is shown once.</p>
          <input className="pl-input" readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Withdrawal link" />
          <p><a className="pl-link" href={url}>Open the withdrawal page</a></p>
        </div>
      </div></section>
    );
  }
  if (isLoading) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
  if (error) return <div className="pl-section"><div className="pl-wrap pl-narrow"><p className="pl-error" role="alert">{messageFor(error)}</p></div></div>;
  if (!data || data.state !== "open" || !data.content) return <Closed state={data?.state ?? "not_found"} />;

  const c = data.content;
  const images = data.images ?? [];
  const src = (kind: string) => { const im = images.find((i) => i.kind === kind); return im ? `data:image/jpeg;base64,${im.data}` : null; };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const assetIds = images.filter((i) => picked[i.id]).map((i) => i.id);
    const after = images.find((i) => i.kind === "after");
    if (!after || !picked[after.id]) { setFailure("Approve the finished photo, or leave this page to decline."); return; }
    if (!free && !paid) { setFailure("Choose at least one use, or leave this page to decline."); return; }
    if (!label) { setFailure("Choose how the location is shown."); return; }
    if (!rights) { setFailure("Say who took the photos."); return; }
    if (name.trim().length < 2) { setFailure("Enter your name."); return; }
    if (!confirm) { setFailure("Confirm that you own or control the property."); return; }
    setBusy(true); setFailure("");
    try {
      const r = await server.reviewDecide(token, { name, assetIds, free, paid, locationLabel: label, rightsSource: rights, confirm });
      setDone({ revoke: r.revoke_token, free: r.free, paid: r.paid });
    } catch (err) { setFailure(messageFor(err)); } finally { setBusy(false); }
  };
  return (
    <section className="pl-section">
      <div className="pl-wrap">
        <div className="pl-stack" style={{ marginBottom: 28, maxWidth: 680 }}>
          <p className="pl-kicker">Private review</p>
          <h1 className="pl-h1">{data.business?.name} would like to show work done at your property.</h1>
          <p className="pl-lede">This is exactly what would be shown. Nothing is public unless you approve it here.</p>
          <p className="pl-small pl-muted">This link works until {new Date(data.expires_at!).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.</p>
        </div>
        <div className="pl-cols">
          <div className="pl-sheet"><ProjectPageView model={pageFromStored(c, data.business?.name ?? "", src("after"), src("before"), data.business?.fixture ? "Fictional example" : undefined)} heading="h2" /></div>
          <form className="pl-form" onSubmit={(e) => void submit(e)} noValidate>
            <fieldset className="pl-fieldset">
              <legend>Photos you approve</legend>
              {images.map((im) => (
                <label key={im.id} className="pl-check" style={{ gridTemplateColumns: "22px 96px 1fr", alignItems: "center" }}>
                  <input type="checkbox" checked={Boolean(picked[im.id])} onChange={(e) => setPicked((p) => ({ ...p, [im.id]: e.target.checked }))} />
                  <Photo src={`data:image/jpeg;base64,${im.data}`} alt="" ratio="4/3" />
                  <span>{im.kind === "after" ? "Finished photo" : "Before photo"}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="pl-fieldset">
              <legend>Where it may be used</legend>
              <label className="pl-check"><input type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} /><span>On a free public project page</span></label>
              <label className="pl-check"><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} /><span>In paid advertising for this business</span></label>
            </fieldset>
            <fieldset className="pl-fieldset">
              <legend>Location shown</legend>
              <div className="pl-choice">{(data.location_labels ?? []).map((l) => <label key={l}><input type="radio" name="loc" checked={label === l} onChange={() => setLabel(l)} /> {l}</label>)}</div>
              <p className="pl-hint">A street address is never shown.</p>
            </fieldset>
            <fieldset className="pl-fieldset">
              <legend>Who took the photos?</legend>
              <div className="pl-choice">
                <label><input type="radio" name="rights" checked={rights === "contractor_took_photos_with_my_permission"} onChange={() => setRights("contractor_took_photos_with_my_permission")} /> The contractor, with my permission</label>
                <label><input type="radio" name="rights" checked={rights === "i_took_photos"} onChange={() => setRights("i_took_photos")} /> I did</label>
              </div>
            </fieldset>
            <div className="pl-field"><label htmlFor="pl-approver">Your name</label><input id="pl-approver" className="pl-input" value={name} maxLength={80} autoComplete="name" onChange={(e) => setName(e.target.value)} /></div>
            <label className="pl-check"><input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} /><span>I own or control this property and I agree to the uses I ticked.</span></label>
            {failure && <p className="pl-error" role="alert">{failure}</p>}
            <p className="pl-actions"><button type="submit" className="pl-btn pl-btn-primary" disabled={busy}>Approve what I ticked</button></p>
            <p className="pl-small pl-muted">To decline, close this page. Nothing is shown without your approval.</p>
          </form>
        </div>
      </div>
    </section>
  );
}

/** The separate withdrawal path. It works after the review link is gone. */
export function Withdraw() {
  usePageTitle("Withdraw permission");
  const token = useLinkToken();
  const server = useServer();
  const qc = useQueryClient();
  const key = ["pilot", "srv", "revoke", token];
  const { data, isLoading, error } = useQuery({ queryKey: key, queryFn: () => server.revokeOpen(token), enabled: token.length > 0, staleTime: 0, gcTime: 0 });
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  if (!token) return <Closed state="not_found" />;
  if (isLoading) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
  if (error) return <div className="pl-section"><div className="pl-wrap pl-narrow"><p className="pl-error" role="alert">{messageFor(error)}</p></div></div>;
  if (!data || data.state !== "open") return <Closed state="not_found" />;
  const act = async (scope: "paid_promotion" | "all") => {
    if (busy) return;
    setBusy(true); setFailure("");
    try { const next: RevokeView = await server.revoke(token, scope, ""); qc.setQueryData(key, next); await qc.invalidateQueries({ queryKey: ["pilot", "srv"] }); }
    catch (err) { setFailure(messageFor(err)); } finally { setBusy(false); }
  };
  const nothing = !data.free_active && !data.paid_active;
  return (
    <section className="pl-section"><div className="pl-wrap pl-narrow pl-stack-lg">
      <div className="pl-stack">
        <p className="pl-kicker">Withdraw permission</p>
        <h1 className="pl-h1">{data.project_type}</h1>
        <p className="pl-lede">By {data.business}</p>
      </div>
      <ul className="pl-rows">
        <li><div className="pl-meta"><b>Free project page</b><span>{data.free_active ? (data.public_now ? "Approved and public" : "Approved, not public") : "Not approved or withdrawn"}</span></div></li>
        <li><div className="pl-meta"><b>Paid advertising</b><span>{data.paid_active ? "Approved" : "Not approved or withdrawn"}</span></div></li>
      </ul>
      {data.takedown && <p className="pl-note" role="status">{data.takedown.scope === "all" ? "The project is hidden everywhere REVVIN controls, and new requests are blocked. " : "Advertising permission is withdrawn and no new ad delivery is allowed. "}{takedownLine(data.takedown)}</p>}
      {failure && <p className="pl-error" role="alert">{failure}</p>}
      {nothing ? <p className="pl-muted">Nothing is approved for this project now.</p> : (
        <p className="pl-actions" style={{ gap: "10px 12px" }}>
          {data.paid_active && <button type="button" className="pl-btn pl-btn-quiet" onClick={() => void act("paid_promotion")} disabled={busy}>Stop advertising only</button>}
          <button type="button" className="pl-btn pl-btn-danger" onClick={() => void act("all")} disabled={busy}>Remove everything</button>
        </p>
      )}
    </div></section>
  );
}
