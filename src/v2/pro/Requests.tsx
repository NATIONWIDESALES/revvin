import { useEffect, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useAccount, useLeads, useOwnProjects, useRepo, useReviewRequests } from "../data/hooks";
import { paths } from "../lib/paths";
import { FormError } from "../data/pro";
import { LEAD_STAGES, SOURCE_LABEL, TIMEFRAMES, type LeadSource, type QuoteRequest } from "../data/types";
import { INSTANT_REPLY_MAX, phoneDigits } from "../data/validation";
import { formatDate, plural } from "../lib/format";
import { usePageTitle } from "../Shell";
import { Button, CheckField, EmptyState, SampleBadge, Tag, TextAreaField, TextField } from "../ui";
import { Loading } from "../pages/NotFound";

const SOURCES: LeadSource[] = ["ad", "project", "profile"];

export default function Requests() {
  usePageTitle("Requests");
  const repo = useRepo();
  const { data: leads } = useLeads();
  const { data: projects } = useOwnProjects();
  const sample = useMutation({ mutationFn: () => repo.addSampleLead() });
  if (!leads || !projects) return <Loading />;

  // Grouped by the job the homeowner was looking at, then by where they came from.
  const groups = new Map<string, QuoteRequest[]>();
  for (const l of leads) groups.set(l.projectId ?? "", [...(groups.get(l.projectId ?? "") ?? []), l]);

  return (
    <div className="r2-pro-page">
      <header className="r2-pro-head">
        <div><h1 className="r2-h2">Requests</h1><p className="r2-muted">Every request here was sent to you and nobody else.</p></div>
        <Button variant="secondary" disabled={sample.isPending} onClick={() => sample.mutate()}>Add a sample request</Button>
      </header>

      {leads.length === 0
        ? <EmptyState title="No requests yet">When a homeowner asks you for a quote from your page or an ad, it shows here. Add a sample request to try the stages.</EmptyState>
        : [...groups.entries()].map(([projectId, list]) => {
          const title = projects.find((p) => p.id === projectId)?.title ?? "Your company page";
          return (
            <section key={projectId || "page"} className="r2-leadgroup" aria-label={title}>
              <h2 className="r2-h3">{title} <span className="r2-small r2-muted">{plural(list.length, "request")}</span></h2>
              {SOURCES.filter((s) => list.some((l) => l.source === s)).map((source) => (
                <div key={source} className="r2-leadsource">
                  <h3 className="r2-kicker">From: {SOURCE_LABEL[source]}</h3>
                  <ul className="r2-list">{list.filter((l) => l.source === source).map((l) => <Lead key={l.id} lead={l} />)}</ul>
                </div>
              ))}
            </section>
          );
        })}
      <InstantReplySettings />
      <GoogleReviewSettings />
    </div>
  );
}

