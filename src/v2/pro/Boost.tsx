import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAccount, useCatalog, useOrders, useOwnProject, useRepo } from "../data/hooks";
import { addDays, isActive } from "../data/orders";
import { growthSummary } from "../data/growth";
import { BOOST_TERMS, formatMoney, PRODUCTS, PRODUCT_IDS, quoteFor } from "../data/pricing";
import { FormError, jobFromProject, type CheckoutErrors } from "../data/pro";
import { randomCode } from "../data/repository";
import type { Order, ProductId } from "../data/types";
import { validateJob } from "../data/validation";
import { AdPreviews } from "../features/adpreview";
import { adModel } from "../features/job";
import { formatDate } from "../lib/format";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button, CheckField } from "../ui";
import NotFound, { Loading } from "../pages/NotFound";

export function MoneySplit({ order }: { order: Pick<Order, "adsCents" | "feeCents" | "totalCents" | "currency"> }) {
  return (
    <dl className="r2-money">
      <div><dt>Ad money, spent on the ad</dt><dd>{formatMoney(order.adsCents, order.currency)}</dd></div>
      <div><dt>REVVIN fee</dt><dd>{formatMoney(order.feeCents, order.currency)}</dd></div>
      <div className="r2-money-total"><dt>Total, paid once</dt><dd>{formatMoney(order.totalCents, order.currency)}</dd></div>
    </dl>
  );
}

