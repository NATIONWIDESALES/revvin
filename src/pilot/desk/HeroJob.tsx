import { useId, useState } from "react";
import { Photo } from "../ui";
import { formatMoney, lineCents, percentLabel, totals } from "./logic";
import { SampleTag } from "./parts";
import { DEMO_SITE, DEMO_TAX, STARTER, STARTER_ITEMS } from "./seed";
import { photoOf } from "./trades";

const STAGES = ["Request", "Quote", "Visit", "Invoice"] as const;
const SLOTS = [{ label: "Tue 8:30 am", note: "6 hours" }, { label: "Wed 9:00 am", note: "Overlaps the Bell cabinets", taken: true }, { label: "Thu 8:30 am", note: "6 hours" }];

/** The homepage's working example: one sample job taken from request to paid invoice. It keeps nothing and sends nothing. */
export default function HeroJob() {
  const id = useId();
  const [stage, setStage] = useState(0);
  const [qty, setQty] = useState(() => STARTER_ITEMS.map((i) => i.qty));
  const [slot, setSlot] = useState(0);
  const [paid, setPaid] = useState(false);
  const items = STARTER_ITEMS.map((i, n) => ({ ...i, qty: qty[n] }));
  const sums = totals(items, DEMO_TAX);
  const bump = (n: number, by: number) => setQty((q) => q.map((v, i) => (i === n ? Math.min(20, Math.max(1, v + by)) : v)));
  const photo = photoOf(stage < 2 ? "paint-before" : "paint-after");
  return (
    <div className="pl-win" role="group" aria-label="Example job. Try each stage.">
      <div className="pl-win-bar"><span className="pl-win-biz">{DEMO_SITE.name}</span><SampleTag>Sample job</SampleTag></div>
      <div className="pl-win-tabs" role="tablist" aria-label="Job stage">
        {STAGES.map((s, i) => (
          <button key={s} type="button" role="tab" id={`${id}-t${i}`} aria-selected={stage === i} aria-controls={`${id}-p`} className="pl-win-tab" data-done={i < stage || undefined} onClick={() => setStage(i)}>
            <span className="pl-win-n" aria-hidden="true">{i + 1}</span>{s}
          </button>
        ))}
      </div>
      <div className="pl-win-body" role="tabpanel" id={`${id}-p`} aria-labelledby={`${id}-t${stage}`}>
        <div className="pl-win-side">
          <Photo src={photo?.src} alt={photo?.alt ?? ""} ratio="4/3" eager sizes="(min-width: 900px) 240px, 40vw" />
          <div className="pl-win-who">
            <strong>{STARTER.customer}</strong>
            <span>{STARTER.area} · {STARTER.service}</span>
            <span className="pl-win-total" data-testid="hero-total">{stage === 0 ? "Not priced yet" : formatMoney(sums.total)}</span>
          </div>
        </div>
        <div className="pl-win-main">
          {stage === 0 && (
            <>
              <p className="pl-win-h">New request from your website</p>
              <dl className="pl-win-facts">
                <div><dt>Service</dt><dd>{STARTER.service}</dd></div>
                <div><dt>{STARTER.question}</dt><dd>{STARTER.answer}</dd></div>
              </dl>
              <p className="pl-win-quote">{STARTER.details}</p>
              <p className="pl-win-act"><button type="button" className="pl-btn pl-btn-primary pl-btn-sm" onClick={() => setStage(1)}>Price this job</button></p>
            </>
          )}
          {stage === 1 && (
            <>
              <p className="pl-win-h">Your prices. Change a quantity.</p>
              <ul className="pl-win-lines">
                {items.map((i, n) => (
                  <li key={i.id}>
                    <span className="pl-win-label">{i.label}<small>{formatMoney(i.unitCents)}</small></span>
                    <span className="pl-step">
                      <button type="button" aria-label={`One less: ${i.label}`} onClick={() => bump(n, -1)} disabled={i.qty <= 1}>&minus;</button>
                      <output aria-label={`Quantity: ${i.label}`}>{i.qty}</output>
                      <button type="button" aria-label={`One more: ${i.label}`} onClick={() => bump(n, 1)}>+</button>
                    </span>
                    <span className="pl-win-amt">{formatMoney(lineCents(i))}</span>
                  </li>
                ))}
              </ul>
              <dl className="pl-win-sums">
                <div><dt>Subtotal</dt><dd>{formatMoney(sums.subtotal)}</dd></div>
                <div><dt>GST {percentLabel(DEMO_TAX)}</dt><dd>{formatMoney(sums.tax)}</dd></div>
                <div className="pl-win-sum"><dt>Total</dt><dd>{formatMoney(sums.total)}</dd></div>
              </dl>
              <p className="pl-win-act"><button type="button" className="pl-btn pl-btn-primary pl-btn-sm" onClick={() => setStage(2)}>Customer approves</button></p>
            </>
          )}
          {stage === 2 && (
            <>
              <p className="pl-win-h">Approved. Pick a time that is free.</p>
              <div className="pl-win-slots" role="radiogroup" aria-label="Visit time">
                {SLOTS.map((s, n) => (
                  <button key={s.label} type="button" role="radio" aria-checked={slot === n} disabled={s.taken} className="pl-win-slot" onClick={() => setSlot(n)}>
                    <strong>{s.label}</strong><span>{s.note}</span>
                  </button>
                ))}
              </div>
              <p className="pl-win-note">Booked for {SLOTS[slot].label}. It goes on the calendar with the approved quote attached.</p>
              <p className="pl-win-act"><button type="button" className="pl-btn pl-btn-primary pl-btn-sm" onClick={() => setStage(3)}>Finish and invoice</button></p>
            </>
          )}
          {stage === 3 && (
            <>
              <p className="pl-win-h">Invoice INV-1043 <span className="pl-stage" data-tone={paid ? "ok" : "wait"}>{paid ? "Paid" : "Unpaid"}</span></p>
              <ul className="pl-win-lines pl-win-lines-read">
                {items.map((i) => <li key={i.id}><span className="pl-win-label">{i.label}</span><span className="pl-win-qty">{i.qty}</span><span className="pl-win-amt">{formatMoney(lineCents(i))}</span></li>)}
              </ul>
              <dl className="pl-win-sums"><div className="pl-win-sum"><dt>{paid ? "Paid in full" : "Amount due"}</dt><dd>{formatMoney(sums.total)}</dd></div></dl>
              <p className="pl-win-act">
                {paid
                  ? <button type="button" className="pl-btn pl-btn-quiet pl-btn-sm" onClick={() => { setPaid(false); setStage(0); }}>Start over</button>
                  : <button type="button" className="pl-btn pl-btn-primary pl-btn-sm" onClick={() => setPaid(true)}>Record payment</button>}
                <span className="pl-win-note" role="status">{paid ? "Receipt R-1043 is ready. Nothing was charged." : "Same lines the customer approved."}</span>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