function Lead({ lead }: { lead: QuoteRequest }) {
  const repo = useRepo();
  const stage = useMutation({ mutationFn: (value: string) => repo.setLeadStage(lead.id, value) });
  const valid = useMutation({ mutationFn: (value: boolean) => repo.setLeadValid(lead.id, value) });
  const { data: asked } = useReviewRequests();
  const review = (asked ?? []).find((r) => r.requestId === lead.id);
  const ask = useMutation({ mutationFn: () => repo.requestReview(lead.id) });
  const digits = phoneDigits(lead.phone);
  const timeframe = TIMEFRAMES.find((t) => t.value === lead.timeframe)?.label;
  return (
    <li className="r2-item r2-item-plain r2-lead" data-valid={lead.valid}>
      <div className="r2-item-body">
        <div className="r2-tags">
          <Tag tone={lead.stage === "new" ? "featured" : lead.stage === "won" ? "verified" : undefined}>{LEAD_STAGES.find((s) => s.value === lead.stage)?.label}</Tag>
          {lead.sample && <SampleBadge>Sample request</SampleBadge>}
          {!lead.valid && <Tag>Not valid</Tag>}
          <span className="r2-small r2-muted">{lead.reference}, {formatDate(lead.createdAt)}</span>
        </div>
        <h4 className="r2-item-title">{lead.name}</h4>
        <p>{lead.need}</p>
        <p className="r2-small r2-muted">{timeframe}. {lead.postalCode}.{lead.photoCount ? ` ${plural(lead.photoCount, "photo")}.` : ""}</p>
        <div className="r2-lead-actions">
          {digits && <a className="r2-btn r2-btn-secondary r2-btn-sm" href={`tel:${digits}`}>Call {lead.phone}</a>}
          {digits && <a className="r2-btn r2-btn-secondary r2-btn-sm" href={`sms:${digits}`}>Text</a>}
          {lead.email && <a className="r2-btn r2-btn-secondary r2-btn-sm" href={`mailto:${lead.email}`}>Email</a>}
        </div>
        {lead.stage === "won" && (
          <div className="r2-lead-review">
            {!review && <><Button size="sm" disabled={ask.isPending} onClick={() => ask.mutate()}>Send a review request</Button><span className="r2-small r2-muted">Sends {lead.name.split(" ")[0]} a private link. Simulated: nothing is sent.</span></>}
            {review?.status === "requested" && <><Tag>Review requested</Tag><Link className="r2-link" to={paths.review(review.token)}>Open the homeowner's review page</Link></>}
            {review?.status === "submitted" && <Tag tone="verified">Review received: {review.rating} out of 5</Tag>}
          </div>
        )}
        <div className="r2-lead-foot">
          <div className="r2-field">
            <label className="r2-label" htmlFor={`stage-${lead.id}`}>Stage</label>
            <select id={`stage-${lead.id}`} className="r2-select" value={lead.stage} disabled={stage.isPending} onChange={(e) => stage.mutate(e.target.value)}>
              {LEAD_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <button type="button" className="r2-link r2-linkbtn" disabled={valid.isPending} onClick={() => valid.mutate(!lead.valid)}>{lead.valid ? "Mark as not a real request" : "Mark as a real request"}</button>
        </div>
      </div>
    </li>
  );
}

function InstantReplySettings() {
  const repo = useRepo();
  const { data: account } = useAccount();
  const [enabled, setEnabled] = useState(true);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (account) { setEnabled(account.instantReply.enabled); setText(account.instantReply.text); } }, [account?.instantReply.enabled, account?.instantReply.text]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useMutation({
    mutationFn: () => repo.setInstantReply({ enabled, text }),
    onSuccess: () => setSaved(true),
    onError: (e) => setError(e instanceof FormError ? String((e.errors as { text?: string }).text ?? "") : "That could not be saved."),
  });
  if (!account) return null;
  const submit = (event: FormEvent) => { event.preventDefault(); setSaved(false); setError(""); if (!save.isPending) save.mutate(); };
  return (
    <section className="r2-panel" aria-labelledby="r2-instant">
      <p className="r2-kicker r2-kicker-clay">Instant Reply</p>
      <h2 className="r2-h3" id="r2-instant">The text a homeowner gets right away</h2>
      <p className="r2-muted">Sent in your name the moment a request arrives, so they hear from you before they look elsewhere. In this preview it is written to the dev panel and not sent.</p>
      <form className="r2-form" onSubmit={submit} noValidate>
        <CheckField label="Send an Instant Reply to each new request" checked={enabled} onChange={(v) => { setSaved(false); setEnabled(v); }} />
        <TextAreaField label="Message" name="instantReply" value={text} onChange={(v) => { setSaved(false); setError(""); setText(v); }} error={error} maxLength={INSTANT_REPLY_MAX}
          hint="[first name] and [company] are filled in for you." />
        <div className="r2-inline-actions">
          <Button type="submit" variant="secondary" disabled={save.isPending}>Save Instant Reply</Button>
          {saved && <p className="r2-small r2-muted" role="status">Saved.</p>}
        </div>
      </form>
    </section>
  );
}

function GoogleReviewSettings() {
  const repo = useRepo();
  const { data: account } = useAccount();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (account) setUrl(account.googleReviewUrl); }, [account?.googleReviewUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useMutation({
    mutationFn: () => repo.setGoogleReviewUrl(url),
    onSuccess: () => setSaved(true),
    onError: (e) => setError(e instanceof FormError ? String((e.errors as { url?: string }).url ?? "") : "That could not be saved."),
  });
  if (!account) return null;
  const submit = (event: FormEvent) => { event.preventDefault(); setSaved(false); setError(""); if (!save.isPending) save.mutate(); };
  return (
    <section className="r2-panel" aria-labelledby="r2-reviews-set">
      <p className="r2-kicker r2-kicker-clay">Reviews</p>
      <h2 className="r2-h3" id="r2-reviews-set">Verified reviews, and Google too</h2>
      <p className="r2-muted">Mark a request Won and you can send that homeowner a review link. Their review shows on the job and on your page as a "Verified REVVIN job". After they post it, they are offered your Google link as well.</p>
      <form className="r2-form" onSubmit={submit} noValidate>
        <TextField label="Your Google review link" optional name="googleReviewUrl" inputMode="url" autoCapitalize="none" spellCheck={false} value={url} onChange={(v) => { setSaved(false); setError(""); setUrl(v); }} error={error}
          hint="In your Google Business Profile, choose Ask for reviews and copy the link. Leave empty to show no Google link." />
        <div className="r2-inline-actions">
          <Button type="submit" variant="secondary" disabled={save.isPending}>Save link</Button>
          {saved && <p className="r2-small r2-muted" role="status">Saved.</p>}
        </div>
      </form>
    </section>
  );
}
