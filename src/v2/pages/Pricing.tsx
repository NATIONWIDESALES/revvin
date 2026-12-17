import { Link, useSearchParams } from "react-router-dom";
import { BOOST_TERMS, formatMoney, PLANS, PRODUCTS, splitLine, type Split } from "../data/pricing";
import { useAccount } from "../data/hooks";
import type { Currency } from "../data/types";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button } from "../ui";

interface Line { name: string; summary: string; includes: string[]; split: Split; per: "once" | "a month" | "" }

export default function Pricing() {
  usePageTitle("Pricing", "REVVIN prices for contractors: a free page, Boost and Boost Plus per job, and monthly plans. Every paid line shows the ad money and REVVIN's fee.");
  const [params, setParams] = useSearchParams();
  const { data: account } = useAccount();
  const asked = params.get("currency");
  const currency: Currency = asked === "cad" ? "CAD" : asked === "usd" ? "USD" : account?.currency ?? "USD";
  const choose = (next: Currency) => setParams((prev) => { const p = new URLSearchParams(prev); p.set("currency", next.toLowerCase()); return p; }, { replace: true });

  const boost = PRODUCTS.boost, plus = PRODUCTS["boost-plus"];
  const lines: Line[] = [
    { name: PLANS.free.name, summary: PLANS.free.summary, includes: PLANS.free.includes, split: PLANS.free.price[currency], per: "" },
    { name: PLANS.pro.name, summary: PLANS.pro.summary, includes: PLANS.pro.includes, split: PLANS.pro.price[currency], per: "a month" },
    { name: boost.name, summary: boost.summary, includes: [`${boost.days} days`, "The ad, the story frame and the project page"], split: boost.price[currency], per: "once" },
    { name: plus.name, summary: plus.summary, includes: [`${plus.days} days`, ...plus.extras], split: plus.price[currency], per: "once" },
    { name: PLANS.growth.name, summary: PLANS.growth.summary, includes: PLANS.growth.includes, split: PLANS.growth.price[currency], per: "a month" },
  ];

  return (
    <div className="r2-wrap">
      <header className="r2-page-head" style={{ display: "grid", gap: 14 }}>
        <p className="r2-kicker r2-kicker-clay">Pricing</p>
        <h1 className="r2-h1">One price per job. You see where it goes.</h1>
        <p className="r2-lede">Every paid line shows how much is ad money and how much is REVVIN's fee.</p>
        <div className="r2-toolbar" style={{ margin: 0 }}>
          <div className="r2-seg" role="group" aria-label="Currency">
            <button type="button" aria-pressed={currency === "USD"} onClick={() => choose("USD")}>US dollars</button>
            <button type="button" aria-pressed={currency === "CAD"} onClick={() => choose("CAD")}>Canadian dollars</button>
          </div>
          <p className="r2-small r2-muted">Businesses in BC pay in Canadian dollars. Everyone else pays in US dollars.</p>
        </div>
      </header>

      <ul className="r2-prices" aria-label={`Prices in ${currency === "CAD" ? "Canadian" : "US"} dollars`}>
        {lines.map((l) => (
          <li key={l.name}>
            <div>
              <h2 className="r2-h3">{l.name}</h2>
              <p className="r2-muted">{l.summary}</p>
              <ul className="r2-includes">{l.includes.map((i) => <li key={i}>{i}</li>)}</ul>
            </div>
            <p className="r2-price-split">{splitLine(l.split, currency)}</p>
            <p className="r2-price">{l.split.totalCents ? formatMoney(l.split.totalCents, currency) : "Free"}{l.per && <span>{l.per}</span>}</p>
          </li>
        ))}
      </ul>

      <section className="r2-section" aria-labelledby="r2-terms" style={{ borderTop: 0, paddingTop: 32 }}>
        <h2 className="r2-h3" id="r2-terms">The terms, in full</h2>
        <ul className="r2-termlist">{BOOST_TERMS.map((t) => <li key={t}>{t}</li>)}</ul>
        <p className="r2-small r2-muted" style={{ maxWidth: "70ch", marginTop: 12 }}>Pro and Growth are billed monthly and can be stopped at any time. Growth's ad money is two Boosts' worth each month. This is a preview: nothing here can be bought and no card is charged.</p>
        <div className="r2-inline-actions" style={{ marginTop: 24 }}>
          <Button asChild><Link to={paths.prosTry()}>See your job as an ad, free</Link></Button>
        </div>
      </section>
    </div>
  );
}
