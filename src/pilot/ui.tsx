import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import type { Project } from "@/v2/data/types";
import { paths } from "./config";
import { companyOf, placeOf, tradeName, type PageModel } from "./data/catalog";
import { useAccount, useOffer, useRefresh, useRepo, useServer, useSession, useSwitchSession, useTrack } from "./data/hooks";
import type { ExitReason as ExitReasonKey } from "./data/server";
import { EXIT_REASONS } from "./data/share";
import { FIXTURES } from "./data/session";
import { useDesk } from "./desk/store";
import type { AdModel } from "./data/model";
import { formatUsd, type Offer } from "./data/offers";

export function usePageTitle(title: string) {
  useEffect(() => { document.title = `${title} | REVVIN pilot`; }, [title]);
}

function ScrollReset() {
  const { pathname, search, hash } = useLocation();
  useEffect(() => { if (!hash) try { window.scrollTo(0, 0); } catch { /* not available outside a browser */ } }, [pathname, search, hash]);
  return null;
}

/** Tester-only controls. They exist because this tree only mounts on preview hosts. */
function TesterTools() {
  const repo = useRepo();
  const offer = useOffer();
  const refresh = useRefresh();
  const navigate = useNavigate();
  const switchSession = useSwitchSession();
  const session = useSession();
  const server = useServer();
  return (
    <details className="pl-tools">
      <summary>Tester tools</summary>
      <div className="pl-tools-body">
        <nav className="pl-tools-links" aria-label="Pilot pages">
          <Link to={paths.guide()}>Pilot test guide</Link>
          <Link to={paths.home()}>Home</Link>
          <Link to={paths.homeowners()}>Homeowner front door</Link>
          <Link to={paths.work()}>Sample work</Link>
          <Link to={paths.pros()}>Business front door</Link>
          <Link to={paths.roofersPhoenix()}>Phoenix roofers page</Link>
          <Link to={paths.newProject()}>New project</Link>
          <Link to={paths.sample()}>Sample project</Link>
          <Link to={paths.myPage()}>My projects</Link>
          <Link to={paths.inbox()}>Inbox</Link>
          <Link to={paths.tester()}>Tester panel</Link>
          <Link to={paths.promoTest()}>Paid promotion test</Link>
          <Link to={paths.report()}>Pilot report</Link>
          <Link to={paths.ops()}>Operator queue</Link>
        </nav>
        <fieldset>
          <legend className="pl-sr">Offer shown to this tester</legend>
          <span>Offer for this browser:</span>
          {(["B", "A"] as const).map((id) => (
            <label key={id}><input type="radio" name="pl-offer" checked={offer?.id === id} onChange={async () => { await repo.setOffer(id); if (session) await server.simAct(FIXTURES.tester, "assign_offer", session.business.id, id).catch(() => undefined); await refresh(); }} /> Pilot {id}</label>
          ))}
        </fieldset>
        <div><button type="button" className="pl-linkbtn" onClick={async () => { await repo.reset(); switchSession(null); await refresh(); navigate(paths.home()); }}>Clear this browser and sign out</button></div>
      </div>
    </details>
  );
}

