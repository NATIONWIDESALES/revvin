import { useRef, useState, type FormEvent } from "react";
import { Link, Outlet, useParams } from "react-router-dom";
import { paths } from "../config";
import { ACCEPT_ATTR, PhotoError, processPhoto } from "../data/photo";
import { acceptQuote, addRequest, customerOf, formatStamp, isWs, LIMITS, replaceJob, requestErrors, requestRevision, type RequestErrors, type RequestInput, type Site, type Ws } from "../desk/logic";
import { LineTable, SampleTag, siteStyle, SiteView, taxNameOf } from "../desk/parts";
import { useBook, useDesk, useDeskPhoto } from "../desk/store";
import { kitOf, regionOf } from "../desk/trades";
import { SelectField, TextArea, TextField, usePageTitle } from "../ui";
import NotFound from "./NotFound";

/** The frame around every customer-facing page: it says whose view this is and how to get back. No app navigation. */
export function SiteFrame() {
  const { ws } = useParams();
  const { ready } = useDesk();
  if (!isWs(ws)) return <div className="pl"><NotFound /></div>;
  return (
    <div className="pl pl-sitepage">
      <a className="pl-skip" href="#pl-main">Skip to content</a>
      <header className="pl-viewbar">
        <p><strong>Homeowner view.</strong> {ws === "demo" ? "A sample company. Nothing here is sent." : "Your test site. Not published, and nothing here is sent."}</p>
        <nav aria-label="Owner">
          {ws === "mine" && <Link to={paths.start()}>Edit website</Link>}
          <Link to={paths.desk(ws)}>Back to the workspace</Link>
        </nav>
      </header>
      <main id="pl-main" tabIndex={-1} className="pl-sitemain" aria-busy={!ready}>{ready && <Outlet />}</main>
    </div>
  );
}

function NoSite() {
  return (
    <div className="pl-section"><div className="pl-wrap pl-narrow pl-stack">
      <h1 className="pl-h1">There is no test website yet.</h1>
      <p className="pl-lede">Build one in a couple of minutes. It stays in this browser.</p>
      <p className="pl-actions"><Link to={paths.start()} className="pl-btn pl-btn-primary">Build my free website</Link><Link to={paths.site("demo")} className="pl-link">Open the sample company's site</Link></p>
    </div></div>
  );
}

const SAMPLE_PERSON = { name: "Jordan Avery", phone: "555-0190", email: "jordan@example.com", area: "Near the park" };
const emptyForm = (site: Site): RequestInput => ({ name: "", phone: "", email: "", area: "", service: site.services[0] ?? "", question: kitOf(site.trade).question.label, answer: kitOf(site.trade).question.options[0], details: "", photoId: null, source: "site", taxBps: regionOf(site.city).taxBps });

