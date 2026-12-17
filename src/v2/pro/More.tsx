import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { useAccount, useAnalytics, useCatalog, useOrders, useOwnProjects, useRepo } from "../data/hooks";
import { growthSummary } from "../data/growth";
import { STATUS_LABEL } from "../data/orders";
import { formatMoney, PLANS, PRODUCTS } from "../data/pricing";
import { FormError } from "../data/pro";
import { SOURCE_LABEL, type LeadSource } from "../data/types";
import { formatDate, formatMonth, formatNumber, plural } from "../lib/format";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button, EmptyState, Tag, TextField } from "../ui";
import { Loading } from "../pages/NotFound";

const LINKS = [
  { to: paths.proProfile(), title: "Profile and branding", text: "Name, trades, service area, logo and the words on your page." },
  { to: paths.proBilling(), title: "Billing", text: "Your plan and what each Boost cost." },
  { to: paths.proWebsite(), title: "Website and domain", text: "Put your projects on your own site, or point a domain at your page." },
  { to: paths.proGrowth(), title: "Growth plan", text: "Two Boosts a month, what is scheduled and this month's results." },
];

export function Account() {
  usePageTitle("Account");
  const { data: account } = useAccount();
  if (!account) return <Loading />;
  return (
    <div className="r2-pro-page">
      <header className="r2-pro-head"><div><h1 className="r2-h2">Account</h1><p className="r2-muted">{account.contractor.name}. {PLANS[account.plan].name} plan.</p></div></header>
      <ul className="r2-rowlist r2-rowlist-big">
        {LINKS.map((l) => <li key={l.to}><Link to={l.to}><span><strong>{l.title}</strong><span className="r2-small r2-muted">{l.text}</span></span><span aria-hidden="true">&rsaquo;</span></Link></li>)}
      </ul>
      <Link className="r2-link" to={paths.company(account.contractor.slug)}>See my public page</Link>
    </div>
  );
}

export function Insights() {
  usePageTitle("Insights");
  const { data } = useAnalytics();
  if (!data) return <Loading />;
  const views = data.projectViews.reduce((n, p) => n + p.views, 0);
  const sources = Object.keys(SOURCE_LABEL) as LeadSource[];
  const top = Math.max(1, ...sources.map((s) => data.requestsBySource[s]));
  return (
    <div className="r2-pro-page">
      <header className="r2-pro-head"><div><h1 className="r2-h2">Insights</h1><p className="r2-muted">How often your page and jobs were opened, and where requests came from.</p></div></header>
      <p className="r2-notice">Counted in this browser tab only, from the moment you set up the business. Nothing is measured across visitors in this preview, and a reload starts the count again.</p>
      <dl className="r2-stats">
        <div><dt>Page views</dt><dd>{formatNumber(data.profileViews)}</dd><p>Your company page</p></div>
        <div><dt>Job views</dt><dd>{formatNumber(views)}</dd><p>All jobs on your page</p></div>
        <div><dt>Requests</dt><dd>{data.totalRequests}</dd><p>From every source</p></div>
        <div><dt>Requests per 100 views</dt><dd>{views + data.profileViews > 0 ? Math.round((data.totalRequests / (views + data.profileViews)) * 1000) / 10 : "No views yet"}</dd></div>
      </dl>
      <div className="r2-two">
        <section className="r2-block" aria-labelledby="r2-by-source">
          <h2 className="r2-h3" id="r2-by-source">Requests by source</h2>
          {data.totalRequests === 0 ? <EmptyState as="h3" title="No requests yet">When a homeowner asks for a quote, the source shows here.</EmptyState> : (
            <ul className="r2-bars">
              {sources.map((s) => (
                <li key={s}><span>{SOURCE_LABEL[s]}</span><span className="r2-bar" aria-hidden="true"><span style={{ width: `${(data.requestsBySource[s] / top) * 100}%` }} /></span><strong>{data.requestsBySource[s]}</strong></li>
              ))}
            </ul>
          )}
        </section>
        <section className="r2-block" aria-labelledby="r2-by-job">
          <h2 className="r2-h3" id="r2-by-job">Views by job</h2>
          {data.projectViews.length === 0 ? <EmptyState as="h3" title="No jobs on your page">Put a job on your page to see how often it is opened.</EmptyState> : (
            <ul className="r2-rowlist">{data.projectViews.map((p) => <li key={p.projectId}><div className="r2-row-plain"><span>{p.title}</span><strong>{plural(p.views, "view")}</strong></div></li>)}</ul>
          )}
        </section>
      </div>
    </div>
  );
}