export function Shell() {
  const { data: account } = useAccount();
  const { state } = useDesk();
  const { pathname, hash } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [pathname, hash]);
  const start = state.site ? { to: paths.desk("mine"), label: "My workspace" } : { to: paths.start(), label: "Start free" };
  return (
    <div className="pl">
      <ScrollReset />
      <a className="pl-skip" href="#pl-main">Skip to content</a>
      <header className="pl-header">
        <div className="pl-wrap pl-header-in">
          <span className="pl-brand"><Link to={paths.home()} className="pl-wordmark" aria-label="REVVIN home">REVVIN</Link><span className="pl-tag">Private demo</span></span>
          <button type="button" className="pl-menu" aria-expanded={open} aria-controls="pl-nav" onClick={() => setOpen((o) => !o)}>Menu</button>
          <nav className="pl-nav" id="pl-nav" aria-label="Main" data-open={open || undefined}>
            <Link to={paths.home("product")}>Product</Link>
            <Link to={paths.home("trades")}>Trades</Link>
            <NavLink to={paths.pricing()}>Pricing</NavLink>
            <NavLink to={paths.tools()}>Tools</NavLink>
            <span className="pl-nav-gap" aria-hidden="true" />
            <Link to={paths.desk("demo")}>Open demo</Link>
            <Link to={start.to} className="pl-btn pl-btn-primary pl-btn-sm">{start.label}</Link>
          </nav>
        </div>
      </header>
      <main id="pl-main" tabIndex={-1}><Outlet /></main>
      <footer className="pl-footer">
        <div className="pl-wrap pl-footer-in">
          <nav className="pl-footnav" aria-label="More">
            <div><p className="pl-eyebrow">For homeowners</p><Link to={paths.homeowners()}>Find a contractor</Link><Link to={paths.work()}>Browse work</Link></div>
            <div><p className="pl-eyebrow">Local promotion</p><Link to={paths.pros()}>For businesses</Link>{account && <Link to={paths.myPage()}>My projects</Link>}</div>
            <div><p className="pl-eyebrow">The app</p><Link to={paths.desk("demo")}>Open demo</Link><Link to={paths.start()}>Build a website</Link><Link to={paths.tools()}>Tools</Link></div>
          </nav>
          <p style={{ maxWidth: "62ch" }}>Private demo. Sample companies and people are invented, and sample photos were made for it. Nothing is charged, sent or published.</p>
          <p className="pl-small"><Link to={paths.guide()} className="pl-link">Pilot test guide</Link></p>
          <TesterTools />
        </div>
      </footer>
    </div>
  );
}

/** An optional reason for not going ahead. One of five fixed answers; nothing typed is collected. */
export function ExitReason() {
  const track = useTrack();
  const [choice, setChoice] = useState<ExitReasonKey | "">("");
  const [state, setState] = useState<"idle" | "busy" | "saved" | "failed">("idle");
  const send = async () => {
    if (!choice || state === "busy") return;
    setState("busy");
    try { await track.exit(choice); setState("saved"); } catch { setState("failed"); }
  };
  return (
    <details className="pl-more">
      <summary>Not going ahead? Tell us why (optional)</summary>
      <div className="pl-more-body">
        <fieldset className="pl-fieldset">
          <legend>What is holding you back?</legend>
          <div className="pl-choice" style={{ display: "grid" }}>
            {EXIT_REASONS.map(([k, l]) => <label key={k}><input type="radio" name="pl-exit" checked={choice === k} onChange={() => { setChoice(k); setState("idle"); }} /> {l}</label>)}
          </div>
        </fieldset>
        <p className="pl-actions"><button type="button" className="pl-btn pl-btn-quiet" onClick={() => void send()} disabled={!choice || state === "busy" || state === "saved"}>Send answer</button></p>
        <p className="pl-small" role="status">{state === "saved" ? "Thank you. Your answer was recorded without your name or any contact details." : state === "failed" ? "That did not send. Nothing was recorded. Try again." : ""}</p>
      </div>
    </details>
  );
}

export function Badge({ children }: { children: ReactNode }) { return <span className="pl-badge">{children}</span>; }

/** `focus` tightens the frame onto the work itself (the deck, the roof) instead of the sky above it. */
export function Photo({ src, alt, small, ratio, eager, badge, focus, sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" }: { src: string | null | undefined; alt: string; small?: string; ratio?: "4/3" | "16/9"; eager?: boolean; badge?: string; focus?: "deck" | "roof"; sizes?: string }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => { setFailed(false); }, [src]);
  useEffect(() => { const img = ref.current; if (img && img.complete && img.naturalWidth === 0 && src) setFailed(true); }, [src]);
  return (
    <span className="pl-photo" data-ratio={ratio} data-focus={focus}>
      {!src || failed
        ? <span className="pl-photo-missing" role="img" aria-label={alt}>Photo unavailable</span>
        : <img ref={ref} src={src} srcSet={small ? `${small} 840w, ${src} 1400w` : undefined} sizes={small ? sizes : undefined} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setFailed(true)} />}
      {badge && <Badge>{badge}</Badge>}
    </span>
  );
}

