import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { V2_BASE } from "../config";
import { COMPANIES, type Project } from "./data";
import { type EstimateErrors, type EstimateValues, MY_SLUG, validateEstimate } from "./logic";
import { useV2 } from "./state";

export const path = (rest = "") => `${V2_BASE}${rest}`;
export const MY_PAGE = `/companies/${MY_SLUG}`;
export const ADD_JOB = `${MY_PAGE}/add-job`;
export const companyName = (slug: string) => COMPANIES.find((c) => c.slug === slug)?.name ?? "";

export function DemoTag({ children = "Demo" }: { children?: ReactNode }) {
  return <span className="v2-demo">{children}</span>;
}

export function SampleNote({ children }: { children: ReactNode }) {
  return <p className="v2-sample"><span aria-hidden="true">Sample</span><span>{children}</span></p>;
}

/** Photo with a quiet loading tone and a labeled fallback if the file cannot load. */
export function Photo({ src, alt, eager, className = "", label }: { src: string; alt: string; eager?: boolean; className?: string; label?: string }) {
  const [state, setState] = useState<"loading" | "ok" | "failed">(src ? "loading" : "failed");
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    setState(src ? "loading" : "failed");
    const img = ref.current;
    if (img && img.complete) setState(img.naturalWidth > 0 ? "ok" : "failed");
  }, [src]);
  return (
    <span className={`v2-photo ${className}`} data-state={state}>
      {state !== "failed" && (
        <img ref={ref} src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async"
          onLoad={() => setState("ok")} onError={() => setState("failed")} />
      )}
      {state === "failed" && (
        <span className="v2-photo-fallback" role="img" aria-label={alt}>
          <span>{label || "Photo"}</span>
          <small>Photo unavailable</small>
        </span>
      )}
    </span>
  );
}

export function ProjectCard({ project, variant = "", children }: { project: Project; variant?: string; children?: ReactNode }) {
  const company = project.ownerName ?? companyName(project.companySlug);
  return (
    <article className={`v2-card ${variant}`}>
      <Link to={path(`/projects/${project.slug}`)} className="v2-card-photo" aria-label={`${project.title} ${project.city}`}>
        <Photo src={project.image} alt={project.alt} label={project.material} />
      </Link>
      <div className="v2-card-body">
        <p className="v2-meta">{project.material}<span aria-hidden="true"> / </span>{project.city}{project.samplePhoto && <> <DemoTag>Sample photo</DemoTag></>}</p>
        <h3 className="v2-card-title"><Link to={path(`/projects/${project.slug}`)}>{project.title}</Link></h3>
        <p className="v2-card-sub">{project.scope}.{project.completed ? ` Completed ${project.completed}.` : ""}</p>
        <p className="v2-card-by">By <Link to={path(`/companies/${project.companySlug}`)}>{company}</Link></p>
        {children}
      </div>
    </article>
  );
}

