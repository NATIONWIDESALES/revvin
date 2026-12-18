import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { paths } from "../config";
import { useDraft, useRefresh, useRepo } from "../data/hooks";
import { emptyDraft } from "../data/repository";
import { SelectField, TextArea, TextField, usePageTitle } from "../ui";
import {
  addDays, addRequest, canEditItems, createInvoice, customerOf, finishJob, formatMoney, formatStamp, HOURS, isoDate, itemsProblem, lineCents, LIMITS, METHODS, newId, parseMoney, parsePercent, parseQty,
  recordPayment, removeVisit, reopenQuote, replaceJob, requestErrors, saveItems, scheduleVisit, sendQuote, STAGE_INFO, stageOf, STEPS, stepState, totals, visitConflict, visitLabel,
  type Book, type Customer, type Job, type LineItem, type RequestErrors, type RequestInput, type Result, type Site, type Step, type Visit, type Ws,
} from "./logic";
import { JobPhoto, LineTable, SampleTag, siteStyle, StageChip, taxNameOf } from "./parts";
import { STARTER_ITEMS } from "./seed";
import { useBook } from "./store";
import { kitOf, regionOf } from "./trades";
import { useWs } from "./Workspace";

type Apply = (out: Result<Job>, then?: Step, also?: (b: Book) => Book) => boolean;
interface PanelProps { ws: Ws; job: Job; customer: Customer; site: Site; book: Book; apply: Apply; go: (s: Step) => void }

function Missing({ ws }: { ws: Ws }) {
  return <div className="pl-page pl-stack"><h1 className="pl-apph1">That job is not in this workspace.</h1><p className="pl-muted">It may have been cleared by a reset.</p><p className="pl-actions"><Link to={paths.desk(ws)} className="pl-btn pl-btn-primary">Back to Today</Link></p></div>;
}

function RequestPanel({ ws, job, go }: PanelProps) {
  const stage = stageOf(job);
  return (
    <section className="pl-panel2" aria-labelledby="pl-p-request">
      <h2 className="pl-apph2" id="pl-p-request">The request</h2>
      <div className="pl-reqgrid">
        <div className="pl-stack">
          <dl className="pl-kv">
            <div><dt>Service</dt><dd>{job.service}</dd></div>
            {job.question && job.answer && <div><dt>{job.question}</dt><dd>{job.answer}</dd></div>}
            <div><dt>Came in</dt><dd>{job.source === "site" ? "Through the website" : "Added by hand"}, {formatStamp(job.createdAt)}</dd></div>
          </dl>
          <p className="pl-said">{job.details}</p>
        </div>
        <JobPhoto job={job} ratio="4/3" />
      </div>
      <p className="pl-actions">
        {stage === "request" ? <button type="button" className="pl-btn pl-btn-primary" onClick={() => go("estimate")}>Write the estimate</button> : <button type="button" className="pl-btn pl-btn-quiet" onClick={() => go(STAGE_INFO[stage].step)}>Continue: {STAGE_INFO[stage].next.toLowerCase()}</button>}
        <Link to={paths.desk(ws, "requests")} className="pl-link">All requests</Link>
      </p>
    </section>
  );
}

interface Row { id: string; label: string; qty: string; unit: string }
const toRow = (i: LineItem): Row => ({ id: i.id, label: i.label, qty: String(i.qty), unit: (i.unitCents / 100).toFixed(2) });
const parseRows = (rows: Row[]) => rows.map((r) => ({ id: r.id, label: r.label.trim(), qty: parseQty(r.qty), unitCents: parseMoney(r.unit) }));

