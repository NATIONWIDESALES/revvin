import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useCatalog, useOrder, useRepo } from "../data/hooks";
import { STATUS_LABEL } from "../data/orders";
import { formatMoney, PRODUCTS } from "../data/pricing";
import { FormError } from "../data/pro";
import { needsOutcomes, summarize, type OutcomeErrors } from "../data/results";
import { formatDate, formatNumber } from "../lib/format";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button, SampleBadge, Tag, TextField } from "../ui";
import NotFound, { Loading } from "../pages/NotFound";

export default function Results() {
  const { orderId } = useParams();
  const repo = useRepo();
  const catalog = useCatalog();
  const { data: order, isLoading } = useOrder(orderId);
  const [values, setValues] = useState({ estimates: "", won: "" });
  const [errors, setErrors] = useState<OutcomeErrors>({});
  const [saved, setSaved] = useState(false);
  usePageTitle(order ? `Results ${order.reference}` : "Results");
  useEffect(() => {
    if (order) setValues({ estimates: order.outcomes.estimates?.toString() ?? "", won: order.outcomes.won?.toString() ?? "" });
  }, [order?.id, order?.outcomes.estimates, order?.outcomes.won]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useMutation({
    mutationFn: () => repo.saveOutcomes(orderId ?? "", values),
    onSuccess: () => setSaved(true),
    onError: (e) => { if (e instanceof FormError) setErrors(e.errors as OutcomeErrors); },
  });

  if (!catalog || isLoading) return <Loading />;
  if (!order) return <NotFound title="Results not found">That Boost is not in this tab.</NotFound>;
  const ran = ["live", "paused", "completed"].includes(order.status);
  const r = summarize(order);
  const company = catalog.contractor(order.contractorId);
  const money = (cents: number) => formatMoney(cents, order.currency);
  const submit = (event: FormEvent) => { event.preventDefault(); setSaved(false); setErrors({}); if (!save.isPending) save.mutate(); };

  return (
    <div className="r2-pro-page">
      <Link className="r2-back" to={paths.proBoosts()}><ArrowLeft size={16} aria-hidden="true" />Boosts</Link>
      <header className="r2-pro-head"><div style={{ display: "grid", gap: 8 }}>
        <div className="r2-tags">
          <Tag>{STATUS_LABEL[order.status]}</Tag>
          {order.sample && <SampleBadge>Sample result</SampleBadge>}
          {order.simulated && <SampleBadge>Simulated reach and clicks</SampleBadge>}
        </div>
        <h1 className="r2-h2">What this Boost produced</h1>
        <p className="r2-muted">{PRODUCTS[order.productId].name} for {company?.name}. {formatDate(order.startDate)} to {formatDate(order.endDate)}. Order {order.reference}.</p>
        {order.sample && <p className="r2-notice">An invented result from a sample company. None of these numbers come from a real ad.</p>}
      </div></header>

      {!ran ? <p className="r2-notice">This Boost has not run yet, so there is nothing to report. <Link className="r2-inline" to={paths.proCampaign(order.id)}>See its status.</Link></p> : (
        <>
          {needsOutcomes(order, new Date()) && <p className="r2-notice" role="status">It has been a week. Log the estimates you gave and the jobs you won below, so this page shows what the Boost was worth.</p>}
          <dl className="r2-stats">
            <div><dt>Ad money spent</dt><dd>{money(r.adSpentCents)}</dd><p>of {money(order.adsCents)} ad money</p></div>
            <div><dt>People reached</dt><dd>{formatNumber(r.reached)}</dd></div>
            <div><dt>Clicks</dt><dd>{formatNumber(r.clicks)}</dd></div>
            <div><dt>Requests</dt><dd>{r.requests}</dd></div>
            <div><dt>Valid requests</dt><dd>{r.validRequests}</dd><p>Real people asking about real work</p></div>
            <div><dt>Estimates given</dt><dd>{r.estimates ?? "Not logged"}</dd><p>Entered by you</p></div>
            <div><dt>Jobs won</dt><dd>{r.won ?? "Not logged"}</dd><p>Entered by you</p></div>
            <div className="r2-stat-key"><dt>Cost per valid request</dt><dd>{r.validRequests === 0 ? "No valid requests" : r.credit ? "Covered by Growth" : money(r.costPerValidCents ?? 0)}</dd><p>{r.validRequests === 0 ? "There is no cost per request to show." : r.credit ? "Paid with a Growth credit. See the Growth page for the month's cost per valid request." : `On the full ${money(r.paidCents)} you paid, REVVIN's fee included.`}</p></div>
          </dl>

          <div className="r2-two">
            <section className="r2-block" aria-labelledby="r2-paid">
              <h2 className="r2-h3" id="r2-paid">What you paid</h2>
              <dl className="r2-money">
                <div><dt>{order.credit ? "Value, covered by a Growth credit" : "Price, ad money and fee"}</dt><dd>{money(r.totalCents)}</dd></div>
                <div><dt>Refunded{order.refundCents ? ", unspent ad money" : ""}</dt><dd>{order.refundCents ? `-${money(r.refundCents)}` : money(0)}</dd></div>
                <div className="r2-money-total"><dt>You paid</dt><dd>{money(r.paidCents)}</dd></div>
              </dl>
            </section>

            {!order.sample && (
              <section className="r2-block" aria-labelledby="r2-outcomes">
                <h2 className="r2-h3" id="r2-outcomes">Log what happened next</h2>
                <form className="r2-form" onSubmit={submit} noValidate>
                  <div className="r2-form-row">
                    <TextField label="Estimates given" name="estimates" inputMode="numeric" value={values.estimates} onChange={(v) => { setSaved(false); setValues((s) => ({ ...s, estimates: v })); }} error={errors.estimates} maxLength={4} />
                    <TextField label="Jobs won" name="won" inputMode="numeric" value={values.won} onChange={(v) => { setSaved(false); setValues((s) => ({ ...s, won: v })); }} error={errors.won} maxLength={4} />
                  </div>
                  <div className="r2-inline-actions">
                    <Button type="submit" variant="secondary" disabled={save.isPending}>Save</Button>
                    {saved && <p className="r2-small r2-muted" role="status">Saved.</p>}
                  </div>
                </form>
              </section>
            )}
          </div>
        </>
      )}

      <div className="r2-inline-actions" style={{ marginTop: 8 }}>
        <Button asChild><Link to={paths.pro()}>Boost another job</Link></Button>
        {!order.sample && <Link className="r2-link" to={paths.proRequests()}>Open the requests inbox</Link>}
      </div>
    </div>
  );
}
