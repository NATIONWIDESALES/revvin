import { useState } from "react";
import { Link } from "react-router-dom";
import { paths } from "../config";
import { formatMoney, hourlyRate, jobPrice, parseMoney } from "../desk/logic";
import { TextField, usePageTitle } from "../ui";

const num = (text: string, max: number) => { const t = text.trim(); if (!/^\d{1,6}(\.\d{1,2})?$/.test(t)) return null; const n = Number(t); return n <= max ? n : null; };

export function JobPriceCalc() {
  const [v, setV] = useState({ materials: "450", hours: "16", cost: "38", overhead: "12", margin: "30" });
  const set = (k: keyof typeof v) => (value: string) => setV((p) => ({ ...p, [k]: value }));
  const materials = parseMoney(v.materials), cost = parseMoney(v.cost), hours = num(v.hours, 2000), overhead = num(v.overhead, 200), margin = num(v.margin, 89);
  const out = materials !== null && cost !== null && hours !== null && overhead !== null && margin !== null ? jobPrice({ materialsCents: materials, hours, hourlyCostCents: cost, overheadPct: overhead, marginPct: margin }) : null;
  return (
    <div className="pl-calc">
      <div className="pl-calc-in">
        <TextField label="Materials ($)" inputMode="decimal" value={v.materials} onChange={set("materials")} error={materials === null ? "Enter a dollar amount." : undefined} />
        <TextField label="Labour hours" inputMode="decimal" value={v.hours} onChange={set("hours")} error={hours === null ? "Enter the hours." : undefined} />
        <TextField label="Labour cost per hour ($)" hint="What an hour costs you, wages and burden." inputMode="decimal" value={v.cost} onChange={set("cost")} error={cost === null ? "Enter a dollar amount." : undefined} />
        <TextField label="Overhead (%)" hint="Truck, insurance, office, as a share of job cost." inputMode="decimal" value={v.overhead} onChange={set("overhead")} error={overhead === null ? "Enter a percent." : undefined} />
        <TextField label="Profit margin you want (%)" hint="Share of the price you keep. Under 90." inputMode="decimal" value={v.margin} onChange={set("margin")} error={margin === null ? "Enter a percent under 90." : undefined} />
      </div>
      <dl className="pl-calc-out" aria-live="polite">
        <div className="pl-calc-big"><dt>Price to quote</dt><dd data-testid="calc-price">{out ? formatMoney(out.price) : "Check the numbers"}</dd></div>
        <div><dt>Your cost</dt><dd>{out ? formatMoney(out.cost) : "-"}</dd></div>
        <div><dt>Labour</dt><dd>{out ? formatMoney(out.labour) : "-"}</dd></div>
        <div><dt>Overhead</dt><dd>{out ? formatMoney(out.overhead) : "-"}</dd></div>
        <div><dt>Profit</dt><dd>{out ? formatMoney(out.profit) : "-"}</dd></div>
        <div><dt>Markup on cost</dt><dd>{out ? `${out.markupPct}%` : "-"}</dd></div>
      </dl>
    </div>
  );
}

export function HourlyRateCalc() {
  const [v, setV] = useState({ take: "70000", costs: "22000", hours: "28", weeks: "46" });
  const set = (k: keyof typeof v) => (value: string) => setV((p) => ({ ...p, [k]: value }));
  const take = parseMoney(v.take), costs = parseMoney(v.costs), hours = num(v.hours, 100), weeks = num(v.weeks, 52);
  const out = take !== null && costs !== null && hours !== null && weeks !== null ? hourlyRate({ takeHomeCents: take, costsCents: costs, hoursPerWeek: hours, weeks }) : null;
  return (
    <div className="pl-calc">
      <div className="pl-calc-in">
        <TextField label="Pay you want per year ($)" inputMode="decimal" value={v.take} onChange={set("take")} error={take === null ? "Enter a dollar amount." : undefined} />
        <TextField label="Business costs per year ($)" hint="Truck, tools, insurance, phone, software." inputMode="decimal" value={v.costs} onChange={set("costs")} error={costs === null ? "Enter a dollar amount." : undefined} />
        <TextField label="Billable hours per week" hint="Hours a customer pays for, not driving or quoting." inputMode="decimal" value={v.hours} onChange={set("hours")} error={hours === null ? "Enter hours, up to 100." : undefined} />
        <TextField label="Weeks worked per year" inputMode="decimal" value={v.weeks} onChange={set("weeks")} error={weeks === null ? "Enter weeks, up to 52." : undefined} />
      </div>
      <dl className="pl-calc-out" aria-live="polite">
        <div className="pl-calc-big"><dt>Charge per hour</dt><dd data-testid="calc-rate">{out ? formatMoney(out.rate) : "Check the numbers"}</dd></div>
        <div><dt>Billable hours a year</dt><dd>{out ? out.billable.toLocaleString("en-US") : "-"}</dd></div>
        <div><dt>Break-even rate</dt><dd>{out ? formatMoney(out.breakEven) : "-"}</dd></div>
      </dl>
    </div>
  );
}

export default function Tools() {
  usePageTitle("Pricing tools for trades");
  return (
    <section className="pl-section">
      <div className="pl-wrap pl-stack-lg">
        <div className="pl-stack">
          <h1 className="pl-h1">Tools</h1>
          <p className="pl-lede">Two calculators you can use right now. They run in this page and keep nothing.</p>
        </div>
        <section className="pl-stack" aria-labelledby="pl-tool-price">
          <h2 className="pl-h2" id="pl-tool-price">Job price and margin</h2>
          <p className="pl-muted">Work out what to quote from what the job costs you and the margin you want to keep.</p>
          <JobPriceCalc />
        </section>
        <section className="pl-stack" aria-labelledby="pl-tool-rate">
          <h2 className="pl-h2" id="pl-tool-rate">Hourly rate</h2>
          <p className="pl-muted">Work back from the pay you want and what the business costs to run.</p>
          <HourlyRateCalc />
        </section>
        <p className="pl-actions"><Link to={paths.desk("demo")} className="pl-btn pl-btn-primary">Use these prices in a quote</Link><Link to={paths.pricing()} className="pl-link">See plans</Link></p>
      </div>
    </section>
  );
}
