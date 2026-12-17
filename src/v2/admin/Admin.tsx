import { useState } from "react";
import { Link, NavLink, Outlet, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { SEED } from "../data";
import { templateWriter } from "../data/adcopy";
import { useAdminContractors, useAdminOrders, useAdminRequests, useAdminState, useCatalog, useProjects, useRepo, useSocialQueue } from "../data/hooks";
import { STATUS_LABEL, timeline } from "../data/orders";
import { formatMoney, PRODUCTS } from "../data/pricing";
import { LEAD_STAGES, SOURCE_LABEL, type AdminAction, type Order, type OrderStatus } from "../data/types";
import { FeedAd, type AdModel } from "../features/adpreview";
import { formatDate, plural } from "../lib/format";
import { paths } from "../lib/paths";
import { v2SitemapPaths, V2_SITEMAP_PUBLISHED } from "../seo";
import { usePageTitle } from "../Shell";
import { Button, EmptyState, Photo, SampleBadge, Tag } from "../ui";
import NotFound, { Loading } from "../pages/NotFound";
import { MoneySplit } from "../pro/Boost";

const TABS = [
  { to: paths.admin(), label: "Orders", end: true },
  { to: paths.adminContractors(), label: "Contractors" },
  { to: paths.adminRequests(), label: "Requests" },
  { to: paths.adminSocial(), label: "Social queue" },
  { to: paths.adminSite(), label: "Site" },
];
const time = (iso: string) => `${formatDate(iso)}, ${iso.slice(11, 16)} UTC`;

export function AdminLayout() {
  const repo = useRepo();
  const { data: state } = useAdminState();
  const { data: orders } = useAdminOrders();
  const [confirming, setConfirming] = useState(false);
  const stop = useMutation({ mutationFn: (on: boolean) => repo.setAdsStopped(on) });
  const live = (orders ?? []).filter((o) => o.status === "live").length;
  return (
    <div className="r2-wrap r2-admin">
      <header className="r2-admin-head">
        <div>
          <p className="r2-kicker r2-kicker-clay">REVVIN admin</p>
          <p className="r2-small r2-muted">Simulated admin role. This preview has no sign-in, so anyone who opens it sees this console. No ad, payment or message here is real.</p>
        </div>
        <div className="r2-stopbox" data-on={state?.adsStopped ?? false}>
          {state?.adsStopped ? (
            <>
              <p role="status"><strong>All ads are stopped.</strong> Since {state.stoppedAt ? time(state.stoppedAt) : "now"}. Nothing can go live.</p>
              <Button variant="secondary" size="sm" disabled={stop.isPending} onClick={() => stop.mutate(false)}>Lift the stop</Button>
            </>
          ) : (
            <>
              <p><strong>Emergency stop.</strong> Pauses every live ad at once. {plural(live, "ad")} live now.</p>
              <Button variant="secondary" size="sm" className="r2-btn-danger" onClick={() => setConfirming(true)}>Stop all ads</Button>
            </>
          )}
        </div>
      </header>
      <nav className="r2-tabs" aria-label="Admin sections">
        {TABS.map((t) => <NavLink key={t.to} to={t.to} end={t.end}>{t.label}</NavLink>)}
      </nav>
      <Outlet />
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent className="r2-dialog rounded-[6px] bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Stop every live ad?</AlertDialogTitle>
            <AlertDialogDescription className="text-base text-[hsl(var(--r2-muted))]">{plural(live, "live ad")} will be paused right away and no ad can go live until you lift the stop. Paused ads stay paused afterwards: each one is resumed by hand. No ad money is spent while an ad is paused.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="r2-btn r2-btn-secondary">Keep ads running</AlertDialogCancel>
            <AlertDialogAction className="r2-btn r2-btn-primary r2-btn-danger" onClick={() => stop.mutate(true)}>Stop all ads</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const STATES: OrderStatus[] = ["draft", "paid", "in_review", "live", "paused", "completed", "refunded"];
const tone = (s: OrderStatus) => (s === "live" ? "verified" : s === "in_review" || s === "paused" ? "featured" : undefined);

export function AdminOrders() {
  usePageTitle("Admin: orders");
  const catalog = useCatalog();
  const { data: orders } = useAdminOrders();
  const { data: projects } = useProjects({});
  const [params, setParams] = useSearchParams();
  const asked = params.get("state");
  const state = STATES.includes(asked as OrderStatus) ? (asked as OrderStatus) : "";
  if (!catalog || !orders || !projects) return <Loading />;
  // What needs REVVIN first: ads waiting for review, then paid, then running ones.
  const rank = (o: Order) => ["in_review", "paid", "live", "paused", "draft", "completed", "refunded"].indexOf(o.status);
  const list = orders.filter((o) => !state || o.status === state).sort((a, b) => rank(a) - rank(b));
  const set = (next: string) => setParams((prev) => { const p = new URLSearchParams(prev); if (next) p.set("state", next); else p.delete("state"); return p; }, { replace: true });
  return (
    <section className="r2-pro-page" aria-labelledby="r2-admin-orders">
      <div className="r2-pro-head">
        <div><h1 className="r2-h2" id="r2-admin-orders">Orders</h1><p className="r2-muted">{plural(list.length, "order")}{state ? `, ${STATUS_LABEL[state].toLowerCase()}` : ""}. Ads waiting for review are listed first.</p></div>
        <div className="r2-field" style={{ minWidth: 220 }}>
          <label className="r2-label" htmlFor="r2-admin-state">State</label>
          <select id="r2-admin-state" className="r2-select" value={state} onChange={(e) => set(e.target.value)}>
            <option value="">All states</option>
            {STATES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]} ({orders.filter((o) => o.status === s).length})</option>)}
          </select>
        </div>
      </div>
      {list.length === 0 ? <EmptyState title="No orders in this state">Choose another state, or place a Boost from the contractor app to see it arrive here.</EmptyState> : (
        <ul className="r2-rowlist">
          {list.map((o) => (
            <li key={o.id}><Link to={paths.adminOrder(o.id)}>
              <span>
                <span className="r2-tags"><Tag tone={tone(o.status)}>{STATUS_LABEL[o.status]}</Tag>{o.sample && <SampleBadge>Sample</SampleBadge>}<span className="r2-small r2-muted">{o.reference}</span></span>
                <strong>{catalog.contractor(o.contractorId)?.name}: {projects.find((p) => p.id === o.projectId)?.title ?? "A job not on the public page"}</strong>
                <span className="r2-small r2-muted">{PRODUCTS[o.productId].name}{o.credit ? ", Growth credit" : ""}. {formatDate(o.startDate)} to {formatDate(o.endDate)}. {o.areaLabel}.</span>
              </span>
              <span>{formatMoney(o.totalCents, o.currency)}</span>
            </Link></li>
          ))}
        </ul>
      )}
    </section>
  );
}