function RequestForm({ ws, site }: { ws: Ws; site: Site }) {
  const { book, update } = useBook(ws);
  const { putPhoto, dropPhoto } = useDesk();
  const kit = kitOf(site.trade);
  const [form, setForm] = useState<RequestInput>(() => emptyForm(site));
  const [errors, setErrors] = useState<RequestErrors>({});
  const [note, setNote] = useState("");
  const [sentId, setSentId] = useState<string | null>(null);
  const busy = useRef(false);
  const file = useRef<HTMLInputElement>(null);
  const photoUrl = useDeskPhoto(form.photoId);
  const change = (patch: Partial<RequestInput>) => { setForm((f) => ({ ...f, ...patch })); setErrors({}); setNote(""); };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    setNote("Preparing the photo...");
    try {
      const id = await putPhoto(await processPhoto(f));
      if (!id) { setNote(`This demo keeps up to ${LIMITS.photos} photos in your browser.`); return; }
      await dropPhoto(form.photoId);
      change({ photoId: id });
    } catch (err) { setNote(err instanceof PhotoError ? err.message : "That photo could not be added. Try another one."); }
    finally { if (file.current) file.current.value = ""; }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy.current) return;
    const found = requestErrors(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    busy.current = true;
    const out = addRequest(book, { ...form, sample: form.name.trim() === SAMPLE_PERSON.name }, new Date());
    busy.current = false;
    if (out.ok === false) { setNote(out.error); return; }
    update(() => out.value.book);
    setSentId(out.value.jobId);
  };
  if (sentId) return (
    <div className="pl-sent" role="status">
      <h3 className="pl-h3">Your request is with {site.name}.</h3>
      <p className="pl-muted">On a live site they would reply by phone or email. In this demo the request went to the workspace in this browser and nowhere else.</p>
      <p className="pl-actions"><Link to={paths.job(ws, sentId)} className="pl-btn pl-btn-primary">Switch to the owner and open it</Link><button type="button" className="pl-link" onClick={() => { setSentId(null); setForm(emptyForm(site)); }}>Send another request</button></p>
    </div>
  );
  return (
    <form className="pl-form" onSubmit={submit} noValidate>
      <p className="pl-tryline"><button type="button" className="pl-btn pl-btn-quiet pl-btn-sm" onClick={() => change({ ...SAMPLE_PERSON, details: kit.sample.job })}>Fill with sample details</button> <span className="pl-muted">Quick way to try it without typing anything personal.</span></p>
      <div className="pl-row">
        <SelectField label="Service" value={form.service} onChange={(service) => change({ service })} error={errors.service}>{site.services.map((s) => <option key={s} value={s}>{s}</option>)}</SelectField>
        <SelectField label={kit.question.label} value={form.answer ?? ""} onChange={(answer) => change({ answer })}>{kit.question.options.map((o) => <option key={o} value={o}>{o}</option>)}</SelectField>
      </div>
      <TextArea label="Describe the job" value={form.details} onChange={(details) => change({ details })} error={errors.details} maxLength={600} hint="What needs doing, roughly how big, anything they should know." />
      <div className="pl-field">
        <span className="pl-legend">A photo <span className="pl-opt">(optional)</span></span>
        {form.photoId && photoUrl && <img className="pl-thumb" src={photoUrl} alt="The photo you attached" />}
        <p className="pl-btn-row">
          <label className="pl-linkbtn pl-filebtn">{form.photoId ? "Choose a different photo" : "Attach a photo"}<input ref={file} type="file" accept={ACCEPT_ATTR} className="pl-sr" onChange={(e) => void pick(e.target.files?.[0])} /></label>
          {form.photoId && <button type="button" className="pl-linkbtn" onClick={() => { void dropPhoto(form.photoId); change({ photoId: null }); }}>Remove</button>}
        </p>
        <p className="pl-hint">It stays in this browser. It is resized here, which also drops its location data.</p>
      </div>
      <div className="pl-row">
        <TextField label="Your name" value={form.name} onChange={(name) => change({ name })} error={errors.name} maxLength={60} autoComplete="off" />
        <TextField label="Neighbourhood" optional value={form.area} onChange={(area) => change({ area })} error={errors.area} maxLength={60} hint="No street address needed." autoComplete="off" />
      </div>
      <div className="pl-row">
        <TextField label="Phone" value={form.phone} onChange={(phone) => change({ phone })} error={errors.contact} inputMode="tel" maxLength={24} autoComplete="off" hint="Phone or email, either one." />
        <TextField label="Email" value={form.email} onChange={(email) => change({ email })} inputMode="email" maxLength={80} autoComplete="off" />
      </div>
      {note && <p className="pl-error" role="alert">{note}</p>}
      <p className="pl-actions"><button type="submit" className="pl-btn pl-btn-primary">Send request to {site.name}</button></p>
      <p className="pl-small pl-muted">Goes to {site.name} only.</p>
    </form>
  );
}

