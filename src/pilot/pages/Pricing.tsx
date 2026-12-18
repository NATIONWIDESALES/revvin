import { Link } from "react-router-dom";
import { paths } from "../config";
import { usePageTitle } from "../ui";

interface Plan { key: string; name: string; who: string; price: string; note: string; now: string[]; planned: string[] }
export const PLANS: Plan[] = [
  { key: "free", name: "Free", who: "Getting started", price: "$0", note: "No card",
    now: ["A website with a request form", "Requests and customers in one list", "Estimates with your own prices and tax", "Job calendar that checks for overlaps", "Invoices and recorded payments", "Job price and hourly rate tools"], planned: [] },
  { key: "solo", name: "Solo", who: "One person, one truck", price: "Price not set", note: "Proposed plan",
    now: ["Everything in Free"], planned: ["Card payments from customers. A processing fee will apply; it is not set.", "Estimates and invoices sent by text and email", "Visit reminders", "Your own web address"] },
  { key: "crew", name: "Crew", who: "A few people in the field", price: "Price not set", note: "Proposed plan",
    now: ["Everything in Free"], planned: ["Everything planned for Solo", "A sign-in for each crew member", "Visits assigned to people", "Photos and notes from the job"] },
  { key: "company", name: "Company", who: "Several crews or locations", price: "Price not set", note: "Proposed plan",
    now: ["Everything in Free"], planned: ["Everything planned for Crew", "A calendar for each team", "Estimate approvals by role", "Exports for your bookkeeper"] },
];

export function PlanTable() {
  return (
    <div className="pl-plans">
      {PLANS.map((p) => (
        <section key={p.key} className="pl-plan" data-free={p.key === "free" || undefined} aria-labelledby={`pl-plan-${p.key}`}>
          <p className="pl-plan-who">{p.who}</p>
          <h3 className="pl-plan-name" id={`pl-plan-${p.key}`}>{p.name}</h3>
          <p className="pl-plan-price">{p.price}</p>
          <p className="pl-plan-note">{p.note}</p>
          <ul className="pl-plan-list">{p.now.map((x) => <li key={x}>{x}</li>)}</ul>
          {p.planned.length > 0 && (<><p className="pl-plan-label">Planned, not built</p><ul className="pl-plan-list" data-planned>{p.planned.map((x) => <li key={x}>{x}</li>)}</ul></>)}
          <p className="pl-plan-act">{p.key === "free"
            ? <Link to={paths.start()} className="pl-btn pl-btn-primary">Build my free website</Link>
            : <span className="pl-small pl-muted">Not for sale yet. Everything in the demo is in Free.</span>}</p>
        </section>
      ))}
    </div>
  );
}

export default function Pricing() {
  usePageTitle("Pricing");
  return (
    <section className="pl-section">
      <div className="pl-wrap pl-stack-lg">
        <div className="pl-stack">
          <h1 className="pl-h1">Pricing</h1>
          <p className="pl-lede">The website and the core of the app are free. Three paid plans are proposed for later. None has a price yet and none can be bought.</p>
        </div>
        <PlanTable />
        <div className="pl-split pl-split-top">
          <div className="pl-stack">
            <h2 className="pl-h2">Local promotion is separate.</h2>
            <p className="pl-muted">Turning a finished job into a local ad is an optional, one-time purchase. It is not part of any plan, and the app works without it.</p>
            <p><Link to={paths.pros()} className="pl-link">How local promotion works</Link></p>
          </div>
          <div className="pl-stack">
            <h2 className="pl-h2">Try it before anything else.</h2>
            <p className="pl-muted">The demo has a sample company with jobs at every stage. Nothing is sent or charged.</p>
            <p><Link to={paths.desk("demo")} className="pl-link">Try the demo</Link></p>
          </div>
        </div>
      </div>
    </section>
  );
}
