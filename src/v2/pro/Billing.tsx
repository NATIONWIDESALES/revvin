import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { useAccount, useOrders, useOwnProjects, useRepo } from "../data/hooks";
import { STATUS_LABEL } from "../data/orders";
import { formatMoney, PLANS, PLAN_IDS, PRODUCTS, splitLine } from "../data/pricing";
import { formatDate } from "../lib/format";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button, EmptyState, Tag } from "../ui";
import { Loading } from "../pages/NotFound";

export default function Billing() {
  usePageTitle("Billing");
  const repo = useRepo();
  const { data: account } = useAccount();
  const { data: orders } = useOrders();
  const { data: projects } = useOwnProjects();
  const change = useMutation({ mutationFn: (plan: string) => repo.setPlan(plan) });
  if (!account || !orders || !projects) return <Loading />;
  const paid = orders.filter((o) => !o.sample && o.status !== "draft");
  const cur = account.currency;

  return (
    <div className="r2-pro-page">
      <header className="r2-pro-head"><div>
        <h1 className="r2-h2">Billing</h1>
        <p className="r2-muted">A simulated plan. Switching changes what this screen shows and charges nothing.{cur === "CAD" ? " Prices are in Canadian dollars because your business is in BC." : ""}</p>
      </div></header>

      <ul className="r2-prices" aria-label="Plans">
        {PLAN_IDS.map((id) => {
          const plan = PLANS[id], split = plan.price[cur], current = account.plan === id;
          return (
            <li key={id}>
              <div>
                <div className="r2-tags"><h2 className="r2-h3">{plan.name}</h2>{current && <Tag tone="verified">Current plan</Tag>}</div>
                <p className="r2-muted">{plan.summary}</p>
                <p className="r2-price-split" style={{ marginTop: 6 }}>{splitLine(split, cur)}</p>
              </div>
              <p className="r2-price">{split.totalCents ? formatMoney(split.totalCents, cur) : "Free"}{split.totalCents > 0 && <span>a month</span>}</p>
              <div>{!current && <Button variant="secondary" size="sm" disabled={change.isPending} onClick={() => change.mutate(id)}>Switch to {plan.name}</Button>}</div>
            </li>
          );
        })}
      </ul>
      <p className="r2-small r2-muted">No contract. A monthly plan can be stopped at any time. <Link className="r2-inline" to={paths.pricing()}>See all prices.</Link></p>

      <section className="r2-block" aria-labelledby="r2-receipts">
        <h2 className="r2-h3" id="r2-receipts">Boost payments</h2>
        {paid.length === 0 ? <EmptyState as="h3" title="No payments yet">A Boost you pay for in the test checkout is listed here with its split.</EmptyState> : (
          <ul className="r2-rowlist">
            {paid.map((o) => (
              <li key={o.id}>
                <Link to={paths.proCampaign(o.id)}>
                  <span><strong>{PRODUCTS[o.productId].name}: {projects.find((p) => p.id === o.projectId)?.title ?? "A job"}</strong>
                    <span className="r2-small r2-muted">{o.reference}, {formatDate(o.createdAt)}. {formatMoney(o.adsCents, o.currency)} ads, {formatMoney(o.feeCents, o.currency)} REVVIN fee.{o.refundCents ? ` ${formatMoney(o.refundCents, o.currency)} refunded.` : ""} {STATUS_LABEL[o.status]}. Test payment.</span></span>
                  <span>{formatMoney(o.totalCents, o.currency)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