export default function SitePage() {
  const { ws } = useParams();
  const { site } = useBook(isWs(ws) ? ws : "demo");
  usePageTitle(site ? site.name : "Website");
  if (!isWs(ws)) return <NotFound />;
  if (!site) return <NoSite />;
  return <div className="pl-wrap pl-sitewrap"><SiteView site={site}><RequestForm ws={ws} site={site} /></SiteView></div>;
}

/** The estimate as the customer sees it. In the demo the owner plays the customer: nothing was sent to anyone. */
export function CustomerQuote() {
  const { ws, id } = useParams();
  const key: Ws = isWs(ws) ? ws : "demo";
  const { book, site, update } = useBook(key);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  usePageTitle("Your estimate");
  const job = book.jobs.find((j) => j.id === id);
  const customer = job && customerOf(book, job);
  if (!isWs(ws) || !site || !job || !customer) return <NotFound />;
  const status = job.quote?.status;
  const apply = (out: ReturnType<typeof acceptQuote>) => { if (out.ok === false) { setError(out.error); return; } setError(""); setAsking(false); update((b) => replaceJob(b, out.value)); };
  const back = <Link to={paths.job(key, job.id)} className="pl-btn pl-btn-primary">Switch back to the owner</Link>;
  return (
    <div className="pl-wrap pl-narrow pl-sitewrap">
      <article className="pl-paper" style={siteStyle(site)}>
        <header className="pl-paper-head">
          <div><p className="pl-site-name">{site.name}</p>{site.sample && <SampleTag>Sample company</SampleTag>}</div>
          <div className="pl-paper-meta"><span>Estimate</span>{job.quote?.sentAt && <span>{formatStamp(job.quote.sentAt)}</span>}</div>
        </header>
        <h1 className="pl-paper-title">{job.service}</h1>
        <p className="pl-muted">For {customer.name}{customer.area ? `, ${customer.area}` : ""}</p>
        {!status || status === "draft" ? (
          <div className="pl-stack" style={{ marginTop: 20 }}>
            <p className="pl-note">This estimate has not been sent. The customer sees nothing until the owner sends it.</p>
            <p className="pl-actions"><Link to={paths.job(key, job.id, "estimate")} className="pl-btn pl-btn-primary">Back to the estimate</Link></p>
          </div>
        ) : (
          <>
            <LineTable items={job.items} taxBps={job.taxBps} taxName={taxNameOf(site)} />
            {status === "sent" && !asking && (
              <p className="pl-actions">
                <button type="button" className="pl-btn pl-btn-primary" onClick={() => apply(acceptQuote(job, new Date()))}>Accept estimate</button>
                <button type="button" className="pl-btn pl-btn-quiet" onClick={() => setAsking(true)}>Ask for a change</button>
              </p>
            )}
            {status === "sent" && asking && (
              <form className="pl-form" onSubmit={(e) => { e.preventDefault(); apply(requestRevision(job, note)); }}>
                <TextArea label="What would you like changed?" value={note} onChange={(v) => { setNote(v); setError(""); }} maxLength={400} />
                <p className="pl-actions"><button type="submit" className="pl-btn pl-btn-primary">Send to {site.name}</button><button type="button" className="pl-link" onClick={() => setAsking(false)}>Cancel</button></p>
                <p className="pl-tryline"><button type="button" className="pl-linkbtn" onClick={() => setNote("Could you price it without the ceilings, and start the following week?")}>Use a sample note</button></p>
              </form>
            )}
            {error && <p className="pl-error" role="alert">{error}</p>}
            {status === "accepted" && <div className="pl-sent" role="status"><h2 className="pl-h3">Accepted{job.quote?.acceptedAt ? ` on ${formatStamp(job.quote.acceptedAt)}` : ""}.</h2><p className="pl-muted">{site.name} can now book the visit.</p><p className="pl-actions">{back}</p></div>}
            {status === "revision" && <div className="pl-sent" role="status"><h2 className="pl-h3">Change requested.</h2><p className="pl-muted">“{job.quote?.note}”</p><p className="pl-actions">{back}</p></div>}
          </>
        )}
      </article>
    </div>
  );
}