export default function Boost() {
  const { projectId } = useParams();
  const repo = useRepo();
  const navigate = useNavigate();
  const catalog = useCatalog();
  const { data: account } = useAccount();
  const { data: project, isLoading } = useOwnProject(projectId);
  const { data: orders } = useOrders();
  const [productId, setProductId] = useState<ProductId>("boost");
  const [ownsPhotos, setOwnsPhotos] = useState(false);
  const [homeownerAgreed, setHomeownerAgreed] = useState(false);
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [order, setOrder] = useState<Order | null>(null);
  const [payFailure, setPayFailure] = useState("");
  // One confirmation per visit to this page. The data layer refuses to make a second order for it.
  const confirmationId = useRef(randomCode(12));
  usePageTitle("Boost this job");

  const start = useMutation({
    mutationFn: () => repo.startCheckout({ projectId: projectId ?? "", productId, confirmationId: confirmationId.current, ownsPhotos, homeownerAgreed }),
    onSuccess: (o) => setOrder(o),
    onError: (e) => setErrors(e instanceof FormError ? (e.errors as CheckoutErrors) : { form: e instanceof Error ? e.message : "Checkout could not start." }),
  });
  const pay = useMutation({
    mutationFn: (o: Order) => repo.payOrder(o.id, confirmationId.current),
    // Success comes from the saved order, never from an address: the status page reads it back from the data layer.
    onSuccess: (paid) => navigate(paths.proCampaign(paid.id), { replace: true }),
    onError: (e) => setPayFailure(e instanceof Error ? e.message : "The test payment did not go through."),
  });

  if (!catalog || !account || isLoading || !orders) return <Loading />;
  if (!project) return <NotFound title="Job not found">That job is not in this tab. A reload clears jobs added in this preview.</NotFound>;

  const job = jobFromProject(project);
  const complete = Object.keys(validateJob(job, { services: catalog.services.map((s) => s.slug), cities: catalog.cities.map((c) => c.slug) })).length === 0;
  const running = orders.find((o) => !o.sample && o.projectId === project.id && isActive(o.status));
  const quote = quoteFor(productId, account.currency);
  const market = catalog.market(catalog.city(project.citySlug)?.marketSlug ?? "");
  const today = new Date().toISOString().slice(0, 10);
  const startDate = addDays(today, 2);
  const model = adModel(job, account.contractor, catalog, project.completed);
  const growth = growthSummary(account.plan, orders, new Date());
  const credit = growth.creditsLeft > 0 && productId === "boost";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (start.isPending || pay.isPending) return;
    const found: CheckoutErrors = {};
    if (!ownsPhotos) found.ownsPhotos = "Confirm you may use these photos.";
    if (!homeownerAgreed) found.homeownerAgreed = "Confirm the homeowner agreed.";
    setErrors(found);
    if (Object.keys(found).length === 0) start.mutate();
  };

  const back = <Link className="r2-back" to={paths.pro()}><ArrowLeft size={16} aria-hidden="true" />Projects</Link>;
  if (running) {
    return (
      <div className="r2-pro-page">{back}
        <h1 className="r2-h2">This job already has a Boost.</h1>
        <p className="r2-lede">"{project.title}" has a Boost that is paid for or running. A job runs one Boost at a time.</p>
        <div className="r2-inline-actions"><Button asChild><Link to={paths.proCampaign(running.id)}>See the Boost</Link></Button></div>
      </div>
    );
  }
  if (!complete) {
    return (
      <div className="r2-pro-page">{back}
        <h1 className="r2-h2">Finish the job details first.</h1>
        <p className="r2-lede">This job is missing something the ad needs, such as a photo or the days on site.</p>
        <div className="r2-inline-actions"><Button asChild><Link to={paths.proJob(project.id)}>Finish the details</Link></Button></div>
      </div>
    );
  }

  return (
    <div className="r2-pro-page">{back}
      <header className="r2-pro-head"><div>
        <h1 className="r2-h2">Boost this job</h1>
        <p className="r2-muted">{project.title}, {catalog.cityLabel(project.citySlug)}</p>
      </div></header>

      <div className="r2-checkout">
        <form className="r2-form" onSubmit={submit} noValidate>
          {errors.form && <p className="r2-notice r2-notice-error" role="alert">{errors.form}</p>}
          <fieldset className="r2-fieldset">
            <legend>Choose a Boost</legend>
            <div className="r2-choices">
              {PRODUCT_IDS.map((id) => {
                const p = PRODUCTS[id], q = quoteFor(id, account.currency);
                return (
                  <label key={id} className="r2-choice" data-checked={productId === id}>
                    <input type="radio" name="product" value={id} checked={productId === id} onChange={() => { setProductId(id); setOrder(null); }} />
                    <span className="r2-choice-body">
                      <span className="r2-choice-top"><strong>{p.name}</strong><span>{formatMoney(q.totalCents, q.currency)} once</span></span>
                      <span className="r2-small r2-muted">{p.days} days. {formatMoney(q.adsCents, q.currency)} ads, {formatMoney(q.feeCents, q.currency)} REVVIN fee.{p.extras.length ? ` Adds a ${p.extras.join(" and a ").toLowerCase()}.` : ""}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <section className="r2-block" aria-labelledby="r2-where">
            <h2 className="r2-h3" id="r2-where">Where and when</h2>
            <dl className="r2-dl">
              <div><dt>Area</dt><dd>{catalog.cityLabel(project.citySlug)} and about {market?.country === "CA" ? "25 km" : "15 miles"} around it. This is where the ad is aimed, not a promise of who sees it.</dd></div>
              <div><dt>Planned dates</dt><dd>{formatDate(startDate)} to {formatDate(addDays(startDate, quote.days - 1))}, {quote.days} days. The ad starts after review, so the dates can move by a day or two.</dd></div>
            </dl>
          </section>

          <section className="r2-block" aria-labelledby="r2-money">
            <h2 className="r2-h3" id="r2-money">Where the money goes</h2>
            <MoneySplit order={{ ...quote }} />
            {account.currency === "CAD" && <p className="r2-small r2-muted">Shown in Canadian dollars because your business is in BC.</p>}
            {growth.onGrowth && <p className="r2-notice">{credit ? `Covered by your Growth plan: this uses 1 of your ${growth.creditsLeft} remaining Boost credits, so nothing is due at checkout.` : growth.creditsLeft > 0 ? "Growth credits cover a standard Boost. Boost Plus is paid for separately." : "Both Growth credits are used this month, so this Boost is paid for separately."}</p>}
            <p className="r2-terms">{BOOST_TERMS.join(" ")}</p>
          </section>

          <fieldset className="r2-fieldset">
            <legend>Two things to confirm</legend>
            <CheckField label="I own these photos or have permission to use them" checked={ownsPhotos} onChange={(v) => { setOwnsPhotos(v); setOrder(null); setErrors((e) => ({ ...e, ownsPhotos: undefined })); }} error={errors.ownsPhotos} />
            <CheckField label="The homeowner agreed to this job being shown" checked={homeownerAgreed} onChange={(v) => { setHomeownerAgreed(v); setOrder(null); setErrors((e) => ({ ...e, homeownerAgreed: undefined })); }} error={errors.homeownerAgreed} />
          </fieldset>

          <Button type="submit" block disabled={start.isPending || pay.isPending}>Continue to test checkout</Button>
          <p className="r2-hint">A test checkout. No card is asked for and no money moves.</p>
        </form>

        <section className="r2-checkout-preview" aria-labelledby="r2-what">
          <h2 className="r2-h3" id="r2-what">What homeowners will see</h2>
          <AdPreviews model={model} story={productId === "boost-plus"} />
        </section>
      </div>

      <Dialog open={order !== null} onOpenChange={(o) => { if (!o && !pay.isPending) { setOrder(null); setPayFailure(""); } }}>
        <DialogContent className="r2-dialog block w-full max-w-[520px] gap-0 rounded-none border-[hsl(var(--r2-line))] bg-white p-5 pt-12 sm:rounded-[6px] sm:p-8 sm:pt-10" onInteractOutside={(e) => e.preventDefault()}>
          {order && (
            <div className="grid gap-4">
              <DialogTitle>Test checkout</DialogTitle>
              <DialogDescription className="text-base text-[hsl(var(--r2-muted))]">This stands in for the real payment page. No card is asked for and nothing is charged.</DialogDescription>
              <p className="r2-small"><strong>{PRODUCTS[order.productId].name}</strong> for "{project.title}". Order {order.reference}.</p>
              <MoneySplit order={order} />
              {order.credit && <p className="r2-notice">Covered by a Growth credit. Due now: {formatMoney(0, order.currency)}.</p>}
              {payFailure && <p className="r2-notice r2-notice-error" role="alert">{payFailure}</p>}
              <div className="r2-inline-actions">
                <Button disabled={pay.isPending} onClick={() => !pay.isPending && pay.mutate(order)}>{pay.isPending ? "Recording" : order.credit ? "Use 1 Growth credit (test)" : `Pay ${formatMoney(order.totalCents, order.currency)} (test)`}</Button>
                <Button variant="secondary" disabled={pay.isPending} onClick={() => setOrder(null)}>Cancel</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