export function Field({ label, error, hint, children, id }: { label: string; error?: string; hint?: string; id: string; children: ReactNode }) {
  return (
    <div className="v2-field" data-invalid={error ? "true" : undefined}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error && <p className="v2-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="v2-error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}

export const describedBy = (id: string, error?: string, hint?: string) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

const TIMINGS = ["As soon as possible", "Within a month", "In one to three months", "Just planning"];

/**
 * Simulated estimate request. Contact details live in this form only: they are
 * never stored, logged or transmitted, and are dropped when it closes.
 */
export function EstimateRequest({ company, scope, area, open, onClose }: { company: string; scope: string; area: string; open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const uid = useId();
  const initial: EstimateValues = { scope, area, timing: "", name: "Jordan Example", email: "jordan@example.com", permission: false };
  const [v, setV] = useState<EstimateValues>(initial);
  const [errors, setErrors] = useState<EstimateErrors>({});
  const [phase, setPhase] = useState<"form" | "sending" | "done">("form");
  const [sent, setSent] = useState<{ area: string; timing: string } | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setV(initial); setErrors({}); setPhase("form"); setSent(null);
      if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", "");
    }
    if (!open && d.open) d.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = <K extends keyof EstimateValues>(k: K, val: EstimateValues[K]) => setV((p) => ({ ...p, [k]: val }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (phase !== "form") return;
    const found = validateEstimate(v);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) { document.getElementById(`${uid}-${first}`)?.focus(); return; }
    setPhase("sending");
    window.setTimeout(() => { setSent({ area: v.area.trim(), timing: v.timing }); setPhase("done"); }, 700);
  };

  const f = (k: keyof EstimateValues) => `${uid}-${k}`;

  return (
    <dialog ref={ref} className="v2-dialog" aria-labelledby={`${uid}-title`} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="v2-dialog-inner">
        <div className="v2-dialog-head">
          <DemoTag>Simulated request</DemoTag>
          <button type="button" className="v2-link" onClick={onClose}>Close</button>
        </div>
        {phase === "done" && sent ? (
          <div role="status">
            <h2 id={`${uid}-title`} className="v2-h3">Your request would go to {company} only.</h2>
            <p className="v2-body">In the live product, {company} would receive this one request for {sent.area}, timing: {sent.timing.toLowerCase()}. No other company would see it.</p>
            <p className="v2-body"><strong>This is a demo, so nothing was sent or saved.</strong> The example contact details were discarded.</p>
            <button type="button" className="v2-btn" onClick={onClose}>Back to the project</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <h2 id={`${uid}-title`} className="v2-h3">Ask {company} for an estimate</h2>
            <p className="v2-body v2-muted">One company, one request. Edit anything below.</p>
            <Field id={f("scope")} label="What you need" error={errors.scope}>
              <textarea id={f("scope")} rows={3} value={v.scope} onChange={(e) => set("scope", e.target.value)}
                aria-invalid={!!errors.scope} aria-describedby={describedBy(f("scope"), errors.scope)} />
            </Field>
            <div className="v2-row">
              <Field id={f("area")} label="Your area" error={errors.area} hint="City or neighborhood. No street address.">
                <input id={f("area")} value={v.area} onChange={(e) => set("area", e.target.value)}
                  aria-invalid={!!errors.area} aria-describedby={describedBy(f("area"), errors.area, "h")} />
              </Field>
              <Field id={f("timing")} label="Timing" error={errors.timing}>
                <select id={f("timing")} value={v.timing} onChange={(e) => set("timing", e.target.value)}
                  aria-invalid={!!errors.timing} aria-describedby={describedBy(f("timing"), errors.timing)}>
                  <option value="">Choose one</option>
                  {TIMINGS.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
            </div>
            <div className="v2-row">
              <Field id={f("name")} label="Name" error={errors.name} hint="Example contact, prefilled for the demo.">
                <input id={f("name")} autoComplete="off" value={v.name} onChange={(e) => set("name", e.target.value)}
                  aria-invalid={!!errors.name} aria-describedby={describedBy(f("name"), errors.name, "h")} />
              </Field>
              <Field id={f("email")} label="Email" error={errors.email}>
                <input id={f("email")} type="email" autoComplete="off" value={v.email} onChange={(e) => set("email", e.target.value)}
                  aria-invalid={!!errors.email} aria-describedby={describedBy(f("email"), errors.email)} />
              </Field>
            </div>
            <div className="v2-field" data-invalid={errors.permission ? "true" : undefined}>
              <label className="v2-check">
                <input id={f("permission")} type="checkbox" checked={v.permission} onChange={(e) => set("permission", e.target.checked)}
                  aria-invalid={!!errors.permission} aria-describedby={errors.permission ? `${f("permission")}-error` : undefined} />
                <span>{company} may contact me about this request. It goes to no one else.</span>
              </label>
              {errors.permission && <p className="v2-error" id={`${f("permission")}-error`} role="alert">{errors.permission}</p>}
            </div>
            <div className="v2-actions">
              <button type="submit" className="v2-btn" disabled={phase === "sending"} aria-busy={phase === "sending"}>
                {phase === "sending" ? "Preparing request" : `Send to ${company}`}
              </button>
              <span className="v2-muted v2-small">Simulated. Nothing is transmitted.</span>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}

/** Mobile feed mockup of the sponsored post, built from the exact entries given. */
export function AdMockup({ company, work, city, scope, photoUrl, to }: { company: string; work: string; city: string; scope: string; photoUrl: string; to: string }) {
  return (
    <figure className="v2-phone">
      <div className="v2-phone-screen">
        <div className="v2-ad-head">
          <span className="v2-ad-avatar" aria-hidden="true">R</span>
          <div>
            <p className="v2-ad-name">REVVIN</p>
            <p className="v2-ad-sponsor">Sponsored. Paid for by {company || "your company"}</p>
          </div>
        </div>
        <p className="v2-ad-text">{scope || "Your short description of the job appears here."}</p>
        <Photo src={photoUrl} alt={work ? `Photo for ${work}` : "Job photo"} eager label="Your photo" className="v2-ad-photo" />
        <div className="v2-ad-foot">
          <div>
            <p className="v2-ad-loc">{city || "City"}, completed by {company || "your company"}</p>
            <p className="v2-ad-title">{work || "Your job headline"}</p>
          </div>
          <Link to={to} className="v2-ad-cta">Learn more</Link>
        </div>
      </div>
      <figcaption>Ad mockup for this demo. Not a live ad.</figcaption>
    </figure>
  );
}

function ScrollTop() {
  const { pathname, search } = useLocation();
  const step = new URLSearchParams(search).get("step");
  useEffect(() => { window.scrollTo(0, 0); }, [pathname, step]);
  return null;
}

export function Shell() {
  const { profile } = useV2();
  return (
    <div className="v2">
      <ScrollTop />
      <a href="#v2-main" className="v2-skip">Skip to content</a>
      <header className="v2-header">
        <div className="v2-wrap v2-header-in">
          <Link to={path()} className="v2-wordmark" aria-label="REVVIN home">REVVIN</Link>
          <DemoTag />
          <nav aria-label="Main" className="v2-nav">
            <NavLink to={path()} end>Browse projects</NavLink>
            <NavLink to={path("/promote")}>For businesses</NavLink>
            {profile && <NavLink to={path(MY_PAGE)}>My page</NavLink>}
          </nav>
        </div>
      </header>
      <main id="v2-main" tabIndex={-1}><Outlet /></main>
      <footer className="v2-footer">
        <div className="v2-wrap v2-footer-in">
          <p className="v2-wordmark">REVVIN</p>
          <p>This is an unpublished product demo. The projects are samples and the companies are fictional. Requests, orders and reports are simulated: nothing is sent, saved or charged.</p>
          <nav aria-label="Footer">
            <Link to={path()}>Browse projects</Link>
            <Link to={path("/promote")}>For businesses</Link>
            {profile && <Link to={path(MY_PAGE)}>My page</Link>}
            <Link to={path("/report")}>Sample report</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
