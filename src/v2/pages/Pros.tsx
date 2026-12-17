import { Link } from "react-router-dom";
import { BOOST_TERMS, formatMoney, PRODUCTS, PRODUCT_IDS, splitLine } from "../data/pricing";
import { useCatalog, useProject } from "../data/hooks";
import { adModel } from "../features/job";
import { FeedAd } from "../features/adpreview";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button, SampleBadge } from "../ui";

const STEPS = [
  ["Send photos", "Pick one to four photos of a job you just finished and answer a few plain questions about it."],
  ["Approve the ad", "See the ad and the page it links to before anything is paid. Change a word and it redraws."],
  ["Get requests", "Homeowners nearby see your work and ask you for a quote. Each request comes to you and nobody else."],
];

const REASONS = [
  ["Every request is yours", "A homeowner asks one company for a quote: you. REVVIN does not pass it to anyone else or sell it again."],
  ["Your real work is the ad", "No stock photos and no generic form. The ad is the job you just finished, with your name on it."],
  ["Done in 10 minutes", "Photos, a few facts, two confirmations. REVVIN drafts the wording and builds the page."],
  ["One price, no contract", "You pay once per job. The price shows how much goes to ads and how much is REVVIN's fee."],
  ["You see what you got", "After the run you get the money spent, people reached, clicks, requests, and the cost per valid request."],
  ["The work keeps working", "When the ad ends, the job stays on your REVVIN page for the next homeowner who looks you up."],
];

const COMPARE: { row: string; cells: [string, string, string, string] }[] = [
  { row: "Who gets the request", cells: ["Only you", "Often several companies at once", "You", "You"] },
  { row: "What the homeowner sees", cells: ["Your finished job, with your name on it", "A form, then whoever calls first", "Depends on the agency", "Whatever you make"] },
  { row: "Your time", cells: ["About 10 minutes per job", "Little to start, then racing to call back", "Meetings, approvals and reports", "You write it, aim it and watch it"] },
  { row: "How you pay", cells: ["Once per job, with the ad money and fee shown", "Usually per lead", "Usually a monthly fee plus ad money", "Ad money only"] },
  { row: "Contract", cells: ["None", "Varies", "Often several months", "None"] },
  { row: "What you see after", cells: ["Spend, reach, clicks, requests, cost per valid request", "A list of leads", "A report, in the agency's format", "The ad platform's numbers"] },
  { row: "Guaranteed leads", cells: ["No", "No", "No", "No"] },
];
const COLUMNS = ["REVVIN", "Shared-lead sites", "Agencies", "Boosting it yourself"];

const FAQ = [
  ["Whose page runs the ad?", "REVVIN's. The ad runs from REVVIN's Facebook and Instagram pages and shows your business name on the band under the photos. You do not need an ad account."],
  ["Who gets the requests?", "You do, and only you. A request is never shared with another company and never resold."],
  ["What if nobody asks for a quote?", "That can happen. There are no guaranteed leads. Your results page will say \"No valid requests\" plainly, and any ad money that was not spent is refunded."],
  ["Is there a contract?", "No. A Boost is one payment for one job. Nothing renews by itself."],
  ["Do I need the homeowner's permission?", "Yes. Before paying you confirm that you own the photos or may use them, and that the homeowner agreed to the job being shown. REVVIN shows the city, never a street address."],
  ["Where does the money go?", "Every price is split in two: ad money, which pays for the ad, and REVVIN's fee, which covers writing it, building the page and running it. Both numbers are shown before you pay."],
];

