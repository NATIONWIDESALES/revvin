import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useCatalog, useOrder, useOwnProject, useRepo } from "../data/hooks";
import { nextStatuses, STATUS_LABEL, timeline } from "../data/orders";
import { formatMoney, PRODUCTS } from "../data/pricing";
import type { OrderStatus } from "../data/types";
import { formatDate } from "../lib/format";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button, Tag } from "../ui";
import NotFound, { Loading } from "../pages/NotFound";
import { MoneySplit } from "./Boost";

const CONTROL: Partial<Record<OrderStatus, string>> = { in_review: "Send to review", live: "Go live", paused: "Pause", completed: "End the run", refunded: "Refund in full, never ran" };
const WHAT: Record<OrderStatus, string> = {
  draft: "Checkout was started but not paid. Nothing runs until it is.",
  paid: "Paid. REVVIN checks the ad next.",
  in_review: "REVVIN is checking the photos and wording, then the ad platform reviews it.",
  live: "The ad is running. Requests arrive in your inbox.",
  paused: "The ad is paused. Ad money is not being spent.",
  completed: "The run is over. Your results are final apart from the estimates and wins you log.",
  refunded: "This Boost never ran and was refunded in full.",
};

export default function Campaign() {
  const { orderId } = useParams();
  const repo = useRepo();
  const catalog = useCatalog();
  const { data: order, isLoading } = useOrder(orderId);
  const { data: project } = useOwnProject(order?.projectId);
  const [problem, setProblem] = useState("");
  usePageTitle(order ? `Boost ${order.reference}` : "Boost");
  const advance = useMutation({
    mutationFn: (to: OrderStatus) => repo.advanceOrder(orderId ?? "", to),
    onMutate: () => setProblem(""),
    onError: (e) => setProblem(e instanceof Error ? e.message : "That change is not allowed."),
  });
  if (!catalog || isLoading) return <Loading />;
  if (!order || order.sample) return <NotFound title="Boost not found">That Boost is not in this tab. A reload clears Boosts placed in this preview.</NotFound>;
  const steps = timeline(order);
  const moves = nextStatuses(order.status).filter((s) => s !== "paid");

  return (
    <div className="r2-pro-page">
      <Link className="r2-back" to={paths.proBoosts()}><ArrowLeft size={16} aria-hidden="true" />Boosts</Link>
      <header className="r2-pro-head"><div style={{ display: "grid", gap: 8 }}>
        <div className="r2-tags"><Tag tone={order.status === "live" ? "verified" : "featured"}>{STATUS_LABEL[order.status]}</Tag><span className="r2-small r2-muted">Order {order.reference}</span></div>
        <h1 className="r2-h2">{project?.title ?? "Boost"}</h1>
        <p className="r2-muted" role="status">{WHAT[order.status]}</p>
      </div></header>

      {order.status === "draft" && <div className="r2-inline-actions"><Button asChild><Link to={paths.proBoost(order.projectId)}>Finish checkout</Link></Button></div>}

      <div className="r2-two">
        <section className="r2-block" aria-labelledby="r2-timeline">
          <h2 className="r2-h3" id="r2-timeline">Timeline</h2>
          <ol className="r2-timeline">
            {steps.map((s, i) => (
              <li key={i} data-state={s.state}>
                <p><strong>{s.label}</strong>{s.state === "current" && <span className="r2-sr"> (current)</span>}</p>
                <p className="r2-small r2-muted">{s.at ? formatDate(s.at) : "Not yet"}{s.note ? `. ${s.note}` : ""}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="r2-block" aria-labelledby="r2-order">
          <h2 className="r2-h3" id="r2-order">This order</h2>
          <dl className="r2-dl">
            <div><dt>Boost</dt><dd>{PRODUCTS[order.productId].name}, {order.days} days</dd></div>
            <div><dt>Area</dt><dd>{order.areaLabel}</dd></div>
            <div><dt>Planned dates</dt><dd>{formatDate(order.startDate)} to {formatDate(order.endDate)}</dd></div>
          </dl>
          <MoneySplit order={order} />
          {order.refundCents > 0 && <p className="r2-notice">Refunded: {formatMoney(order.refundCents, order.currency)}. {order.status === "refunded" ? "The Boost never ran." : "This is the ad money that was not spent."}</p>}
          <div className="r2-inline-actions">
            {["live", "paused", "completed"].includes(order.status) && <Button asChild><Link to={paths.proResults(order.id)}>See results</Link></Button>}
            {project?.visibility === "page" && <Link className="r2-link" to={`${paths.project(project.slug)}?sponsored=1`}>Open the page the ad links to</Link>}
          </div>
        </section>
      </div>

      {moves.length > 0 && (
        <section className="r2-panel r2-panel-dev" aria-labelledby="r2-controls">
          <p className="r2-kicker">Preview controls</p>
          <h2 className="r2-h3" id="r2-controls">Move this Boost along</h2>
          <p className="r2-muted">No ad exists, so nothing changes by itself. These buttons stand in for review, the run and its end. Ending a paused Boost counts as a partial run: 60% of the ad money is treated as spent and the rest is refunded.</p>
          {problem && <p className="r2-error" role="alert">{problem}</p>}
          <div className="r2-inline-actions">
            {moves.map((to) => <Button key={to} variant="secondary" size="sm" disabled={advance.isPending} onClick={() => advance.mutate(to)}>{order.status === "paused" && to === "live" ? "Resume" : CONTROL[to]}</Button>)}
          </div>
        </section>
      )}
    </div>
  );
}
