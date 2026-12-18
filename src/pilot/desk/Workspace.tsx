import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation, useParams, useSearchParams } from "react-router-dom";
import { paths } from "../config";
import NotFound from "../pages/NotFound";
import { usePageTitle } from "../ui";
import { addDays, customerOf, endTime, figures, formatDay, formatMoney, formatStamp, formatTime, isIsoDate, isoDate, isWs, jobTotal, queues, STAGE_INFO, stageOf, visitLabel, weekStart, type Job, type Ws } from "./logic";
import { ConfirmButton, SampleTag, SiteView, StageChip } from "./parts";
import { useBook, useDesk } from "./store";

export function useWs(): Ws { const { ws } = useParams(); return isWs(ws) ? ws : "demo"; }
const todayIso = () => isoDate(new Date());

/** The workspace frame: a sidebar on wide screens, a bottom bar on a phone. No sign-in; everything shown is kept in this browser. */
export function DeskShell() {
  const { ws } = useParams();
  if (!isWs(ws)) return <div className="pl"><NotFound /></div>;
  return <DeskFrame ws={ws} />;
}

function DeskFrame({ ws }: { ws: Ws }) {
  const { ready, state, set } = useDesk();
  const { book, site } = useBook(ws);
  const { pathname, search } = useLocation();
  const [more, setMore] = useState(false);
  useEffect(() => { setMore(false); try { window.scrollTo(0, 0); } catch { /* not in a browser */ } }, [pathname, search]);
  useEffect(() => { document.documentElement.dataset.plTheme = state.theme; return () => { delete document.documentElement.dataset.plTheme; }; }, [state.theme]);
  const q = queues(book, todayIso());
  const links: { to: string; label: string; count?: number; end?: boolean }[] = [
    { to: paths.desk(ws), label: "Today", end: true },
    { to: paths.desk(ws, "requests"), label: "Requests", count: q.requests.length },
    { to: paths.desk(ws, "calendar"), label: "Calendar", count: q.today.length },
    { to: paths.desk(ws, "invoices"), label: "Invoices", count: q.toInvoice.length + q.unpaid.length },
    { to: paths.desk(ws, "estimates"), label: "Estimates", count: q.toSend.length + q.waiting.length },
    { to: paths.desk(ws, "customers"), label: "Customers" },
    { to: paths.desk(ws, "website"), label: "My website" },
    { to: paths.desk(ws, "promotion"), label: "Local promotion" },
  ];
  const item = (l: (typeof links)[number]) => <NavLink key={l.to} to={l.to} end={l.end}><span>{l.label}</span>{l.count ? <span className="pl-count" aria-label={`${l.count} to do`}>{l.count}</span> : null}</NavLink>;
  const other: Ws = ws === "demo" ? "mine" : "demo";
  const extras = (
    <>
      {ws === "demo"
        ? <Link to={state.site ? paths.desk("mine") : paths.start()}>{state.site ? "Switch to my test business" : "Build my own website"}</Link>
        : <Link to={paths.desk(other)}>Switch to the sample company</Link>}
      <button type="button" className="pl-linkbtn" onClick={() => set((s) => ({ ...s, theme: s.theme === "dark" ? "light" : "dark" }))} aria-pressed={state.theme === "dark"}>{state.theme === "dark" ? "Use the light theme" : "Use the dark theme"}</button>
      <Link to={paths.home()}>Leave the workspace</Link>
    </>
  );
  const missing = ready && ws === "mine" && !site;
  return (
    <div className="pl pl-app" data-theme={state.theme}>
      <a className="pl-skip" href="#pl-main">Skip to content</a>
      <aside className="pl-side">
        <Link to={paths.home()} className="pl-wordmark pl-wordmark-sm" aria-label="REVVIN home">REVVIN</Link>
        <p className="pl-side-biz"><strong>{site?.name ?? "Your business"}</strong><span>{ws === "demo" ? "Sample company" : "Your test business"}</span></p>
        {!missing && <Link to={paths.jobNew(ws)} className="pl-btn pl-btn-primary pl-btn-sm">Add a job</Link>}
        {!missing && <nav className="pl-side-nav" aria-label="Workspace">{links.map(item)}</nav>}
        <div className="pl-side-foot">{extras}<p>Demo. Kept in this browser only. Nothing is sent or charged.</p></div>
      </aside>
      <div className="pl-appcol">
        <header className="pl-apptop">
          <Link to={paths.home()} className="pl-wordmark pl-wordmark-sm" aria-label="REVVIN home">REVVIN</Link>
          <p className="pl-apptop-biz"><strong>{site?.name ?? "Your business"}</strong><span>{ws === "demo" ? "Sample" : "Test"}</span></p>
          {!missing && <Link to={paths.jobNew(ws)} className="pl-btn pl-btn-primary pl-btn-sm">Add a job</Link>}
        </header>
        <main id="pl-main" tabIndex={-1} className="pl-appmain" aria-busy={!ready}>
          {!ready ? null : missing ? (
            <div className="pl-page pl-stack">
              <h1 className="pl-apph1">Your workspace starts with your website.</h1>
              <p className="pl-muted">Build a test website first. Its request form feeds this workspace. It takes a couple of minutes and needs no sign-up.</p>
              <p className="pl-actions"><Link to={paths.start()} className="pl-btn pl-btn-primary">Build my free website</Link><Link to={paths.desk("demo")} className="pl-link">Open the sample company instead</Link></p>
            </div>
          ) : <Outlet />}
        </main>
        <p className="pl-appnote">Demo. Kept in this browser only. Nothing is sent or charged.</p>
      </div>
      {!missing && (
        <nav className="pl-tabbar" aria-label="Workspace, short">
          {links.slice(0, 4).map(item)}
          <button type="button" aria-expanded={more} aria-controls="pl-more" onClick={() => setMore((m) => !m)}><span>More</span></button>
        </nav>
      )}
      {more && <div className="pl-moresheet" id="pl-more"><nav aria-label="More workspace pages">{links.slice(4).map(item)}</nav><div className="pl-side-foot">{extras}</div></div>}
    </div>
  );
}