export default function Pros() {
  usePageTitle("For contractors", "REVVIN turns your finished jobs into ads on its Facebook and Instagram. Every request goes to you, and only you. One price per job, no contract.");
  const catalog = useCatalog();
  const { data: sample } = useProject("paver-patio-albion-maple-ridge");
  const company = sample && catalog?.contractor(sample.contractorId);
  const model = sample && company && catalog ? adModel(
    { serviceSlug: sample.serviceSlug, citySlug: sample.citySlug, title: sample.title, done: sample.done, size: sample.size ?? "", days: String(sample.durationDays), stayed: sample.stayed, photos: [sample.hero, ...sample.details] },
    company, catalog, sample.completed) : null;
  const cta = <Button asChild><Link to={paths.prosTry()}>See your job as an ad, free</Link></Button>;

  return (
    <>
      <section className="r2-hero"><div className="r2-wrap r2-pros-hero">
        <div className="r2-hero-copy">
          <p className="r2-kicker r2-kicker-clay">For contractors</p>
          <h1 className="r2-h1">Your best job, in front of the whole neighbourhood.</h1>
          <p className="r2-lede">REVVIN turns your finished jobs into ads on our Facebook and Instagram. Every request goes to you, and only you.</p>
          <div className="r2-inline-actions">{cta}<p className="r2-small r2-muted">No sign-in and no card. About five minutes.</p></div>
        </div>
        {model && (
          <figure className="r2-pros-figure">
            <FeedAd model={model} />
            <figcaption className="r2-tags"><SampleBadge>Sample ad</SampleBadge><span className="r2-small r2-muted">An invented company and job, to show the layout.</span></figcaption>
          </figure>
        )}
      </div></section>

      <section className="r2-section" aria-labelledby="r2-how"><div className="r2-wrap">
        <div className="r2-head"><h2 className="r2-h2" id="r2-how">How it works</h2></div>
        <ol className="r2-steps">{STEPS.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
      </div></section>

      <section className="r2-section" aria-labelledby="r2-why"><div className="r2-wrap">
        <div className="r2-head"><h2 className="r2-h2" id="r2-why">Six reasons contractors use it</h2></div>
        <ul className="r2-reasons">{REASONS.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ul>
      </div></section>

      <section className="r2-section" aria-labelledby="r2-compare"><div className="r2-wrap">
        <div className="r2-head">
          <div><h2 className="r2-h2" id="r2-compare">How it compares</h2><p className="r2-muted">A fair look at the usual ways to pay for new work.</p></div>
        </div>
        <table className="r2-table">
          <thead><tr><th scope="col"><span className="r2-sr">What is compared</span></th>{COLUMNS.map((c) => <th scope="col" key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {COMPARE.map(({ row, cells }) => (
              <tr key={row}><th scope="row">{row}</th>{cells.map((cell, i) => <td key={COLUMNS[i]} data-label={COLUMNS[i]}>{cell}</td>)}</tr>
            ))}
          </tbody>
        </table>
        <p className="r2-small r2-muted" style={{ marginTop: 16, maxWidth: "70ch" }}>Boosting a post yourself costs less in cash. What REVVIN adds is the writing, the aiming, the page the ad lands on and a results page that counts requests.</p>
      </div></section>

      <section className="r2-section" aria-labelledby="r2-price"><div className="r2-wrap">
        <div className="r2-head">
          <div><h2 className="r2-h2" id="r2-price">What it costs</h2><p className="r2-muted">Your page is free. A Boost is one payment for one job.</p></div>
          <Link className="r2-link" to={paths.pricing()}>All prices, in US or Canadian dollars</Link>
        </div>
        <ul className="r2-prices">
          {PRODUCT_IDS.map((id) => {
            const p = PRODUCTS[id];
            return (
              <li key={id}>
                <div><h3>{p.name}</h3><p className="r2-muted">{p.summary}{p.extras.length ? ` Includes a ${p.extras.join(" and a ").toLowerCase()}.` : ""}</p></div>
                <p className="r2-price-split">{splitLine(p.price.USD, "USD")}</p>
                <p className="r2-price">{formatMoney(p.price.USD.totalCents, "USD")}<span>once</span></p>
              </li>
            );
          })}
        </ul>
        <p className="r2-terms">{BOOST_TERMS.join(" ")}</p>
      </div></section>

      <section className="r2-section" aria-labelledby="r2-faq"><div className="r2-wrap r2-split">
        <h2 className="r2-h2" id="r2-faq" style={{ marginBottom: 20 }}>Questions</h2>
        <div className="r2-faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </div></section>

      <section className="r2-section" aria-labelledby="r2-founder"><div className="r2-wrap">
        <figure className="r2-founder">
          <div className="r2-founder-photo" aria-hidden="true">KS</div>
          <div>
            <h2 className="r2-sr" id="r2-founder">A note from the founder</h2>
            <blockquote className="r2-founder-quote">I've spent ten years in home-service sales and built a team of more than 120 reps. Great contractors lose jobs to louder ones every day. REVVIN puts your best work where your next customer will see it.</blockquote>
            <figcaption><strong>Karm Sandhu</strong>, Founder <span className="r2-tag r2-tag-sample">Draft, for owner approval</span></figcaption>
          </div>
        </figure>
      </div></section>

      <section className="r2-section"><div className="r2-wrap">
        <div className="r2-proband">
          <h2>Start with a job you already finished.</h2>
          {cta}
        </div>
      </div></section>
    </>
  );
}