export function Website() {
  usePageTitle("Website and domain");
  const repo = useRepo();
  const { data: account } = useAccount();
  const [domain, setDomain] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (account) setDomain(account.customDomain); }, [account?.customDomain]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useMutation({
    mutationFn: () => repo.setCustomDomain(domain),
    onSuccess: () => setSaved(true),
    onError: (e) => setError(e instanceof FormError ? String((e.errors as { domain?: string }).domain ?? "") : "That could not be saved."),
  });
  if (!account) return <Loading />;
  const src = new URL(paths.embed(account.contractor.slug), window.location.origin).href;
  const snippet = `<iframe src="${src}" title="Finished jobs by ${account.contractor.name.replace(/"/g, "")}" loading="lazy" style="width:100%;height:760px;border:0"></iframe>`;
  const submit = (event: FormEvent) => { event.preventDefault(); setSaved(false); setError(""); if (!save.isPending) save.mutate(); };
  const copy = async () => { try { await navigator.clipboard.writeText(snippet); setCopied(true); } catch { setCopied(false); } };

  return (
    <div className="r2-pro-page r2-pro-narrow">
      <Link className="r2-back" to={paths.proAccount()}>Account</Link>
      <header className="r2-pro-head"><div><h1 className="r2-h2">Website and domain</h1><p className="r2-muted">Two Pro tools. In this preview they are open on every plan and nothing is connected for real.</p></div></header>

      <section className="r2-panel" aria-labelledby="r2-embed">
        <h2 className="r2-h3" id="r2-embed">Show your projects on your own website</h2>
        <p className="r2-muted">Paste this where the projects should appear. New jobs show up there by themselves, and each one opens its REVVIN page with your request button.</p>
        <div className="r2-field" style={{ width: "100%" }}>
          <label className="r2-label" htmlFor="r2-snippet">Embed code</label>
          <textarea id="r2-snippet" className="r2-control r2-code" readOnly rows={4} value={snippet} onFocus={(e) => e.currentTarget.select()} />
        </div>
        <div className="r2-inline-actions">
          <Button variant="secondary" onClick={() => void copy()}>Copy the code</Button>
          <Link className="r2-link" to={paths.embed(account.contractor.slug)}>See what it shows</Link>
          {copied && <p className="r2-small r2-muted" role="status">Copied.</p>}
        </div>
        <p className="r2-small r2-muted">The address in the code is this preview's address. It will not work on a live website until REVVIN 2.0 launches.</p>
      </section>

      <section className="r2-panel" aria-labelledby="r2-domain">
        <h2 className="r2-h3" id="r2-domain">Use your own domain</h2>
        <p className="r2-muted">Send visitors of a domain you own to your REVVIN page.</p>
        <form className="r2-form" onSubmit={submit} noValidate>
          <TextField label="Domain" name="domain" value={domain} onChange={(v) => { setSaved(false); setError(""); setDomain(v); }} error={error} placeholder="www.yourcompany.com" autoCapitalize="none" spellCheck={false} hint="Without the www part is fine too. Leave empty to remove it." />
          <div className="r2-inline-actions"><Button type="submit" variant="secondary" disabled={save.isPending}>Save domain</Button>{saved && <p className="r2-small r2-muted" role="status">Saved.</p>}</div>
        </form>
        {account.customDomain && (
          <div style={{ display: "grid", gap: 8, width: "100%" }}>
            <div className="r2-tags"><Tag tone="featured">Not connected</Tag><span className="r2-small r2-muted">Saved as a request only. Nothing is checked or pointed in this preview.</span></div>
            <h3 className="r2-kicker">What you would do at your domain provider</h3>
            <ol className="r2-numbered">
              <li>Open the DNS settings for {account.customDomain.replace(/^www\./, "")}.</li>
              <li>Add a CNAME record. Name: {account.customDomain.startsWith("www.") ? "www" : "@, or the root, if your provider allows it"}. Value: the address REVVIN gives you at launch.</li>
              <li>Come back here and choose Check. It can take up to a day for a new record to be seen.</li>
            </ol>
          </div>
        )}
      </section>
    </div>
  );
}