function Page({ title, kicker, action, children }: { title: string; kicker?: string; action?: ReactNode; children: ReactNode }) {
  usePageTitle(title);
  return (
    <div className="pl-page">
      <header className="pl-pagehead"><div>{kicker && <p className="pl-eyebrow">{kicker}</p>}<h1 className="pl-apph1">{title}</h1></div>{action}</header>
      {children}
    </div>
  );
}
const Empty = ({ title, children }: { title: string; children: ReactNode }) => <div className="pl-blank"><h2 className="pl-apph2">{title}</h2>{children}</div>;

function Rows({ ws, jobs, meta, action, chip }: { ws: Ws; jobs: Job[]; meta?: (j: Job) => string; action?: (j: Job) => string; chip?: boolean }) {
  const { book } = useBook(ws);
  return (
    <ul className="pl-qrows">
      {jobs.map((j) => {
        const c = customerOf(book, j);
        return (
          <li key={j.id}>
            <Link to={paths.job(ws, j.id)} className="pl-qrow">
              <span className="pl-qrow-main"><strong>{c?.name}</strong><span>{j.service}</span></span>
              {chip && <StageChip job={j} />}
              {meta && <span className="pl-qrow-meta">{meta(j)}</span>}
              <span className="pl-qrow-act">{action ? action(j) : STAGE_INFO[stageOf(j)].next}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
function Queue({ ws, title, jobs, meta, action }: { ws: Ws; title: string; jobs: Job[]; meta?: (j: Job) => string; action?: (j: Job) => string }) {
  if (jobs.length === 0) return null;
  return <section className="pl-queue"><h2 className="pl-apph2">{title} <span className="pl-count">{jobs.length}</span></h2><Rows ws={ws} jobs={jobs} meta={meta} action={action} /></section>;
}
const money = (j: Job) => formatMoney(jobTotal(j));
const when = (j: Job) => (j.visit ? `${formatTime(j.visit.start)} to ${formatTime(endTime(j.visit))}` : "");

export function Today() {
  const ws = useWs();
  const { book, site } = useBook(ws);
  const { resetDemo } = useDesk();
  const today = todayIso();
  const q = queues(book, today), f = figures(book);
  const starter = q.requests.find((j) => j.starter);
  const open = book.jobs.filter((j) => stageOf(j) !== "paid").length;
  return (
    <Page title="Today" kicker={formatDay(today, true)}>
      {starter && (
        <div className="pl-starter">
          <div><p className="pl-eyebrow">Start here</p><p><strong>Take one job from request to receipt.</strong> {customerOf(book, starter)?.name} asked for {starter.service.toLowerCase()} through the website. Price it, book it, invoice it.</p></div>
          <Link to={paths.job(ws, starter.id)} className="pl-btn pl-btn-primary">Open the request</Link>
        </div>
      )}
      <dl className="pl-figs">
        <div><dt>Unpaid invoices</dt><dd data-testid="fig-unpaid">{formatMoney(f.unpaid)}</dd></div>
        <div><dt>Approved work in progress</dt><dd>{formatMoney(f.approved)}</dd></div>
        <div><dt>Estimates with customers</dt><dd>{formatMoney(f.waiting)}</dd></div>
        <div><dt>Collected</dt><dd data-testid="fig-collected">{formatMoney(f.collected)}</dd></div>
      </dl>
      {book.jobs.length === 0 ? (
        <Empty title="No jobs yet.">
          <p className="pl-muted">Send yourself a request from your website to see it arrive here, or add a job by hand.</p>
          <p className="pl-actions"><Link to={paths.site(ws)} className="pl-btn pl-btn-primary">Open my website as a homeowner</Link><Link to={paths.jobNew(ws)} className="pl-btn pl-btn-quiet">Add a job</Link></p>
        </Empty>
      ) : open === 0 ? <Empty title="Nothing waiting on you."><p className="pl-muted">Every job is paid. Add a new one or book a return visit from a customer's record.</p><p className="pl-actions"><Link to={paths.jobNew(ws)} className="pl-btn pl-btn-primary">Add a job</Link></p></Empty> : (
        <div className="pl-queues">
          <Queue ws={ws} title="On site today" jobs={q.today} meta={(j) => (j.visit!.date < today ? `${formatDay(j.visit!.date)}, not marked finished` : when(j))} />
          <Queue ws={ws} title="New requests" jobs={q.requests} meta={(j) => formatStamp(j.createdAt)} />
          <Queue ws={ws} title="Estimates to send" jobs={q.toSend} meta={(j) => (j.items.length ? money(j) : "Not priced")} />
          <Queue ws={ws} title="Approved, needs a date" jobs={q.toBook} meta={money} />
          <Queue ws={ws} title="Finished, needs an invoice" jobs={q.toInvoice} meta={money} />
          <Queue ws={ws} title="Unpaid invoices" jobs={q.unpaid} meta={(j) => `${j.invoice!.number} · ${money(j)}`} />
          <Queue ws={ws} title="Waiting on the customer" jobs={q.waiting} meta={money} />
          <Queue ws={ws} title="Coming up" jobs={q.upcoming} meta={(j) => visitLabel(j.visit!)} action={() => "Open"} />
        </div>
      )}
      <div className="pl-pagefoot">
        {ws === "demo"
          ? <ConfirmButton label="Reset the sample data" question={`This puts ${site?.name}'s sample records back to how they started. Your own test business is not touched.`} confirm="Yes, reset the samples" onConfirm={resetDemo} />
          : <Link to={paths.start()} className="pl-linkbtn">Edit or reset my test business</Link>}
      </div>
    </Page>
  );
}

export function Requests() {
  const ws = useWs();
  const { book } = useBook(ws);
  const fresh = book.jobs.filter((j) => stageOf(j) === "request");
  const rest = book.jobs.filter((j) => stageOf(j) !== "request");
  return (
    <Page title="Requests" action={<Link to={paths.jobNew(ws)} className="pl-btn pl-btn-quiet pl-btn-sm">Add a job by hand</Link>}>
      <section className="pl-queue">
        <h2 className="pl-apph2">New <span className="pl-count">{fresh.length}</span></h2>
        {fresh.length ? <Rows ws={ws} jobs={fresh} meta={(j) => `${j.source === "site" ? "Website" : "Added by hand"} · ${formatStamp(j.createdAt)}`} />
          : <Empty title="No new requests."><p className="pl-muted">Requests from your website land here. Try one yourself.</p><p className="pl-actions"><Link to={paths.site(ws)} className="pl-btn pl-btn-primary">Open the website as a homeowner</Link></p></Empty>}
      </section>
      {rest.length > 0 && <section className="pl-queue"><h2 className="pl-apph2">All other jobs</h2><Rows ws={ws} jobs={rest} chip meta={(j) => (j.items.length ? money(j) : "")} action={() => "Open"} /></section>}
    </Page>
  );
}

export function Customers() {
  const ws = useWs();
  const { book } = useBook(ws);
  return (
    <Page title="Customers" action={<Link to={paths.jobNew(ws)} className="pl-btn pl-btn-quiet pl-btn-sm">Add a customer and job</Link>}>
      {book.customers.length === 0 ? <Empty title="No customers yet."><p className="pl-muted">A customer is added with their first request.</p><p className="pl-actions"><Link to={paths.jobNew(ws)} className="pl-btn pl-btn-primary">Add a job</Link></p></Empty> : (
        <ul className="pl-people">
          {book.customers.map((c) => {
            const jobs = book.jobs.filter((j) => j.customerId === c.id);
            const paid = jobs.reduce((s, j) => s + (j.payment?.amountCents ?? 0), 0);
            return (
              <li key={c.id}>
                <div className="pl-person">
                  <div><h2 className="pl-apph2">{c.name} {c.sample && <SampleTag />}</h2><p className="pl-small pl-muted">{[c.area, c.phone, c.email].filter(Boolean).join(" · ")}</p></div>
                  <p className="pl-small pl-muted">{jobs.length} {jobs.length === 1 ? "job" : "jobs"} · {formatMoney(paid)} paid</p>
                  <Link to={paths.jobNew(ws, c.id)} className="pl-btn pl-btn-quiet pl-btn-sm">New job for {c.name.split(" ")[0]}</Link>
                </div>
                <Rows ws={ws} jobs={jobs} chip meta={(j) => (j.items.length ? money(j) : "")} action={() => "Open"} />
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}

export function Estimates() {
  const ws = useWs();
  const { book } = useBook(ws);
  const list = book.jobs.filter((j) => j.quote);
  const unpriced = book.jobs.filter((j) => stageOf(j) === "request");
  return (
    <Page title="Estimates">
      {unpriced.length > 0 && <Queue ws={ws} title="Requests not priced yet" jobs={unpriced} meta={(j) => formatStamp(j.createdAt)} />}
      {list.length === 0 ? <Empty title="No estimates yet."><p className="pl-muted">Open a request and add your prices. The estimate shows here once it is started.</p><p className="pl-actions"><Link to={paths.desk(ws, "requests")} className="pl-btn pl-btn-primary">Go to requests</Link></p></Empty>
        : <section className="pl-queue"><h2 className="pl-apph2">All estimates</h2><Rows ws={ws} jobs={list} chip meta={money} action={(j) => (["estimate", "revision", "sent"].includes(stageOf(j)) ? STAGE_INFO[stageOf(j)].next : "Open")} /></section>}
    </Page>
  );
}

export function CalendarPage() {
  const ws = useWs();
  const { book } = useBook(ws);
  const [params] = useSearchParams();
  const today = todayIso();
  const wanted = params.get("week") ?? "";
  const start = weekStart(isIsoDate(wanted) ? wanted : today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const visits = book.jobs.filter((j) => j.visit).sort((a, b) => a.visit!.start.localeCompare(b.visit!.start));
  const week = (iso: string) => `${paths.desk(ws, "calendar")}?week=${iso}`;
  const toBook = book.jobs.filter((j) => stageOf(j) === "approved");
  return (
    <Page title="Calendar" kicker={`${formatDay(start)} to ${formatDay(days[6])}`} action={
      <p className="pl-btn-row"><Link to={week(addDays(start, -7))} className="pl-btn pl-btn-quiet pl-btn-sm">Earlier</Link><Link to={paths.desk(ws, "calendar")} className="pl-btn pl-btn-quiet pl-btn-sm">This week</Link><Link to={week(addDays(start, 7))} className="pl-btn pl-btn-quiet pl-btn-sm">Later</Link></p>}>
      <ol className="pl-week">
        {days.map((d) => {
          const list = visits.filter((j) => j.visit!.date === d);
          return (
            <li key={d} data-today={d === today || undefined} data-empty={list.length === 0 || undefined}>
              <h2 className="pl-week-day">{formatDay(d)}{d === today && <span className="pl-tag">Today</span>}</h2>
              {list.length === 0 ? <p className="pl-week-none">Free</p> : list.map((j) => (
                <Link key={j.id} to={paths.job(ws, j.id, "visit")} className="pl-visit" data-done={Boolean(j.doneAt) || undefined}>
                  <span className="pl-visit-time">{when(j)}</span><strong>{customerOf(book, j)?.name}</strong><span>{j.service}</span>{j.doneAt && <span className="pl-visit-done">Finished</span>}
                </Link>
              ))}
            </li>
          );
        })}
      </ol>
      <Queue ws={ws} title="Approved, needs a date" jobs={toBook} meta={money} />
    </Page>
  );
}

export function Invoices() {
  const ws = useWs();
  const { book } = useBook(ws);
  const f = figures(book);
  const list = book.jobs.filter((j) => j.invoice).sort((a, b) => b.invoice!.number.localeCompare(a.invoice!.number));
  const ready = book.jobs.filter((j) => stageOf(j) === "done");
  return (
    <Page title="Invoices">
      <dl className="pl-figs pl-figs-2"><div><dt>Unpaid</dt><dd>{formatMoney(f.unpaid)}</dd></div><div><dt>Collected</dt><dd>{formatMoney(f.collected)}</dd></div></dl>
      <Queue ws={ws} title="Finished, needs an invoice" jobs={ready} meta={money} />
      {list.length === 0 ? <Empty title="No invoices yet."><p className="pl-muted">An invoice is made from the approved estimate when a job is marked finished.</p><p className="pl-actions"><Link to={paths.desk(ws)} className="pl-btn pl-btn-primary">See what is next on Today</Link></p></Empty>
        : <section className="pl-queue"><h2 className="pl-apph2">All invoices</h2><Rows ws={ws} jobs={list} chip meta={(j) => `${j.invoice!.number} · ${money(j)}`} action={(j) => (j.payment ? "Receipt" : "Record the payment")} /></section>}
    </Page>
  );
}

export function WebsitePage() {
  const ws = useWs();
  const { site } = useBook(ws);
  if (!site) return null;
  return (
    <Page title="My website" action={<p className="pl-btn-row"><Link to={paths.site(ws)} className="pl-btn pl-btn-primary pl-btn-sm">View like a homeowner</Link>{ws === "mine" && <Link to={paths.start()} className="pl-btn pl-btn-quiet pl-btn-sm">Edit</Link>}</p>}>
      <p className="pl-muted" style={{ maxWidth: "62ch" }}>{ws === "demo" ? "This is the sample company's site. Its request form adds a request to this workspace. To change a site, build your own." : "Your test site. It is not published and has no public address. Its request form adds a request to this workspace."}</p>
      {ws === "demo" && <p className="pl-actions"><Link to={paths.start()} className="pl-link">Build my own website</Link></p>}
      <div className="pl-frame" style={{ marginTop: 20, maxWidth: 760 }}><SiteView site={site} heading="h2" compact /></div>
    </Page>
  );
}

export function PromotionPage() {
  const ws = useWs();
  const { book } = useBook(ws);
  const finished = book.jobs.filter((j) => j.doneAt);
  return (
    <Page title="Local promotion" kicker="Optional · separate cost">
      <div className="pl-stack" style={{ maxWidth: "64ch" }}>
        <p>Project Boost turns one finished job into a project page and, where it is open, a local ad. It is bought once per job and is not part of any plan. Nothing here is shared unless you start it.</p>
        <p className="pl-muted">Paid promotion is being tested with Phoenix-area roofing first. Every other job can have a free project page.</p>
        <p className="pl-actions"><Link to={paths.pros()} className="pl-link">How local promotion works</Link><Link to={paths.roofersPhoenix()} className="pl-link">The Phoenix roofing offer</Link></p>
      </div>
      {finished.length === 0 ? <Empty title="No finished jobs yet."><p className="pl-muted">A job can be promoted after the work is marked finished.</p><p className="pl-actions"><Link to={paths.desk(ws)} className="pl-btn pl-btn-primary">See what is next on Today</Link></p></Empty>
        : <section className="pl-queue"><h2 className="pl-apph2">Finished jobs</h2><ul className="pl-qrows">{finished.map((j) => (
          <li key={j.id}><Link to={paths.jobPromote(ws, j.id)} className="pl-qrow"><span className="pl-qrow-main"><strong>{j.service}</strong><span>Finished {formatStamp(j.doneAt!)}</span></span><span className="pl-qrow-act">Promote this job</span></Link></li>))}</ul></section>}
      <section className="pl-queue">
        <h2 className="pl-apph2">Pilot test records</h2>
        <p className="pl-small pl-muted" style={{ maxWidth: "64ch" }}>Projects, owner approvals, test orders and results from the Project Boost pilot are kept on the pilot's test server, apart from this browser-only workspace.</p>
        <p className="pl-actions"><Link to={paths.myPage()} className="pl-link">My pilot projects</Link><Link to={paths.inbox()} className="pl-link">Pilot request inbox</Link><Link to={paths.guide()} className="pl-link">Pilot test guide</Link></p>
      </section>
    </Page>
  );
}
