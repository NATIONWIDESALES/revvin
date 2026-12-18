import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { paths } from "../config";
import { useServer, useSession } from "../data/hooks";
import { messageFor, type InboxRequest, type RequestStatus } from "../data/server";
import { REQUEST_CLASSES } from "../data/share";
import { postalArea, SOURCES, STATUSES, statusName, TIMEFRAMES } from "../data/share";
import { usePageTitle } from "../ui";

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const NEEDS_REASON: RequestStatus[] = ["lost", "duplicate", "invalid"];

function Item({ r, onSaved }: { r: InboxRequest; onSaved: () => Promise<unknown> }) {
  const server = useServer();
  const session = useSession()!;
  const [status, setStatus] = useState<RequestStatus>(r.status);
  const [reason, setReason] = useState(r.status_reason ?? "");
  const [day, setDay] = useState(r.estimate_day ?? "");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); setFailure("");
    try { await server.requestUpdate(session.token, r.id, status, reason, day || null); await onSaved(); }
    catch (err) { setFailure(messageFor(err)); } finally { setBusy(false); }
  };
  // A request already saved as valid reopens with the answers that made it valid, so changing one answer does not wipe the rest.
  const yn = (b: boolean | null) => (b === null ? "" : b ? "yes" : "no");
  const [q, setQ] = useState(r.validity === "valid" ? { reachable: "yes", decisionMaker: "yes", serviceMatch: "yes", existingOpen: "no", twoWay: yn(r.two_way) } : { reachable: "", decisionMaker: "", serviceMatch: "", existingOpen: "", twoWay: yn(r.two_way) });
  const tri = (v: string) => (v === "yes" ? true : v === "no" ? false : null);
  const qualify = async () => {
    setBusy(true); setFailure("");
    try { await server.requestQualify(session.token, r.id, { reachable: tri(q.reachable), decisionMaker: tri(q.decisionMaker), serviceMatch: tri(q.serviceMatch), existingOpen: tri(q.existingOpen), twoWay: tri(q.twoWay) }); await onSaved(); }
    catch (err) { setFailure(messageFor(err)); } finally { setBusy(false); }
  };
  const ask = (k: keyof typeof q, label: string) => (
    <div className="pl-field"><label htmlFor={`${k}-${r.id}`}>{label}</label>
      <select id={`${k}-${r.id}`} className="pl-select" value={q[k]} onChange={(e) => setQ({ ...q, [k]: e.target.value })}><option value="">Not known</option><option value="yes">Yes</option><option value="no">No</option></select></div>
  );
  const changed = status !== r.status || reason !== (r.status_reason ?? "") || day !== (r.estimate_day ?? "");
  return (
    <li>
      <div className="pl-flow-head"><strong>{r.name}</strong><span className="pl-chip" data-tone={r.status === "won" ? "ok" : NEEDS_REASON.includes(r.status) ? "warn" : undefined}>{statusName(r.status)}</span></div>
      <div className="pl-meta"><span><b>Project</b> {r.project_type}</span><span><b>Source</b> {SOURCES[r.source]}</span><span><b>Area</b> {r.postal_code}</span><span><b>Received</b> {when(r.created_at)}</span><span><b>Ref</b> {r.reference}</span></div>
      <p>{r.work_needed}</p>
      <div className="pl-meta"><span><b>When</b> {TIMEFRAMES.find(([k]) => k === r.timeframe)?.[1]}</span><span><b>{r.contact_method === "email" ? "Email" : r.contact_method === "phone" ? "Call" : "Text"}</b> {r.contact_value}</span>{r.estimate_day && <span><b>Estimate day</b> {r.estimate_day}</span>}{r.status_reason && <span><b>Reason</b> {r.status_reason}</span>}</div>
      <p className="pl-small pl-muted">{r.notification === "delivered" ? "Notice delivered to the test inbox." : r.notification === "failed" ? "The notice failed and will be retried. The request itself is saved." : "No notice was sent for this one."}</p>
      <p className="pl-small"><b>Counts as:</b> {REQUEST_CLASSES[r.counts_as]}{r.two_way === null ? "" : r.two_way ? ". Two-way conversation recorded." : ". No two-way conversation."}</p>
      <details className="pl-more">
        <summary>Was this a valid request?</summary>
        <div className="pl-more-body">
          <p className="pl-small pl-muted">A request is valid when you reached a decision-maker who allowed contact about this kind of work, and you were not already quoting them. Spam and repeats within 30 days are left out automatically. Leave an answer at Not known if you do not know.</p>
          {ask("reachable", "Did you reach them?")}
          {ask("decisionMaker", "Were they the decision-maker?")}
          {ask("serviceMatch", "Was it about this kind of work?")}
          {ask("existingOpen", "Were you already quoting them?")}
          {ask("twoWay", "Did you have a two-way conversation?")}
          <p><button type="button" className="pl-btn pl-btn-quiet" onClick={() => void qualify()} disabled={busy}>Save answers</button></p>
        </div>
      </details>
      <details className="pl-more">
        <summary>Update status</summary>
        <div className="pl-more-body">
          <div className="pl-field"><label htmlFor={`st-${r.id}`}>Status</label><select id={`st-${r.id}`} className="pl-select" value={status} onChange={(e) => setStatus(e.target.value as RequestStatus)}>{STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          {status === "estimate_scheduled" && <div className="pl-field"><label htmlFor={`day-${r.id}`}>Estimate day</label><input id={`day-${r.id}`} type="date" className="pl-input" value={day} onChange={(e) => setDay(e.target.value)} /></div>}
          <div className="pl-field"><label htmlFor={`why-${r.id}`}>Reason{!NEEDS_REASON.includes(status) && <span className="pl-opt"> (optional)</span>}</label><input id={`why-${r.id}`} className="pl-input" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
          {failure && <p className="pl-error" role="alert">{failure}</p>}
          <p><button type="button" className="pl-btn pl-btn-quiet" onClick={() => void save()} disabled={busy || !changed}>Save status</button></p>
          <ul className="pl-small pl-muted" style={{ display: "grid", gap: 2 }}>{r.events.map((e, i) => <li key={i}>{when(e.at)}: {statusName(e.status)}{e.reason ? `. ${e.reason}` : ""}</li>)}</ul>
        </div>
      </details>
    </li>
  );
}