const ACTIONS: Record<OrderStatus, AdminAction[]> = { draft: [], paid: ["refund"], in_review: ["approve", "refund"], live: ["pause", "stop"], paused: ["resume", "stop"], completed: [], refunded: [] };
const ACTION_LABEL: Record<AdminAction, string> = { approve: "Approve and go live", pause: "Pause", resume: "Resume", stop: "Stop and refund unspent ad money", refund: "Refund in full" };

export function AdminOrder() {
  const { orderId } = useParams();
  const repo = useRepo();
  const catalog = useCatalog();
  const { data: orders } = useAdminOrders();
  const { data: projects } = useProjects({});
  const [problem, setProblem] = useState("");
  const order = orders?.find((o) => o.id === orderId);
  usePageTitle(order ? `Admin: ${order.reference}` : "Admin: order");
  const act = useMutation({ mutationFn: (a: AdminAction) => repo.adminAct(orderId ?? "", a), onMutate: () => setProblem(""), onError: (e) => setProblem(e instanceof Error ? e.message : "That is not allowed.") });
  const sync = useMutation({ mutationFn: () => repo.adminSyncSpend(orderId ?? ""), onMutate: () => setProblem(""), onError: (e) => setProblem(e instanceof Error ? e.message : "Spend could not be synced.") });
  if (!catalog || !orders || !projects) return <Loading />;
  if (!order) return <NotFound title="Order not found">That order is not in this tab.</NotFound>;
  const company = catalog.contractor(order.contractorId);
  const project = projects.find((p) => p.id === order.projectId);
  const model = creativeModel(order, project, company?.name ?? "", company?.initials ?? "", catalog.cityLabel(project?.citySlug ?? ""), catalog.service(project?.serviceSlug ?? "")?.singular ?? "", catalog.city(project?.citySlug ?? "")?.name ?? "");
  const busy = act.isPending || sync.isPending;
  const log = order.activity?.length ? order.activity : order.events.map((e) => ({ at: e.at, by: "system" as const, text: `${STATUS_LABEL[e.status]}.${e.note ? ` ${e.note}` : ""}` }));

  return (
    <section className="r2-pro-page" aria-labelledby="r2-admin-order">
      <Link className="r2-back" to={paths.admin()}><ArrowLeft size={16} aria-hidden="true" />Orders</Link>
      <div style={{ display: "grid", gap: 8 }}>
        <div className="r2-tags"><Tag tone={tone(order.status)}>{STATUS_LABEL[order.status]}</Tag>{order.sample && <SampleBadge>Sample order, read only</SampleBadge>}<span className="r2-small r2-muted">Order {order.reference}</span></div>
        <h1 className="r2-h2" id="r2-admin-order">{company?.name}: {project?.title ?? "A job not on the public page"}</h1>
      </div>
      {problem && <p className="r2-notice r2-notice-error" role="alert">{problem}</p>}

      <div className="r2-checkout">
        <div style={{ display: "grid", gap: 32, alignContent: "start" }}>
          <section className="r2-block" aria-labelledby="r2-a-actions">
            <h2 className="r2-h3" id="r2-a-actions">Campaign</h2>
            <dl className="r2-dl">
              <div><dt>Boost</dt><dd>{PRODUCTS[order.productId].name}, {order.days} days{order.credit ? ". Paid with a Growth credit." : ""}</dd></div>
              <div><dt>Area</dt><dd>{order.areaLabel}</dd></div>
              <div><dt>Planned dates</dt><dd>{formatDate(order.startDate)} to {formatDate(order.endDate)}</dd></div>
              <div><dt>Ad money spent</dt><dd>{formatMoney(order.adSpentCents, order.currency)} of {formatMoney(order.adsCents, order.currency)}{order.simulated ? " (simulated)" : ""}</dd></div>
              {order.refundCents > 0 && <div><dt>Refunded</dt><dd>{formatMoney(order.refundCents, order.currency)}</dd></div>}
            </dl>
            {!order.sample && (ACTIONS[order.status].length > 0 || order.status === "live") && (
              <div className="r2-inline-actions">
                {order.status === "live" && <Button variant="secondary" size="sm" disabled={busy} onClick={() => sync.mutate()}>Sync spend (simulated)</Button>}
                {ACTIONS[order.status].map((a) => <Button key={a} variant={a === "approve" ? "primary" : "secondary"} size="sm" className={a === "stop" || a === "refund" ? "r2-btn-danger" : undefined} disabled={busy} onClick={() => act.mutate(a)}>{ACTION_LABEL[a]}</Button>)}
              </div>
            )}
            {!order.sample && order.status === "draft" && <p className="r2-small r2-muted">Not paid yet. Nothing to do until the contractor finishes checkout.</p>}
          </section>

          <section className="r2-block" aria-labelledby="r2-a-rights">
            <h2 className="r2-h3" id="r2-a-rights">Rights confirmations</h2>
            <ul className="r2-termlist" style={{ marginTop: 0 }}>
              <li>I own these photos or have permission to use them</li>
              <li>The homeowner agreed to this job being shown</li>
            </ul>
            <p className="r2-small r2-muted">Both confirmed by {company?.name} on {time(order.confirmedAt)}{order.sample ? " (sample)." : "."}</p>
          </section>

          <section className="r2-block" aria-labelledby="r2-a-money">
            <h2 className="r2-h3" id="r2-a-money">Money</h2>
            <MoneySplit order={order} />
          </section>

          <section className="r2-block" aria-labelledby="r2-a-status">
            <h2 className="r2-h3" id="r2-a-status">Status</h2>
            <ol className="r2-timeline">
              {timeline(order).map((s, i) => <li key={i} data-state={s.state}><p><strong>{s.label}</strong></p><p className="r2-small r2-muted">{s.at ? formatDate(s.at) : "Not yet"}{s.note ? `. ${s.note}` : ""}</p></li>)}
            </ol>
          </section>

          <section className="r2-block" aria-labelledby="r2-a-log">
            <h2 className="r2-h3" id="r2-a-log">Event log</h2>
            <ol className="r2-log">
              {[...log].reverse().map((e, i) => <li key={i}><span className="r2-small r2-muted">{time(e.at)} · {e.by === "admin" ? "Admin" : e.by === "contractor" ? "Contractor" : "System"}</span><span>{e.text}</span></li>)}
            </ol>
          </section>
        </div>

        <section className="r2-checkout-preview" aria-labelledby="r2-a-creative">
          <h2 className="r2-h3" id="r2-a-creative">Approved creative</h2>
          <p className="r2-small r2-muted">{order.creative ? `Snapshot taken at payment, ${time(order.creative.capturedAt)}. Later edits to the job do not change it.` : order.sample ? "Sample order: shown from the sample project, since no snapshot was taken." : "No snapshot yet. It is taken when the order is paid."}</p>
          {model ? <div style={{ maxWidth: 380 }}><FeedAd model={model} /></div> : <EmptyState as="h3" title="Nothing to show yet" />}
        </section>
      </div>
    </section>
  );
}

