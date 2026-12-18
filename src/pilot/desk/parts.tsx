import { useState, type CSSProperties, type ReactNode } from "react";
import { Photo } from "../ui";
import { formatMoney, lineCents, percentLabel, STAGE_INFO, stageOf, totals, type Job, type LineItem, type Site } from "./logic";
import { useDeskPhoto } from "./store";
import { kitOf, photoOf, placeName, regionOf, themeOf } from "./trades";

export function StageChip({ job }: { job: Job }) {
  const info = STAGE_INFO[stageOf(job)];
  return <span className="pl-stage" data-tone={info.tone}>{info.label}</span>;
}
export const SampleTag = ({ children = "Sample" }: { children?: ReactNode }) => <span className="pl-tag">{children}</span>;

/** The header photo a site shows: one of the labelled samples, or the owner's own from this browser. */
export function useSitePhoto(site: Site | null): { src: string | null; alt: string; sample: boolean } {
  const own = useDeskPhoto(site?.photo === "own" ? site.ownPhotoId : null);
  if (!site) return { src: null, alt: "", sample: false };
  if (site.photo === "own") return { src: own, alt: `Work by ${site.name}`, sample: false };
  const p = photoOf(site.photo) ?? kitOf(site.trade).photos[0];
  return { src: p.src, alt: p.alt, sample: true };
}
/** The photo attached to a request: the homeowner's own, or a labelled sample. */
export function JobPhoto({ job, ratio }: { job: Job; ratio?: "4/3" | "16/9" }) {
  const own = useDeskPhoto(job.photoId);
  const sample = photoOf(job.samplePhoto);
  if (!job.photoId && !sample) return null;
  return <Photo src={job.photoId ? own : sample?.src} alt={job.photoId ? "Photo attached to the request" : sample?.alt ?? ""} ratio={ratio} badge={job.photoId ? undefined : "Sample"} sizes="(min-width: 900px) 320px, 100vw" />;
}

export const siteStyle = (site: Site): CSSProperties => { const t = themeOf(site.theme); return { "--pl-site": t.accent, "--pl-site-deep": t.deep, "--pl-site-soft": t.soft } as CSSProperties; };

/** A contractor's website, built only from what they entered. `children` is the request form; a preview passes a still copy. */
export function SiteView({ site, heading: Heading = "h1", children, compact }: { site: Site; heading?: "h1" | "h2" | "h3"; children?: ReactNode; compact?: boolean }) {
  const photo = useSitePhoto(site);
  const kit = kitOf(site.trade);
  const services = site.services.map((s) => s.trim()).filter(Boolean);
  const Sub = Heading === "h1" ? "h2" : Heading === "h2" ? "h3" : "h4";
  return (
    <div className="pl-site" data-compact={compact || undefined} style={siteStyle(site)}>
      <div className="pl-site-top">
        <span className="pl-site-name">{site.name.trim() || "Your business name"}</span>
        <span className="pl-site-cta" aria-hidden="true">Request an estimate</span>
      </div>
      <div className="pl-site-hero">
        <div className="pl-site-copy">
          <p className="pl-site-kicker">{[kit.name, placeName(site.city)].filter(Boolean).join(" · ")}</p>
          <Heading className="pl-site-title">{kit.name} in {placeName(site.city).split(",")[0] || "your area"}</Heading>
          {site.about.trim() && <p className="pl-site-about">{site.about.trim()}</p>}
        </div>
        <Photo src={photo.src} alt={photo.alt} ratio="4/3" badge={photo.sample ? "Sample photo" : undefined} eager sizes="(min-width: 900px) 420px, 100vw" />
      </div>
      <div className="pl-site-body">
        <section>
          <Sub className="pl-site-sub">Services</Sub>
          {services.length ? <ul className="pl-site-services">{services.map((s) => <li key={s}>{s}</li>)}</ul> : <p className="pl-muted pl-small">Your services show here.</p>}
        </section>
        <section>
          <Sub className="pl-site-sub">Request an estimate</Sub>
          {children ?? (
            <div className="pl-site-still" aria-hidden="true">
              <span>{services[0] ?? "Service"}</span><span>{kit.question.label}</span><span className="pl-site-still-area">Describe the job</span>
              <span className="pl-site-still-btn">Send request</span>
            </div>
          )}
        </section>
      </div>
      <p className="pl-site-foot">{site.name.trim() || "Your business"} · {placeName(site.city)} · Site by REVVIN</p>
    </div>
  );
}

/** Priced lines with the sums, as the customer sees them on an estimate, an invoice or a receipt. */
export function LineTable({ items, taxBps, taxName }: { items: LineItem[]; taxBps: number; taxName: string }) {
  const t = totals(items, taxBps);
  return (
    <div className="pl-doc-lines">
      <table className="pl-lines">
        <thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col">Price</th><th scope="col">Amount</th></tr></thead>
        <tbody>{items.map((i) => <tr key={i.id}><th scope="row">{i.label}</th><td>{i.qty}</td><td>{formatMoney(i.unitCents)}</td><td>{formatMoney(lineCents(i))}</td></tr>)}</tbody>
      </table>
      <dl className="pl-totals">
        <div><dt>Subtotal</dt><dd>{formatMoney(t.subtotal)}</dd></div>
        <div><dt>{taxName} {percentLabel(taxBps)}</dt><dd>{formatMoney(t.tax)}</dd></div>
        <div className="pl-totals-sum"><dt>Total</dt><dd data-testid="doc-total">{formatMoney(t.total)}</dd></div>
      </dl>
    </div>
  );
}
export const taxNameOf = (site: Site | null) => (site ? regionOf(site.city).taxName : "Tax");

/** A destructive action that asks first, on the page instead of in a browser pop-up. */
export function ConfirmButton({ label, question, confirm, onConfirm }: { label: string; question: string; confirm: string; onConfirm: () => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="pl-linkbtn" onClick={() => setOpen(true)}>{label}</button>;
  return (
    <div className="pl-confirm" role="group" aria-label={label}>
      <p>{question}</p>
      <p className="pl-btn-row">
        <button type="button" className="pl-btn pl-btn-sm pl-btn-danger" onClick={() => { setOpen(false); void onConfirm(); }}>{confirm}</button>
        <button type="button" className="pl-btn pl-btn-sm pl-btn-quiet" onClick={() => setOpen(false)}>Cancel</button>
      </p>
    </div>
  );
}
