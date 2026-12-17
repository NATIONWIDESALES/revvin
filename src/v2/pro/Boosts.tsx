import { Link } from "react-router-dom";
import { useCatalog, useOrders, useOwnProjects } from "../data/hooks";
import { STATUS_LABEL } from "../data/orders";
import { formatMoney, PRODUCTS } from "../data/pricing";
import { summarize } from "../data/results";
import type { Order } from "../data/types";
import { formatDate, plural } from "../lib/format";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button, EmptyState, SampleBadge, Tag } from "../ui";
import { Loading } from "../pages/NotFound";

export default function Boosts() {
  usePageTitle("Boosts");
  const catalog = useCatalog();
  const { data: orders } = useOrders();
  const { data: projects } = useOwnProjects();
  if (!catalog || !orders || !projects) return <Loading />;
  const mine = orders.filter((o) => !o.sample);
  const samples = orders.filter((o) => o.sample);
  const title = (o: Order) => projects.find((p) => p.id === o.projectId)?.title ?? "A job";

  return (
    <div className="r2-pro-page">
      <header className="r2-pro-head">
        <div><h1 className="r2-h2">Boosts</h1><p className="r2-muted">Each Boost, where it stands, and what it produced.</p></div>
        <Button asChild><Link to={paths.pro()}>Boost a job</Link></Button>
      </header>
      {mine.length === 0
        ? <EmptyState title="No Boosts yet">Pick a finished job under Projects and boost it. You see the ad and the price before paying.</EmptyState>
        : (
          <ul className="r2-list">
            {mine.map((o) => (
              <li key={o.id} className="r2-item r2-item-plain">
                <div className="r2-item-body">
                  <div className="r2-tags"><Tag tone={o.status === "live" ? "verified" : o.status === "draft" ? undefined : "featured"}>{STATUS_LABEL[o.status]}</Tag><span className="r2-small r2-muted">{o.reference}</span></div>
                  <h2 className="r2-item-title">{title(o)}</h2>
                  <p className="r2-small r2-muted">{PRODUCTS[o.productId].name}, {formatMoney(o.totalCents, o.currency)}. Planned {formatDate(o.startDate)} to {formatDate(o.endDate)}.</p>
                  <div className="r2-item-actions">
                    {o.status === "draft"
                      ? <Button asChild size="sm"><Link to={paths.proBoost(o.projectId)}>Finish checkout</Link></Button>
                      : <Button asChild size="sm"><Link to={paths.proCampaign(o.id)}>Status</Link></Button>}
                    {["live", "paused", "completed"].includes(o.status) && <Link className="r2-link" to={paths.proResults(o.id)}>Results</Link>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

      <section className="r2-panel" aria-labelledby="r2-samples">
        <div className="r2-tags"><h2 className="r2-h3" id="r2-samples">Sample results</h2><SampleBadge>Samples</SampleBadge></div>
        <p className="r2-muted">Four invented Boosts by sample companies, to show what a results page looks like when it goes well, when it is average, and when it does not work.</p>
        <ul className="r2-rowlist">
          {samples.map((o) => {
            const r = summarize(o);
            const company = catalog.contractor(o.contractorId);
            return (
              <li key={o.id}>
                <Link to={paths.proResults(o.id)}>
                  <span><strong>{company?.name}</strong><span className="r2-small r2-muted">{PRODUCTS[o.productId].name}, {formatMoney(o.totalCents, o.currency)}{o.refundCents ? `, ${formatMoney(o.refundCents, o.currency)} refunded` : ""}</span></span>
                  <span className="r2-small">{r.validRequests ? plural(r.validRequests, "valid request") : "No valid requests"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