function EstimatePanel({ ws, job, customer, site, apply, go }: PanelProps) {
  const editable = canEditItems(job);
  const kit = kitOf(site.trade);
  const [rows, setRows] = useState<Row[]>(() => job.items.map(toRow));
  const [tax, setTax] = useState(() => String(job.taxBps / 100));
  const [problem, setProblem] = useState("");
  const parsed = parseRows(rows);
  const bad = (p: (typeof parsed)[number]) => p.label.length < 2 || p.qty === null || p.unitCents === null;
  const taxBps = parsePercent(tax);
  const items = parsed.some(bad) ? null : (parsed as LineItem[]);
  const live = totals(parsed.filter((p) => !bad(p)) as LineItem[], taxBps ?? 0);
  const taxName = taxNameOf(site);
  // Every complete change is kept as it is typed, so a reload or a step back loses nothing.
  const commit = (next: Row[], nextTax = tax) => {
    setRows(next); setTax(nextTax); setProblem("");
    const p = parseRows(next), t = parsePercent(nextTax);
    if (!p.some(bad) && t !== null) apply(saveItems(job, p as LineItem[], t));
  };
  const edit = (id: string, patch: Partial<Row>) => commit(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const add = (row: Omit<Row, "id">) => { if (rows.length < LIMITS.items) commit([...rows, { id: newId(), ...row }]); };
  const send = () => {
    if (!items || taxBps === null) { setProblem(taxBps === null ? "Enter the tax rate as a percent, such as 5 or 8.25." : "Finish every line first: a description, a quantity above zero and a unit price."); return; }
    const saved = saveItems(job, items, taxBps);
    if (saved.ok === false) { setProblem(saved.error); return; }
    const out = sendQuote(saved.value, new Date());
    if (out.ok === false) { setProblem(out.error); apply(saved); return; }
    apply(out);
  };
  const status = job.quote?.status;
  return (
    <section className="pl-panel2" aria-labelledby="pl-p-estimate">
      <h2 className="pl-apph2" id="pl-p-estimate">Estimate{job.quote && job.quote.version > 0 ? ` (version ${job.quote.version}${editable ? ", being revised" : ""})` : ""}</h2>
      {status === "revision" && <p className="pl-note"><strong>{customer.name} asked for a change:</strong> “{job.quote?.note}”</p>}
      {editable ? (
        <>
          {rows.length === 0 && <p className="pl-muted">No lines yet. Tap lines from your price list, or type your own.</p>}
          <ul className="pl-erows">
            {rows.map((r, n) => {
              const p = parsed[n];
              return (
                <li key={r.id} className="pl-erow">
                  <input className="pl-input pl-erow-label" aria-label={`Description, line ${n + 1}`} value={r.label} maxLength={80} placeholder="What is this line for?" onChange={(e) => edit(r.id, { label: e.target.value })} aria-invalid={p.label.length < 2 || undefined} />
                  <label className="pl-erow-qty"><span>Qty</span><input className="pl-input" inputMode="decimal" aria-label={`Quantity, line ${n + 1}`} value={r.qty} onChange={(e) => edit(r.id, { qty: e.target.value })} aria-invalid={p.qty === null || undefined} /></label>
                  <label className="pl-erow-unit"><span>Unit price</span><input className="pl-input" inputMode="decimal" aria-label={`Unit price, line ${n + 1}`} value={r.unit} onChange={(e) => edit(r.id, { unit: e.target.value })} aria-invalid={p.unitCents === null || undefined} /></label>
                  <span className="pl-erow-amt" aria-label={`Amount, line ${n + 1}`}>{bad(p) ? "-" : formatMoney(lineCents(p as LineItem))}</span>
                  <button type="button" className="pl-erow-x" aria-label={`Remove line ${n + 1}`} onClick={() => commit(rows.filter((x) => x.id !== r.id))}>Remove</button>
                </li>
              );
            })}
          </ul>
          <div className="pl-quick">
            <p className="pl-eyebrow">Add from your price list <span className="pl-opt">(sample prices)</span></p>
            <div className="pl-chips">
              {kit.prices.map((p) => <button key={p.label} type="button" className="pl-chipbtn" onClick={() => add({ label: p.label, qty: "1", unit: (p.unitCents / 100).toFixed(2) })} disabled={rows.length >= LIMITS.items}>{p.label} <small>{formatMoney(p.unitCents)}</small></button>)}
              <button type="button" className="pl-chipbtn" onClick={() => add({ label: "", qty: "1", unit: "" })} disabled={rows.length >= LIMITS.items}>Blank line</button>
            </div>
            {rows.length === 0 && <p className="pl-tryline"><button type="button" className="pl-btn pl-btn-quiet pl-btn-sm" onClick={() => commit((job.starter ? STARTER_ITEMS : kit.prices.slice(0, 4).map((p, n) => ({ id: "", label: p.label, qty: [2, 1, 3, 1][n], unitCents: p.unitCents }))).map((i) => ({ ...toRow(i as LineItem), id: newId() })))}>Fill sample lines</button> <span className="pl-muted">Fastest way to try the rest.</span></p>}
          </div>
          <div className="pl-esum">
            <label className="pl-etax"><span>{taxName} rate (%)</span><input className="pl-input" inputMode="decimal" aria-label="Tax rate, percent" value={tax} onChange={(e) => commit(rows, e.target.value)} aria-invalid={taxBps === null || undefined} /><small>Sample rate for the area. Set your own.</small></label>
            <dl className="pl-totals">
              <div><dt>Subtotal</dt><dd>{formatMoney(live.subtotal)}</dd></div>
              <div><dt>{taxName}</dt><dd>{formatMoney(live.tax)}</dd></div>
              <div className="pl-totals-sum"><dt>Total</dt><dd data-testid="estimate-total">{formatMoney(live.total)}</dd></div>
            </dl>
          </div>
          {problem && <p className="pl-error" role="alert">{problem}</p>}
          <p className="pl-actions"><button type="button" className="pl-btn pl-btn-primary" onClick={send}>{job.quote && job.quote.version > 0 ? "Send the revised estimate" : "Send to the customer"}</button><span className="pl-small pl-muted">Simulated. Nothing is emailed or texted.</span></p>
        </>
      ) : (
        <>
          <LineTable items={job.items} taxBps={job.taxBps} taxName={taxName} />
          {status === "sent" && (
            <div className="pl-statebox">
              <p><strong>Sent{job.quote?.sentAt ? ` ${formatStamp(job.quote.sentAt)}` : ""}. Waiting on {customer.name}.</strong> Nothing was emailed. In this demo you open the customer's view and answer for them.</p>
              <p className="pl-actions"><Link to={paths.customerQuote(ws, job.id)} className="pl-btn pl-btn-primary">Open the customer's view</Link><button type="button" className="pl-link" onClick={() => { const out = reopenQuote(job); if (out.ok === false) setProblem(out.error); else { apply(out); setRows(job.items.map(toRow)); } }}>Pull it back to edit</button></p>
            </div>
          )}
          {status === "accepted" && !job.doneAt && (
            <div className="pl-statebox">
              <p><strong>Approved by {customer.name}{job.quote?.acceptedAt ? ` on ${formatStamp(job.quote.acceptedAt)}` : ""}.</strong> These lines become the invoice.</p>
              <p className="pl-actions"><button type="button" className="pl-btn pl-btn-primary" onClick={() => go("visit")}>{job.visit ? "See the visit" : "Book the visit"}</button><button type="button" className="pl-link" onClick={() => { const out = reopenQuote(job); if (out.ok === false) setProblem(out.error); else { apply(out); setRows(job.items.map(toRow)); } }}>Change the estimate</button></p>
            </div>
          )}
          {job.doneAt && <p className="pl-small pl-muted">The work is finished, so this estimate is closed. New work for {customer.name} starts as a new job.</p>}
          {problem && <p className="pl-error" role="alert">{problem}</p>}
        </>
      )}
    </section>
  );
}

function VisitPanel({ ws, job, customer, book, apply, go }: PanelProps) {
  const today = isoDate(new Date());
  const [v, setV] = useState<Visit>(() => job.visit ?? { date: addDays(today, 1), start: "09:00", hours: 4 });
  const [editing, setEditing] = useState(!job.visit);
  const [problem, setProblem] = useState("");
  const clash = visitConflict(v, book.jobs, job.id);
  const sameDay = book.jobs.filter((o) => o.id !== job.id && o.visit && o.visit.date === v.date && !o.doneAt);
  const name = (o: Job) => customerOf(book, o)?.name ?? "another customer";
  if (job.quote?.status !== "accepted") return (
    <section className="pl-panel2" aria-labelledby="pl-p-visit"><h2 className="pl-apph2" id="pl-p-visit">Visit</h2>
      <div className="pl-blank"><p>The visit is booked once {customer.name} approves the estimate.</p><p className="pl-actions"><button type="button" className="pl-btn pl-btn-quiet" onClick={() => go("estimate")}>Go to the estimate</button></p></div>
    </section>
  );
  const book_ = (e: FormEvent) => {
    e.preventDefault();
    const out = scheduleVisit(job, v, book.jobs, today);
    if (out.ok === false) { setProblem(clash ? `That overlaps ${name(clash)}, ${clash.service.toLowerCase()}, ${visitLabel(clash.visit!)}. Choose another time.` : out.error); return; }
    setProblem(""); setEditing(false); apply(out);
  };
  return (
    <section className="pl-panel2" aria-labelledby="pl-p-visit">
      <h2 className="pl-apph2" id="pl-p-visit">Visit</h2>
      {job.visit && !editing && (
        <div className="pl-statebox">
          <p><strong>{job.doneAt ? "Work finished" : "Booked"}: {visitLabel(job.visit)}.</strong> {job.doneAt ? `Marked finished ${formatStamp(job.doneAt)}.` : `For ${customer.name}${customer.area ? ` in ${customer.area}` : ""}.`}</p>
          {job.doneAt
            ? <p className="pl-actions"><button type="button" className="pl-btn pl-btn-primary" onClick={() => go("invoice")}>{job.invoice ? "See the invoice" : "Create the invoice"}</button></p>
            : <p className="pl-actions">
                <button type="button" className="pl-btn pl-btn-primary" onClick={() => apply(finishJob(job, new Date()), "invoice")}>Mark the work finished</button>
                <button type="button" className="pl-link" onClick={() => setEditing(true)}>Change the time</button>
                <button type="button" className="pl-link" onClick={() => { if (apply(removeVisit(job))) setEditing(true); }}>Remove the visit</button>
              </p>}
          {!job.doneAt && <p className="pl-small pl-muted">In this demo you can mark it finished before the day arrives.</p>}
        </div>
      )}
      {editing && !job.doneAt && (
        <form className="pl-form" onSubmit={book_} noValidate>
          <div className="pl-visitrow">
            <div className="pl-field"><label htmlFor="pl-v-date">Date</label><input id="pl-v-date" className="pl-input" type="date" min={today} value={v.date} onChange={(e) => { setV({ ...v, date: e.target.value }); setProblem(""); }} /></div>
            <div className="pl-field"><label htmlFor="pl-v-start">Start</label><input id="pl-v-start" className="pl-input" type="time" step={900} value={v.start} onChange={(e) => { setV({ ...v, start: e.target.value }); setProblem(""); }} /></div>
            <SelectField label="Length" value={String(v.hours)} onChange={(h) => { setV({ ...v, hours: Number(h) }); setProblem(""); }}>{HOURS.map((h) => <option key={h} value={h}>{h} {h === 1 ? "hour" : "hours"}</option>)}</SelectField>
          </div>
          {clash && !problem && <p className="pl-warn" role="status">This overlaps {name(clash)}, {visitLabel(clash.visit!)}.</p>}
          {problem && <p className="pl-error" role="alert">{problem}</p>}
          {sameDay.length > 0 && <p className="pl-small pl-muted">Already on that day: {sameDay.map((o) => `${name(o)}, ${visitLabel(o.visit!).split(", ").slice(1).join(", ")}`).join("; ")}.</p>}
          <p className="pl-actions"><button type="submit" className="pl-btn pl-btn-primary">{job.visit ? "Save the new time" : "Book the visit"}</button>{job.visit && <button type="button" className="pl-link" onClick={() => { setEditing(false); setV(job.visit!); setProblem(""); }}>Keep the current time</button>}<Link to={paths.desk(ws, "calendar")} className="pl-link">Open the calendar</Link></p>
        </form>
      )}
    </section>
  );
}

function InvoicePanel({ ws, job, customer, site, book, apply, go }: PanelProps) {
  const [method, setMethod] = useState(METHODS[0]);
  const [problem, setProblem] = useState("");
  const busy = useRef(false);
  const taxName = taxNameOf(site);
  if (!job.doneAt) return (
    <section className="pl-panel2" aria-labelledby="pl-p-invoice"><h2 className="pl-apph2" id="pl-p-invoice">Invoice</h2>
      <div className="pl-blank"><p>The invoice is made from the approved estimate once the work is marked finished.</p><p className="pl-actions"><button type="button" className="pl-btn pl-btn-quiet" onClick={() => go(STAGE_INFO[stageOf(job)].step)}>Go to the next step</button></p></div>
    </section>
  );
  if (!job.invoice) return (
    <section className="pl-panel2" aria-labelledby="pl-p-invoice"><h2 className="pl-apph2" id="pl-p-invoice">Invoice</h2>
      <p className="pl-muted">These are the lines {customer.name} approved. Creating the invoice copies them as they are.</p>
      <LineTable items={job.items} taxBps={job.taxBps} taxName={taxName} />
      <p className="pl-actions"><button type="button" className="pl-btn pl-btn-primary" onClick={() => apply(createInvoice(job, book.nextInvoice, new Date()), undefined, (b) => ({ ...b, nextInvoice: b.nextInvoice + 1 }))}>Create the invoice</button></p>
    </section>
  );
  const total = totals(job.invoice.items, job.invoice.taxBps).total;
  const pay = () => {
    if (busy.current) return;
    busy.current = true;
    const out = recordPayment(job, method, new Date());
    if (out.ok === false) setProblem(out.error); else apply(out);
    busy.current = false;
  };
  return (
    <section className="pl-panel2" aria-labelledby="pl-p-invoice">
      <h2 className="pl-apph2 pl-sr" id="pl-p-invoice">Invoice</h2>
      <article className="pl-paper" style={siteStyle(site)}>
        <header className="pl-paper-head">
          <div><p className="pl-site-name">{site.name}</p><p className="pl-small pl-muted">Bill to {customer.name}{customer.area ? `, ${customer.area}` : ""}</p></div>
          <div className="pl-paper-meta"><span>Invoice {job.invoice.number}</span><span>{formatStamp(job.invoice.issuedAt)}</span><span className="pl-stage" data-tone={job.payment ? "ok" : "wait"}>{job.payment ? "Paid" : "Unpaid"}</span></div>
        </header>
        <h3 className="pl-paper-title">{job.service}</h3>
        <LineTable items={job.invoice.items} taxBps={job.invoice.taxBps} taxName={taxName} />
        {job.payment && <p className="pl-receipt" data-testid="receipt"><strong>Receipt {job.payment.receipt}.</strong> {formatMoney(job.payment.amountCents)} received by {job.payment.method.toLowerCase()} on {formatStamp(job.payment.paidAt)}.</p>}
      </article>
      {!job.payment ? (
        <div className="pl-payrow">
          <SelectField label="How was it paid?" value={method} onChange={setMethod}>{METHODS.map((m) => <option key={m} value={m}>{m}</option>)}</SelectField>
          <button type="button" className="pl-btn pl-btn-primary" onClick={pay}>Record payment of {formatMoney(total)}</button>
          <p className="pl-small pl-muted">Simulated. No card is charged and nothing is sent to {customer.name}.</p>
        </div>
      ) : (
        <div className="pl-statebox">
          <p><strong>This job is paid and closed.</strong> One payment is on record. A second one cannot be recorded.</p>
          <p className="pl-actions">
            <Link to={paths.jobNew(ws, customer.id)} className="pl-btn pl-btn-primary">Book another visit for {customer.name.split(" ")[0]}</Link>
            <Link to={paths.jobPromote(ws, job.id)} className="pl-btn pl-btn-quiet">Promote this job (optional)</Link>
            <Link to={paths.desk(ws)} className="pl-link">Back to Today</Link>
          </p>
        </div>
      )}
      {problem && <p className="pl-error" role="alert">{problem}</p>}
    </section>
  );
}

export function JobPage() {
  const ws = useWs();
  const { id } = useParams();
  const { book, site, update } = useBook(ws);
  const [params, setParams] = useSearchParams();
  const [error, setError] = useState("");
  const job = book.jobs.find((j) => j.id === id);
  const customer = job && customerOf(book, job);
  usePageTitle(job ? `${job.service}, ${customer?.name ?? ""}` : "Job");
  if (!job || !customer || !site) return <Missing ws={ws} />;
  const info = STAGE_INFO[stageOf(job)];
  const wanted = params.get("step");
  const step: Step = STEPS.some((s) => s.key === wanted) ? (wanted as Step) : info.step;
  const go = (s: Step) => { setError(""); setParams({ step: s }); };
  const apply: Apply = (out, then, also) => {
    if (out.ok === false) { setError(out.error); return false; }
    setError("");
    update((b) => { const next = replaceJob(b, out.value); return also ? also(next) : next; });
    if (then) go(then);
    return true;
  };
  const props: PanelProps = { ws, job, customer, site, book, apply, go };
  const others = book.jobs.filter((j) => j.customerId === customer.id && j.id !== job.id);
  const sum = job.items.length || job.invoice ? totals(job.invoice?.items ?? job.items, job.invoice?.taxBps ?? job.taxBps).total : null;
  return (
    <div className="pl-page">
      <header className="pl-jobhead">
        <Link to={paths.desk(ws, "requests")} className="pl-back">All jobs</Link>
        <div className="pl-jobtitle"><h1 className="pl-apph1">{job.service}</h1><StageChip job={job} /></div>
        <p className="pl-muted">{customer.name} {job.sample && <SampleTag />}{customer.area ? ` · ${customer.area}` : ""}</p>
      </header>
      <ol className="pl-stepbar" aria-label="Job steps">
        {STEPS.map((s, n) => <li key={s.key}><button type="button" data-state={stepState(job, s.key)} aria-current={step === s.key ? "step" : undefined} onClick={() => go(s.key)}><span className="pl-stepbar-n" aria-hidden="true">{n + 1}</span>{s.label}</button></li>)}
      </ol>
      {step !== info.step && (
        <p className="pl-nextbar"><span>Next for this job: <strong>{info.next.toLowerCase()}</strong></span><button type="button" className="pl-btn pl-btn-primary pl-btn-sm" onClick={() => go(info.step)}>Go there</button></p>
      )}
      {error && <p className="pl-error" role="alert">{error}</p>}
      <div className="pl-jobgrid">
        <div className="pl-jobmain">
          {step === "request" && <RequestPanel {...props} />}
          {step === "estimate" && <EstimatePanel key={`${job.id}-${canEditItems(job)}`} {...props} />}
          {step === "visit" && <VisitPanel key={`${job.id}-${job.visit ? "v" : "n"}`} {...props} />}
          {step === "invoice" && <InvoicePanel {...props} />}
        </div>
        <aside className="pl-jobside" aria-label="Customer">
          <div className="pl-card2">
            <p className="pl-eyebrow">Customer</p>
            <p><strong>{customer.name}</strong></p>
            <p className="pl-small pl-muted">{[customer.area, customer.phone, customer.email].filter(Boolean).join(" · ") || "No contact details"}</p>
            {sum !== null && <p className="pl-card2-sum"><span>{job.invoice ? "Invoice total" : "Estimate total"}</span><strong>{formatMoney(sum)}</strong></p>}
            {job.visit && <p className="pl-small">{job.doneAt ? "Visited" : "Visit"}: {visitLabel(job.visit)}</p>}
          </div>
          <div className="pl-card2">
            <p className="pl-eyebrow">Other jobs for {customer.name.split(" ")[0]}</p>
            {others.length === 0 ? <p className="pl-small pl-muted">This is their only job so far.</p> : <ul className="pl-plain">{others.map((o) => <li key={o.id}><Link to={paths.job(ws, o.id)} className="pl-linkbtn">{o.service}</Link> <StageChip job={o} /></li>)}</ul>}
            <p><Link to={paths.jobNew(ws, customer.id)} className="pl-linkbtn">New job for this customer</Link></p>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** A job added by hand, for a new customer or a return visit to one already on file. */
export function JobNew() {
  const ws = useWs();
  const { book, site, update } = useBook(ws);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const known = book.customers.find((c) => c.id === params.get("customer"));
  const [form, setForm] = useState<RequestInput>(() => ({ customerId: known?.id, name: "", phone: "", email: "", area: "", service: site?.services[0] ?? "", details: "", source: "manual", taxBps: site ? regionOf(site.city).taxBps : 0 }));
  const [errors, setErrors] = useState<RequestErrors>({});
  const [note, setNote] = useState("");
  usePageTitle("Add a job");
  if (!site) return <Missing ws={ws} />;
  const kit = kitOf(site.trade);
  const change = (patch: Partial<RequestInput>) => { setForm((f) => ({ ...f, ...patch })); setErrors({}); setNote(""); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found = requestErrors(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    const out = addRequest(book, { ...form, question: undefined, answer: undefined, sample: form.name.trim() === "Sam Rivera" }, new Date());
    if (out.ok === false) { setNote(out.error); return; }
    update(() => out.value.book);
    navigate(paths.job(ws, out.value.jobId, "estimate"));
  };
  return (
    <div className="pl-page pl-page-narrow">
      <header className="pl-jobhead"><Link to={paths.desk(ws)} className="pl-back">Today</Link><h1 className="pl-apph1">Add a job</h1><p className="pl-muted">For a call, a text or a return visit. It starts as a request, ready to price.</p></header>
      <form className="pl-form" onSubmit={submit} noValidate>
        <p className="pl-tryline"><button type="button" className="pl-btn pl-btn-quiet pl-btn-sm" onClick={() => change(form.customerId ? { details: kit.sample.job } : { name: "Sam Rivera", phone: "555-0123", email: "sam@example.com", area: "Near the school", details: kit.sample.job })}>Fill with sample details</button></p>
        <SelectField label="Customer" value={form.customerId ?? ""} onChange={(v) => change({ customerId: v || undefined })}>
          <option value="">New customer</option>
          {book.customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.area ? `, ${c.area}` : ""}</option>)}
        </SelectField>
        {!form.customerId && (
          <>
            <div className="pl-row">
              <TextField label="Name" value={form.name} onChange={(name) => change({ name })} error={errors.name} maxLength={60} autoComplete="off" />
              <TextField label="Neighbourhood" optional value={form.area} onChange={(area) => change({ area })} error={errors.area} maxLength={60} autoComplete="off" />
            </div>
            <div className="pl-row">
              <TextField label="Phone" value={form.phone} onChange={(phone) => change({ phone })} error={errors.contact} inputMode="tel" maxLength={24} autoComplete="off" hint="Phone or email, either one." />
              <TextField label="Email" value={form.email} onChange={(email) => change({ email })} inputMode="email" maxLength={80} autoComplete="off" />
            </div>
          </>
        )}
        <SelectField label="Service" value={form.service} onChange={(service) => change({ service })} error={errors.service}>{site.services.map((s) => <option key={s} value={s}>{s}</option>)}</SelectField>
        <TextArea label="What is the job?" value={form.details} onChange={(details) => change({ details })} error={errors.details} maxLength={600} />
        {note && <p className="pl-error" role="alert">{note}</p>}
        <p className="pl-actions"><button type="submit" className="pl-btn pl-btn-primary">Add the job and price it</button><Link to={paths.desk(ws)} className="pl-link">Cancel</Link></p>
      </form>
    </div>
  );
}

/** The bridge to the Project Boost pilot. It carries the business and the kind of job only; the owner starts everything else there. */
export function Promote() {
  const ws = useWs();
  const { id } = useParams();
  const { book, site } = useBook(ws);
  const repo = useRepo();
  const refresh = useRefresh();
  const navigate = useNavigate();
  const { data: existing } = useDraft();
  const [busy, setBusy] = useState(false);
  usePageTitle("Promote this job");
  const job = book.jobs.find((j) => j.id === id);
  if (!job || !site) return <Missing ws={ws} />;
  const kit = kitOf(site.trade);
  const region = regionOf(site.city);
  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await repo.saveDraft(emptyDraft({ businessName: site.name, trade: kit.pilotTrade ?? "", metro: region.metro, projectType: job.service }));
      await refresh();
      navigate(paths.newProject());
    } finally { setBusy(false); }
  };
  return (
    <div className="pl-page pl-page-narrow">
      <header className="pl-jobhead"><Link to={paths.job(ws, job.id)} className="pl-back">Back to the job</Link><p className="pl-eyebrow">Optional · separate cost</p><h1 className="pl-apph1">Promote this job</h1>
        <p className="pl-muted">Project Boost shows one finished job on its own page and, where it is open, in a local ad. Nothing is shared from here. You start a project in the pilot's own form and decide each step there.</p></header>
      {!job.doneAt ? (
        <div className="pl-blank"><p>This job is not finished yet. A job can be promoted after the work is marked finished.</p><p className="pl-actions"><Link to={paths.job(ws, job.id)} className="pl-btn pl-btn-primary">Back to the job</Link></p></div>
      ) : !kit.pilotTrade ? (
        <div className="pl-blank"><p>The pilot's project pages cover six trades so far, and {kit.name.toLowerCase()} is not one of them yet. This job cannot be carried over today.</p><p className="pl-actions"><Link to={paths.pros()} className="pl-btn pl-btn-quiet">See how local promotion works</Link><Link to={paths.job(ws, job.id)} className="pl-link">Back to the job</Link></p></div>
      ) : (
        <>
          <div className="pl-twolist">
            <div><h2 className="pl-apph2">Carried over</h2><ul className="pl-plain"><li>Business name: {site.name}</li><li>Kind of job: {job.service}</li><li>Region: {region.name}</li></ul></div>
            <div><h2 className="pl-apph2">Stays private here</h2><ul className="pl-plain"><li>The customer's name, phone, email and neighbourhood</li><li>Their message and their photo</li><li>The estimate, invoice and payment</li></ul></div>
          </div>
          <h2 className="pl-apph2">What happens there</h2>
          <ul className="pl-plain pl-plain-gap">
            <li>You add your own photo of the finished work and describe it in your words. No street address.</li>
            <li>The property owner is asked to approve before the project or its photo is shown to anyone.</li>
            <li>Paid promotion is offered only where the pilot is open, which is Phoenix-area roofing for now. Any other job gets a free project page and no price.</li>
            <li>One project and one order at a time. The pilot's own limits and checks apply.</li>
          </ul>
          {existing && !existing.sample && <p className="pl-note">You have an unfinished project in the pilot form{existing.projectType ? ` (${existing.projectType})` : ""}. Starting from this job replaces it. <Link to={paths.newProject()} className="pl-linkbtn">Open the unfinished one instead</Link></p>}
          <p className="pl-actions"><button type="button" className="pl-btn pl-btn-primary" onClick={() => void start()} disabled={busy}>{existing && !existing.sample ? "Replace it and start this project" : "Start a project from this job"}</button><Link to={paths.job(ws, job.id)} className="pl-link">Not now</Link></p>
        </>
      )}
    </div>
  );
}