export function WorkCard({ project, heading: Heading = "h3" }: { project: Project; heading?: "h2" | "h3" }) {
  return (
    <article>
      <Link to={paths.workDetail(project.slug)} aria-label={project.title} tabIndex={-1}>
        <Photo src={project.hero.src} small={project.hero.small} alt={project.hero.alt} badge="Sample" />
      </Link>
      <Heading className="pl-card-title"><Link to={paths.workDetail(project.slug)}>{project.title}</Link></Heading>
      <p className="pl-card-meta">{tradeName(project.tradeSlug)}. {placeOf(project)}</p>
      <p className="pl-card-meta">By {companyOf(project)?.name}</p>
    </article>
  );
}

/** The whole price, on the page, before any sign-in. */
export function OfferBox({ offer, area = "the Phoenix area" }: { offer: Offer; area?: string }) {
  return (
    <div className="pl-offer" data-testid="offer">
      <p className="pl-kicker">Project promotion</p>
      <p className="pl-offer-price" style={{ marginTop: 8 }}>{formatUsd(offer.priceCents)}<small>once</small></p>
      <dl>
        <div><dt>Ad budget</dt><dd>{formatUsd(offer.adsCents)}</dd></div>
        <div><dt>REVVIN fee</dt><dd>{formatUsd(offer.feeCents)}</dd></div>
        <div><dt>Active</dt><dd>{offer.activeDays} days</dd></div>
        <div><dt>Shown in</dt><dd>{area}</dd></div>
      </dl>
      <ul className="pl-ticks">
        <li>One business, one approved project, one eligible area.</li>
        <li>No subscription. It does not renew.</li>
        <li>No promised leads. An ad can run and bring no requests.</li>
      </ul>
    </div>
  );
}

/** Where "See the job" goes: a page, or an action inside a private preview. */
export type AdOpen = { to: string } | { onClick: () => void };

/**
 * REVVIN's own proposed sponsored treatment. REVVIN is shown as the proposed publisher, the business as the payer,
 * and the contractor's words are attributed to the contractor. It is a proposal, not a copy of any network's ad unit.
 */
export function SponsoredAd({ ad, photo, badge, open, destination }: { ad: AdModel; photo: { src: string; alt: string; small?: string } | null; badge?: string; open: AdOpen; destination?: ReactNode }) {
  return (
    <div className="pl-adwrap">
      <p className="pl-ad-label">Illustrative proposed placement</p>
      <figure className="pl-ad" aria-label="Proposed sponsored placement">
        <div className="pl-ad-top">
          <span className="pl-wordmark pl-wordmark-sm" role="img" aria-label="REVVIN">REVVIN</span>
          <p className="pl-ad-spon" data-testid="ad-disclosure">Sponsored · Paid for by {ad.business}</p>
        </div>
        <Photo src={photo?.src} small={photo?.small} alt={photo?.alt ?? ""} ratio="4/3" badge={badge} sizes="(min-width: 640px) 440px, 100vw" />
        <div className="pl-ad-main">
          <p className="pl-ad-head">{ad.headline}</p>
          {ad.body && <p className="pl-ad-body"><span className="pl-ad-says">{ad.business} says:</span> “{ad.body}”</p>}
        </div>
        <div className="pl-ad-credit">
          <p data-testid="ad-credit"><span className="pl-ad-by">Work by</span> <strong>{ad.business}</strong>{ad.area && <span className="pl-ad-area">{ad.area}</span>}</p>
          {"to" in open
            ? <Link to={open.to} className="pl-ad-cta">See the job</Link>
            : <button type="button" className="pl-ad-cta" onClick={open.onClick}>See the job</button>}
        </div>
      </figure>
      <p className="pl-ad-note">REVVIN is the proposed publisher. No ad network has reviewed or approved this layout.</p>
      {destination && <p className="pl-ad-dest">{destination}</p>}
    </div>
  );
}