export function Growth() {
  usePageTitle("Growth plan");
  const repo = useRepo();
  const catalog = useCatalog();
  const { data: account } = useAccount();
  const { data: orders } = useOrders();
  const { data: projects } = useOwnProjects();
  const change = useMutation({ mutationFn: () => repo.setPlan("growth") });
  if (!account || !orders || !projects || !catalog) return <Loading />;
  const cur = account.currency, price = PLANS.growth.price[cur];
  const g = growthSummary(account.plan, orders, new Date(), price.totalCents);
  const title = (id: string) => projects.find((p) => p.id === id)?.title ?? "A job";
  const money = (c: number) => formatMoney(c, cur);

  return (
    <div className="r2-pro-page">
      <Link className="r2-back" to={paths.proAccount()}>Account</Link>
      <header className="r2-pro-head"><div><h1 className="r2-h2">Growth plan</h1><p className="r2-muted">Two Boosts every month, with Pro included. {money(price.totalCents)} a month: {money(price.adsCents)} ad money and {money(price.feeCents)} REVVIN fee.</p></div></header>

      {!g.onGrowth ? (
        <div className="r2-panel">
          <h2 className="r2-h3">You are on the {PLANS[account.plan].name} plan</h2>
          <p className="r2-muted">Growth gives you two Boost credits each calendar month. A credit covers one standard 7 day Boost, so nothing is due at checkout. Credits do not carry over.</p>
          <div className="r2-inline-actions"><Button disabled={change.isPending} onClick={() => change.mutate()}>Switch to Growth (simulated)</Button><span className="r2-small r2-muted">No card is charged in this preview.</span></div>
        </div>
      ) : (
        <>
          <dl className="r2-stats">
            <div><dt>Boost credits left</dt><dd>{g.creditsLeft} of {g.creditsTotal}</dd><p>For {formatMonth(g.month.key)}. They do not carry over.</p></div>
            <div><dt>Boosts this month</dt><dd>{g.month.boosts}</dd></div>
            <div><dt>Valid requests</dt><dd>{g.month.validRequests}</dd><p>of {plural(g.month.requests, "request")}</p></div>
            <div className="r2-stat-key"><dt>Cost per valid request</dt><dd>{g.month.costPerValidCents === null ? "No valid requests" : money(g.month.costPerValidCents)}</dd><p>{g.month.boosts ? `On ${money(g.month.paidCents)} this month: your plan, plus any Boost paid for separately.` : "No Boosts yet this month."}</p></div>
          </dl>
          {g.creditsLeft > 0 && <div className="r2-inline-actions"><Button asChild><Link to={paths.pro()}>Use a credit on a job</Link></Button></div>}
        </>
      )}

      <div className="r2-two">
        <section className="r2-block" aria-labelledby="r2-upcoming">
          <h2 className="r2-h3" id="r2-upcoming">Scheduled and running</h2>
          {g.upcoming.length === 0 ? <EmptyState as="h3" title="Nothing scheduled">A Boost you place shows here with its planned dates.</EmptyState> : (
            <ul className="r2-rowlist">
              {g.upcoming.map((o) => (
                <li key={o.id}><Link to={paths.proCampaign(o.id)}>
                  <span><strong>{title(o.projectId)}</strong><span className="r2-small r2-muted">{PRODUCTS[o.productId].name}{o.credit ? ", Growth credit" : ""}. {formatDate(o.startDate)} to {formatDate(o.endDate)}.</span></span>
                  <span className="r2-small">{STATUS_LABEL[o.status]}</span>
                </Link></li>
              ))}
            </ul>
          )}
        </section>
        <section className="r2-block" aria-labelledby="r2-month">
          <h2 className="r2-h3" id="r2-month">{formatMonth(g.month.key)} so far</h2>
          <dl className="r2-money">
            <div><dt>Ad money spent</dt><dd>{money(g.month.adSpentCents)}</dd></div>
            <div><dt>People reached</dt><dd>{formatNumber(g.month.reached)}</dd></div>
            <div><dt>Clicks</dt><dd>{formatNumber(g.month.clicks)}</dd></div>
            <div><dt>Requests, valid</dt><dd>{g.month.requests}, {g.month.validRequests}</dd></div>
          </dl>
          <p className="r2-small r2-muted">Only your own Boosts count here. Reach and clicks are simulated in this preview.</p>
        </section>
      </div>
    </div>
  );
}
