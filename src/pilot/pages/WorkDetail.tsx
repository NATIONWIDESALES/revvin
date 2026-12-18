import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { paths } from "../config";
import { findWork, metroName, metroOf, pageFromSample } from "../data/catalog";
import { usePublicImage, useServer, useTrack } from "../data/hooks";
import { pageFromStored } from "../data/model";
import { errorCode, messageFor, type PublicProject, type RequestSource } from "../data/server";
import { isSource, normalizePostal, postalInMetro, TIMEFRAMES } from "../data/share";
import { ProjectPageView, SelectField, TextArea, TextField, usePageTitle } from "../ui";
import NotFound from "./NotFound";

const newKey = () => crypto.randomUUID();

/** A short request to one business. The server decides who receives it from the approved project. */
export function RequestForm({ project, source }: { project: PublicProject; source: RequestSource }) {
  const server = useServer();
  const key = useRef(newKey());
  const [f, setF] = useState({ name: "", postal: "", work: "", timeframe: "", method: "email" as "email" | "phone" | "text", value: "", authorized: false, trap: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState("");
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((p) => ({ ...p, [k]: v })); setErrors((e) => ({ ...e, [k]: "" })); };
  const biz = project.business.name;
  if (reference) {
    return (
      <div className="pl-panel" role="status" tabIndex={-1}>
        <h2 className="pl-h3">Your request is saved.</h2>
        <p>Reference <strong>{reference}</strong>. It went to {biz} only.</p>
        <p className="pl-small pl-muted">This is a pilot. The notice to the business goes to a test inbox, and no email or text is sent.</p>
      </div>
    );
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (f.name.trim().length < 2) found.name = "Enter your name.";
    const postal = normalizePostal(f.postal);
    if (!postal) found.postal = "Enter a US ZIP code or a Canadian postal code.";
    else if (!postalInMetro(postal, project.metro)) found.postal = `${biz} works in ${metroName(project.metro) || "another area"}. That code is outside it.`;
    if (f.work.trim().length < 10) found.work = "Describe the work in a sentence or two.";
    if (!f.timeframe) found.timeframe = "Choose a timeframe.";
    if (f.method === "email" ? !/^\S+@\S+\.\S+$/.test(f.value.trim()) : f.value.replace(/\D/g, "").length < 10) found.value = f.method === "email" ? "Enter a valid email address." : "Enter a 10 digit phone number.";
    if (!f.authorized) found.authorized = `Tick the box to allow ${biz} to contact you.`;
    setErrors(found);
    if (Object.keys(found).length > 0 || busy) return;
    setBusy(true); setFailure("");
    try {
      // The same key is reused on every retry, so a repeat never creates a second request.
      const r = await server.submitRequest({ slug: project.slug, source, name: f.name, postal: f.postal, work: f.work, timeframe: f.timeframe, method: f.method, value: f.value, authorized: f.authorized, key: key.current, trap: f.trap });
      setReference(r.reference);
    } catch (err) {
      const code = errorCode(err);
      if (code === "postal_outside_area" || code === "invalid_postal") setErrors({ postal: messageFor(err) });
      else if (code === "invalid_contact") setErrors({ value: messageFor(err) });
      else setFailure(messageFor(err));
    } finally { setBusy(false); }
  };
  return (
    <form className="pl-form pl-panel" onSubmit={(e) => void submit(e)} noValidate aria-label={`Request similar work from ${biz}`}>
      <h2 className="pl-h3">Request similar work from {biz}</h2>
      <TextField label="Your name" autoComplete="name" maxLength={80} error={errors.name} value={f.name} onChange={(v) => set("name", v)} />
      <TextField label="ZIP or postal code" autoComplete="postal-code" maxLength={10} error={errors.postal} value={f.postal} onChange={(v) => set("postal", v)} />
      <TextArea label="What work do you need?" rows={3} maxLength={600} error={errors.work} value={f.work} onChange={(v) => set("work", v)} />
      <SelectField label="When?" error={errors.timeframe} value={f.timeframe} onChange={(v) => set("timeframe", v)}>
        <option value="">Choose one</option>
        {TIMEFRAMES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </SelectField>
      <fieldset className="pl-fieldset">
        <legend>How should they reach you?</legend>
        <div className="pl-choice">{(["email", "phone", "text"] as const).map((m) => <label key={m}><input type="radio" name="pl-method" checked={f.method === m} onChange={() => { set("method", m); set("value", ""); }} /> {m === "email" ? "Email" : m === "phone" ? "Phone call" : "Text message"}</label>)}</div>
      </fieldset>
      <TextField label={f.method === "email" ? "Email address" : "Phone number"} type={f.method === "email" ? "email" : "tel"} autoComplete={f.method === "email" ? "email" : "tel"} maxLength={120} error={errors.value} value={f.value} onChange={(v) => set("value", v)} />
      <div className="pl-trap" aria-hidden="true"><label>Leave this empty<input tabIndex={-1} autoComplete="off" value={f.trap} onChange={(e) => set("trap", e.target.value)} /></label></div>
      <div>
        <label className="pl-check"><input type="checkbox" checked={f.authorized} onChange={(e) => set("authorized", e.target.checked)} /><span>I allow {biz} to contact me about this request. It goes to this business only.</span></label>
        {errors.authorized && <p className="pl-error" role="alert">{errors.authorized}</p>}
      </div>
      {failure && <p className="pl-error" role="alert">{failure}</p>}
      <p className="pl-actions"><button type="submit" className="pl-btn pl-btn-primary" disabled={busy}>{busy ? "Sending..." : "Send request"}</button></p>
    </form>
  );
}

function Approved({ slug }: { slug: string }) {
  const server = useServer();
  const [params] = useSearchParams();
  const raw = params.get("src");
  const source: RequestSource = isSource(raw) ? raw : "page";
  const { data, isLoading, error } = useQuery({ queryKey: ["pilot", "srv", "project", slug], queryFn: () => server.publicProject(slug), staleTime: 0 });
  const photo = usePublicImage(data?.assets.find((a) => a.kind === "after")?.id);
  const before = usePublicImage(data?.assets.find((a) => a.kind === "before")?.id);
  const [open, setOpen] = useState(false);
  usePageTitle(data?.project_type ?? "Project");
  // Counts one sponsored visit for the running promotion. Nothing about the visitor is sent.
  const counted = useRef(false);
  const live = raw === "sponsored" && Boolean(data?.paid_ok);
  useEffect(() => {
    if (!live || counted.current) return;
    counted.current = true;
    void server.sponsoredVisit(slug).catch(() => undefined);
  }, [live, server, slug]);
  // One page view per visitor, project and source a day, by anonymous id. The source is from the fixed list.
  const track = useTrack();
  const seen = useRef(false);
  useEffect(() => {
    if (!data || seen.current) return;
    seen.current = true;
    track.homeowner("landing", slug, source);
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (isLoading) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
  if (error) return <div className="pl-section"><div className="pl-wrap pl-narrow"><p className="pl-error" role="alert">This project could not be loaded. Reload the page to try again.</p></div></div>;
  if (!data) return <NotFound />;
  const sponsored = source === "sponsored";
  // A sponsored link whose advertising permission is gone delivers nothing sponsored.
  const effective: RequestSource = sponsored && !data.paid_ok ? "page" : source;
  const isolated = effective === "sponsored" || effective === "own_ad";
  return (
    <section className="pl-section">
      <div className="pl-wrap pl-narrow" style={{ maxWidth: 860 }}>
        {effective === "sponsored" && <p className="pl-spon" style={{ marginBottom: 16 }}><strong>Sponsored.</strong> {data.business.name} paid REVVIN to show you this project. The project itself is the same page everyone sees.</p>}
        {sponsored && !data.paid_ok && <p className="pl-note" style={{ marginBottom: 16 }}>This promotion is no longer running. The project page is still available.</p>}
        {!isolated && <p style={{ marginBottom: 12 }}><Link to={paths.work({ trade: data.trade, metro: data.metro })} className="pl-link">More work like this</Link></p>}
        <ProjectPageView model={pageFromStored(data, data.business.name, photo, before, data.business.fixture ? "Fictional example" : undefined)} heading="h1" />
        <div style={{ marginTop: 32 }} className="pl-stack-lg">
          {open
            ? <RequestForm project={data} source={effective} />
            : <p className="pl-actions"><button type="button" className="pl-btn pl-btn-primary" onClick={() => { setOpen(true); track.homeowner("form_started", slug, effective); }}>Request similar work from {data.business.name}</button></p>}
          <p className="pl-small pl-muted">No account is needed. Your request goes to {data.business.name} and to no other business.</p>
          {!isolated && <p><Link to={paths.business(data.business.slug)} className="pl-link">More from {data.business.name}</Link></p>}
        </div>
      </div>
    </section>
  );
}

/** Sample work takes no requests. It says so, and points to approved work that does when there is some. */
function SampleNote() {
  const server = useServer();
  const approved = useQuery({ queryKey: ["pilot", "srv", "list", "", ""], queryFn: () => server.publicList("", ""), staleTime: 0 });
  const first = approved.data?.[0];
  return (
    <div className="pl-note pl-stack" style={{ marginTop: 28 }}>
      <p><strong>This is sample work, so it takes no estimate requests.</strong> The company is invented. Request forms open only on projects a property owner has approved.</p>
      {first
        ? <p><Link to={paths.workDetail(first.slug)} className="pl-link">Request an estimate on an approved project: {first.project_type}</Link></p>
        : <p><Link to={paths.work()} className="pl-link">See approved projects</Link> <span className="pl-muted">None has been approved in this pilot yet.</span></p>}
    </div>
  );
}

export default function WorkDetail() {
  const { slug } = useParams();
  const project = findWork(slug);
  usePageTitle(project?.title ?? "Project");
  if (!project) return slug && /^[a-z0-9-]{3,80}$/.test(slug) ? <Approved slug={slug} /> : <NotFound />;
  return (
    <section className="pl-section">
      <div className="pl-wrap pl-narrow" style={{ maxWidth: 860 }}>
        <p style={{ marginBottom: 12 }}><Link to={paths.work({ trade: project.tradeSlug, metro: metroOf(project) })} className="pl-link">More work like this</Link></p>
        <ProjectPageView model={pageFromSample(project)} heading="h1" />
        <SampleNote />
      </div>
    </section>
  );
}