/** Estimates on the same day in the same postal area. A suggestion only. */
export function estimateGroups(list: InboxRequest[]): { area: string; day: string; names: string[] }[] {
  const map = new Map<string, { area: string; day: string; names: string[] }>();
  for (const r of list) {
    if (r.status !== "estimate_scheduled" || !r.estimate_day) continue;
    const k = `${r.estimate_day}|${postalArea(r.postal_code)}`;
    const g = map.get(k) ?? { area: postalArea(r.postal_code), day: r.estimate_day, names: [] };
    g.names.push(r.name); map.set(k, g);
  }
  return [...map.values()].filter((g) => g.names.length > 1).sort((a, b) => a.day.localeCompare(b.day));
}

export default function Inbox() {
  usePageTitle("Requests inbox");
  const server = useServer();
  const session = useSession();
  const qc = useQueryClient();
  const key = ["pilot", "srv", "inbox", session?.token ?? ""];
  const { data, isLoading, error } = useQuery({ queryKey: key, queryFn: () => server.inbox(session!.token), enabled: Boolean(session), staleTime: 0 });
  const [filter, setFilter] = useState("");
  if (!session) return <div className="pl-section"><div className="pl-wrap pl-narrow"><div className="pl-empty"><h1 className="pl-h2">The inbox belongs to a business.</h1><p className="pl-muted">Save a project first, or pick a test business in the tester panel.</p><Link to={paths.pros()} className="pl-btn pl-btn-primary">For businesses</Link></div></div></div>;
  const all = data ?? [];
  const list = filter ? all.filter((r) => r.status === filter) : all;
  const groups = estimateGroups(all);
  return (
    <section className="pl-section">
      <div className="pl-wrap pl-narrow" style={{ maxWidth: 860 }}>
        <p style={{ marginBottom: 12 }}><Link to={paths.myPage()} className="pl-link">My projects</Link></p>
        <div className="pl-stack" style={{ marginBottom: 24 }}>
          <h1 className="pl-h1">Requests</h1>
          <p className="pl-muted">For {session.business.name} only. Each one came from one of your approved projects.</p>
        </div>
        {isLoading ? <div aria-busy="true" style={{ minHeight: 200 }} /> : error ? <p className="pl-error" role="alert">{messageFor(error)}</p> : all.length === 0 ? (
          <div className="pl-empty"><h2 className="pl-h3">No requests yet.</h2><p className="pl-muted">Requests appear here when a homeowner asks for similar work from one of your published projects.</p></div>
        ) : (
          <>
            <div className="pl-field" style={{ maxWidth: 280, marginBottom: 20 }}>
              <label htmlFor="pl-inbox-filter">Show</label>
              <select id="pl-inbox-filter" className="pl-select" value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="">All ({all.length})</option>
                {STATUSES.map(([k, l]) => { const n = all.filter((r) => r.status === k).length; return n > 0 ? <option key={k} value={k}>{l} ({n})</option> : null; })}
              </select>
            </div>
            {groups.length > 0 && (
              <div className="pl-panel" style={{ marginBottom: 24 }}>
                <h2 className="pl-h3">Estimates near each other</h2>
                <ul className="pl-small" style={{ display: "grid", gap: 4 }}>{groups.map((g) => <li key={g.day + g.area}>{g.day}, area {g.area}: {g.names.join(", ")}</li>)}</ul>
                <p className="pl-small pl-muted">A suggestion from the postal area and the day you set. No route is planned and nothing is booked.</p>
              </div>
            )}
            <ul className="pl-rows">{list.map((r) => <Item key={r.id + r.updated_at} r={r} onSaved={() => qc.invalidateQueries({ queryKey: key })} />)}</ul>
          </>
        )}
      </div>
    </section>
  );
}