/** A finished job and the business that did it. Sections with nothing to say are not rendered. */
export function ProjectPageView({ model, heading: Heading = "h2" }: { model: PageModel; heading?: "h1" | "h2" | "h3" }) {
  const Sub = Heading === "h1" ? "h2" : Heading === "h2" ? "h3" : "h4";
  return (
    <article>
      <Photo src={model.photo?.src} small={model.photo?.small} alt={model.photo?.alt ?? ""} eager badge={model.badge ? `${model.badge} photo` : undefined} sizes="(min-width: 1024px) 60vw, 100vw" />
      <div style={{ marginTop: 20 }}>
        <Heading className="pl-page-title">{model.title}</Heading>
        <p className="pl-page-by">By <strong>{model.business}</strong></p>
        {model.place && <p className="pl-page-by">{model.place}</p>}
      </div>
      <div className="pl-page-body">
        {model.problem && <section><Sub className="pl-page-sub">What was wrong</Sub><p>{model.problem}</p></section>}
        <section><Sub className="pl-page-sub">What we did</Sub><p>{model.work}</p></section>
        {model.kept && <section><Sub className="pl-page-sub">What stayed</Sub><p>{model.kept}</p></section>}
        {model.before && (
          <section><Sub className="pl-page-sub">Before and after</Sub>
            <div className="pl-pair"><Photo src={model.before.src} alt={model.before.alt} ratio="4/3" /><Photo src={model.photo?.src} alt={model.photo?.alt ?? ""} ratio="4/3" /></div>
          </section>
        )}
        {model.materials.length > 0 && <section><Sub className="pl-page-sub">Materials</Sub><ul className="pl-ticks">{model.materials.map((m) => <li key={m}>{m}</li>)}</ul></section>}
        {model.facts.length > 0 && <dl className="pl-facts">{model.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      </div>
    </article>
  );
}

interface FieldProps { label: string; optional?: boolean; hint?: string; error?: string; value: string; onChange: (v: string) => void }

function FieldShell({ id, label, optional, hint, error, children }: Omit<FieldProps, "value" | "onChange"> & { id: string; children: ReactNode }) {
  return (
    <div className="pl-field">
      <label htmlFor={id}>{label}{optional && <span className="pl-opt"> (optional)</span>}</label>
      {hint && <p className="pl-hint" id={`${id}-hint`}>{hint}</p>}
      {children}
      {error && <p className="pl-error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}
const described = (id: string, hint?: string, error?: string) => [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

export function TextField({ label, optional, hint, error, value, onChange, ...rest }: FieldProps & Omit<React.ComponentProps<"input">, "value" | "onChange">) {
  const id = useId();
  return <FieldShell id={id} label={label} optional={optional} hint={hint} error={error}><input id={id} className="pl-input" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={described(id, hint, error)} {...rest} /></FieldShell>;
}
export function TextArea({ label, optional, hint, error, value, onChange, ...rest }: FieldProps & Omit<React.ComponentProps<"textarea">, "value" | "onChange">) {
  const id = useId();
  return <FieldShell id={id} label={label} optional={optional} hint={hint} error={error}><textarea id={id} className="pl-textarea" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={described(id, hint, error)} {...rest} /></FieldShell>;
}
export function SelectField({ label, optional, hint, error, value, onChange, children }: FieldProps & { children: ReactNode }) {
  const id = useId();
  return <FieldShell id={id} label={label} optional={optional} hint={hint} error={error}><select id={id} className="pl-select" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={described(id, hint, error)}>{children}</select></FieldShell>;
}
