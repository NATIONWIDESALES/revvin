import { useEffect, useId, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { paths } from "../config";
import HeroJob from "../desk/HeroJob";
import { formatMoney, type Site } from "../desk/logic";
import { SampleTag, SiteView } from "../desk/parts";
import { useDesk } from "../desk/store";
import { KITS, kitOf, placeName, type Kit } from "../desk/trades";
import { Photo, usePageTitle } from "../ui";
import { PlanTable } from "./Pricing";
import { JobPriceCalc } from "./Tools";

export const sampleSite = (kit: Kit): Site => ({ name: kit.sample.name, trade: kit.key, city: kit.sample.city, services: kit.services, theme: kit.key === "hvac" ? "slate" : kit.key === "plumbing" ? "charcoal" : "pine", photo: kit.photos[0].key, about: kit.sample.about, sample: true });

const FLOW = [
  { title: "A request comes in", text: "A homeowner picks a service on your website, answers one question and adds a photo. It lands in Today.", proof: "Interior painting · 3 rooms" },
  { title: "You price it your way", text: "Tap lines from your own price list, set quantities and tax. The total is worked out to the cent.", proof: "Quote · $2,236.50" },
  { title: "The visit goes on the calendar", text: "Once the customer approves, book the day. A time that overlaps another job is refused.", proof: "Tue 8:30 am · 6 hours" },
  { title: "The invoice writes itself", text: "Finish the job and the approved lines become the invoice. Record the payment and the receipt is ready.", proof: "INV-1043 · Paid" },
];

function Trades() {
  const id = useId();
  const [key, setKey] = useState("plumbing");
  const kit = kitOf(key);
  return (
    <div className="pl-trades">
      <div className="pl-trade-tabs" role="tablist" aria-label="Trade">
        {KITS.map((k) => <button key={k.key} type="button" role="tab" id={`${id}-${k.key}`} aria-selected={k.key === key} aria-controls={`${id}-panel`} className="pl-trade-tab" onClick={() => setKey(k.key)}>{k.name}</button>)}
      </div>
      <div className="pl-trade" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${key}`}>
        <div className="pl-trade-photo">
          <Photo src={kit.photos[0].src} alt={kit.photos[0].alt} ratio="4/3" badge="Sample photo" />
          <p className="pl-small pl-muted"><strong className="pl-ink">{kit.sample.name}</strong> <SampleTag /> {placeName(kit.sample.city)}</p>
        </div>
        <div className="pl-trade-cols">
          <div>
            <h3 className="pl-eyebrow">Services on the site</h3>
            <ul className="pl-plain">{kit.services.map((s) => <li key={s}>{s}</li>)}</ul>
            <h3 className="pl-eyebrow" style={{ marginTop: 20 }}>The request form asks</h3>
            <p>{kit.question.label}</p>
            <p className="pl-small pl-muted">{kit.question.options.join(" · ")}</p>
          </div>
          <div>
            <h3 className="pl-eyebrow">Starting price list</h3>
            <ul className="pl-pricelist">{kit.prices.map((p) => <li key={p.label}><span>{p.label}</span><span>{formatMoney(p.unitCents)}</span></li>)}</ul>
            <p className="pl-small pl-muted">Sample figures. Every line is yours to change.</p>
          </div>
        </div>
        <p className="pl-actions"><Link to={paths.start(kit.key)} className="pl-btn pl-btn-quiet">Start with the {kit.name.toLowerCase()} setup</Link></p>
      </div>
    </div>
  );
}

export default function Home() {
  usePageTitle("Run your contracting business in one place");
  const { hash } = useLocation();
  const { state } = useDesk();
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: "start" }); }, [hash]);
  const start = state.site ? { to: paths.desk("mine"), label: "Open my workspace" } : { to: paths.start(), label: "Build my free website" };
  return (
    <>
      <section className="pl-top">
        <div className="pl-wrap pl-top-in">
          <div className="pl-top-copy">
            <h1 className="pl-top-title">Run your contracting business in one place.</h1>
            <p className="pl-lede">A free website that brings in requests. Quotes with your prices. A job calendar. Invoices that get paid.</p>
            <p className="pl-actions">
              <Link to={start.to} className="pl-btn pl-btn-primary">{start.label}</Link>
              <Link to={paths.desk("demo")} className="pl-btn pl-btn-quiet">Try the demo</Link>
            </p>
            <p className="pl-small pl-muted">Free to start. No card. No sign-up for the demo.</p>
          </div>
          <HeroJob />
        </div>
      </section>

      <section className="pl-section" id="product">
        <div className="pl-wrap">
          <div className="pl-head"><h2 className="pl-h2">One job, from first call to paid</h2><Link to={paths.desk("demo")} className="pl-link">Run it in the demo</Link></div>
          <ol className="pl-flowlist">
            {FLOW.map((f) => <li key={f.title}><div><h3 className="pl-h3">{f.title}</h3><p className="pl-muted">{f.text}</p></div><p className="pl-flow-proof">{f.proof}</p></li>)}
          </ol>
        </div>
      </section>

      <section className="pl-section" id="website">
        <div className="pl-wrap pl-webrow">
          <div className="pl-stack">
            <h2 className="pl-h2">A website from five answers</h2>
            <p className="pl-lede">Your name, your trade, your area, your services and a photo. You see the site as you type, and its request form feeds your workspace.</p>
            <p className="pl-actions"><Link to={start.to} className="pl-btn pl-btn-primary">{start.label}</Link><Link to={paths.site("demo")} className="pl-link">Open an example site</Link></p>
          </div>
          <div className="pl-frame"><SiteView site={sampleSite(kitOf("hvac"))} heading="h3" compact /></div>
        </div>
      </section>

      <section className="pl-section" id="trades">
        <div className="pl-wrap">
          <div className="pl-head"><h2 className="pl-h2">Set up for your trade</h2><p className="pl-small pl-muted">Sample companies in the Vancouver, Phoenix and Dallas areas.</p></div>
          <Trades />
        </div>
      </section>

      <section className="pl-section" id="pricing">
        <div className="pl-wrap">
          <div className="pl-head"><h2 className="pl-h2">Free to run. Paid plans are proposed.</h2><Link to={paths.pricing()} className="pl-link">Compare plans</Link></div>
          <PlanTable />
        </div>
      </section>

      <section className="pl-section" id="tools">
        <div className="pl-wrap">
          <div className="pl-head"><h2 className="pl-h2">What should this job cost?</h2><Link to={paths.tools()} className="pl-link">All tools</Link></div>
          <JobPriceCalc />
        </div>
      </section>

      <section className="pl-section">
        <div className="pl-wrap pl-split pl-split-top">
          <div className="pl-stack">
            <h2 className="pl-h3">Looking for a contractor?</h2>
            <p className="pl-muted">Browse finished jobs, shown by the business that did them.</p>
            <p><Link to={paths.homeowners()} className="pl-link">Find a contractor</Link></p>
          </div>
          <div className="pl-stack">
            <h2 className="pl-h3">Local promotion, when you want it</h2>
            <p className="pl-muted">Turn one finished job into a local ad. It is optional, bought once and separate from the app.</p>
            <p><Link to={paths.pros()} className="pl-link">See local promotion</Link></p>
          </div>
        </div>
      </section>
    </>
  );
}