function creativeModel(order: Order, project: { title: string; size?: string; durationDays: number; hero: AdModel["photos"][number]; details: AdModel["photos"] } | undefined, name: string, initials: string, cityLabel: string, singular: string, cityName: string): AdModel | null {
  const base = { kicker: "", cityLabel, completed: "", done: "", stayed: "", size: "", days: null };
  if (order.creative) {
    const c = order.creative;
    return { ...base, copy: { primary: c.primary, headline: c.headline, meta: c.meta, cta: "Get a quote" }, photos: c.photos, business: { name: c.businessName, initials: c.initials } };
  }
  if (!project || !order.sample) return null;
  return { ...base, copy: templateWriter({ businessName: name, title: project.title, singular, cityName, cityLabel, size: project.size, days: project.durationDays }), photos: [project.hero, ...project.details], business: { name, initials } };
}

export function AdminContractors() {
  usePageTitle("Admin: contractors");
  const catalog = useCatalog();
  const { data: rows } = useAdminContractors();
  if (!catalog || !rows) return <Loading />;
  return (
    <section className="r2-pro-page" aria-labelledby="r2-admin-contractors">
      <div className="r2-pro-head"><div><h1 className="r2-h2" id="r2-admin-contractors">Contractors</h1><p className="r2-muted">{plural(rows.length, "business", "businesses")}. Twelve are invented samples.</p></div></div>
      <div className="r2-tablewrap" tabIndex={0} role="region" aria-label="Contractors table">
        <table className="r2-data">
          <thead><tr><th scope="col">Business</th><th scope="col">Area</th><th scope="col">Jobs</th><th scope="col">Boosts</th><th scope="col">Requests</th><th scope="col">Status</th></tr></thead>
          <tbody>
            {rows.map(({ contractor: c, projects, boosts, requests }) => (
              <tr key={c.id}>
                <th scope="row"><Link className="r2-inline" to={paths.company(c.slug)}>{c.name}</Link></th>
                <td>{catalog.market(c.marketSlug)?.name}</td><td>{projects}</td><td>{boosts}</td><td>{requests}</td>
                <td><span className="r2-tags">{c.sample ? <SampleBadge>Sample</SampleBadge> : <Tag>Simulated sign-up</Tag>}{c.verified && <Tag tone="verified">Verified</Tag>}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function AdminRequests() {
  usePageTitle("Admin: requests");
  const { data: rows } = useAdminRequests();
  if (!rows) return <Loading />;
  const by = (stage: string) => rows.filter((r) => r.stage === stage).length;
  return (
    <section className="r2-pro-page" aria-labelledby="r2-admin-requests">
      <div className="r2-pro-head"><div><h1 className="r2-h2" id="r2-admin-requests">Requests</h1><p className="r2-muted">Counts and stages only. A homeowner's name, contact details and message are shown to the company they chose and nobody else, including here.</p></div></div>
      <dl className="r2-stats">
        <div><dt>All requests</dt><dd>{rows.length}</dd></div>
        <div><dt>New</dt><dd>{by("new")}</dd><p>Not yet answered</p></div>
        <div><dt>Won</dt><dd>{by("won")}</dd></div>
        <div><dt>Marked not valid</dt><dd>{rows.filter((r) => !r.valid).length}</dd></div>
      </dl>
      {rows.length === 0 ? <EmptyState title="No requests yet">Send one from a project page and it shows here without the homeowner's details.</EmptyState> : (
        <div className="r2-tablewrap" tabIndex={0} role="region" aria-label="Requests table">
          <table className="r2-data">
            <thead><tr><th scope="col">Reference</th><th scope="col">Company</th><th scope="col">About</th><th scope="col">Source</th><th scope="col">Stage</th><th scope="col">Received</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{r.reference}{r.sample && <> <SampleBadge>Sample</SampleBadge></>}</th>
                  <td>{r.contractorName}</td><td>{r.projectTitle || "Company page"}</td><td>{SOURCE_LABEL[r.source]}</td>
                  <td>{LEAD_STAGES.find((s) => s.value === r.stage)?.label}{!r.valid && ", not valid"}</td><td>{formatDate(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function AdminSocial() {
  usePageTitle("Admin: social queue");
  const repo = useRepo();
  const catalog = useCatalog();
  const { data: items } = useSocialQueue();
  const set = useMutation({ mutationFn: ({ id, status }: { id: string; status: "ready" | "scheduled" }) => repo.setSocialStatus(id, status) });
  if (!catalog || !items) return <Loading />;
  return (
    <section className="r2-pro-page" aria-labelledby="r2-admin-social">
      <div className="r2-pro-head"><div><h1 className="r2-h2" id="r2-admin-social">Social queue</h1><p className="r2-muted">Jobs ready to feature as "Project of the day" on REVVIN's own pages. Only jobs whose owner confirmed photo rights and homeowner agreement at checkout appear here. Nothing is posted from this preview.</p></div></div>
      {items.length === 0 ? <EmptyState title="Nothing ready">A job appears here once its Boost is paid and both confirmations are on file.</EmptyState> : (
        <ul className="r2-list">
          {items.map(({ project, contractor, reference, status, caption }) => (
            <li key={project.id} className="r2-item">
              <Photo src={project.hero.src} alt="" ratio="4/3" sample={!project.hero.own} className="r2-item-photo" />
              <div className="r2-item-body">
                <div className="r2-tags"><Tag tone={status === "scheduled" ? "verified" : undefined}>{status === "scheduled" ? "Scheduled" : "Ready"}</Tag>{project.sample && <SampleBadge>Sample project</SampleBadge>}<span className="r2-small r2-muted">Rights on file: {reference}</span></div>
                <h2 className="r2-item-title"><Link to={paths.project(project.slug)}>{project.title}</Link></h2>
                <p className="r2-small r2-muted">{contractor.name}, {catalog.cityLabel(project.citySlug)}</p>
                <p className="r2-caption"><span className="r2-kicker">Draft caption</span>{caption}</p>
                <div className="r2-item-actions">
                  <Button size="sm" variant="secondary" disabled={set.isPending} onClick={() => set.mutate({ id: project.id, status: status === "scheduled" ? "ready" : "scheduled" })}>{status === "scheduled" ? "Take off the schedule" : "Mark as scheduled"}</Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AdminSite() {
  usePageTitle("Admin: site");
  const pathsList = v2SitemapPaths(SEED);
  return (
    <section className="r2-pro-page" aria-labelledby="r2-admin-site">
      <div className="r2-pro-head"><div><h1 className="r2-h2" id="r2-admin-site">Site</h1><p className="r2-muted">The sitemap section for REVVIN 2.0 pages.</p></div></div>
      <p className="r2-notice">{V2_SITEMAP_PUBLISHED ? "These pages are in the published sitemap." : `Held back until launch. These ${pathsList.length} addresses are not in the published sitemap, every 2.0 page is marked "noindex", and the published site shows "page not found" for all of them.`}</p>
      <ul className="r2-paths">{pathsList.map((p) => <li key={p}><Link to={p}>{p}</Link></li>)}</ul>
    </section>
  );
}
