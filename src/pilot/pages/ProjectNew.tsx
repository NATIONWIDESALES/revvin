import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { paths } from "../config";
import { ILLUSTRATION, MARKETS, TRADES } from "../data/catalog";
import { useAccount, useDraft, useOffer, usePhotoUrl, useRepo, useSaveDraft, useTrack } from "../data/hooks";
import { adFromDraft, missingDetails, pageFromDraft } from "../data/model";
import { ACCEPT_ATTR, PhotoError, processPhoto } from "../data/photo";
import { emptyDraft } from "../data/repository";
import type { DraftErrors, ProjectDraft } from "../data/types";
import { asksMaterials, currentMonth, isPaidEligible, isValidDraft, validateDraft } from "../data/validation";
import { ExitReason, OfferBox, Photo, ProjectPageView, SelectField, SponsoredAd, TextArea, TextField, usePageTitle } from "../ui";

function PhotoInput({ label, hint, optional, photoId, error, onChange }: { label: string; hint: string; optional?: boolean; photoId: string | null; error?: string; onChange: (id: string | null, originalId: string | null) => void }) {
  const repo = useRepo();
  const url = usePhotoUrl(photoId);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const id = `pl-photo-${optional ? "before" : "main"}`;
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setProblem(""); setBusy(true);
    try {
      const blob = await processPhoto(file);
      const next = await repo.putPhoto(blob);
      // The untouched file stays in this browser until the owner saves the project.
      const original = await repo.putPhoto(file);
      if (photoId) await repo.deletePhoto(photoId);
      onChange(next, original);
    } catch (err) {
      setProblem(err instanceof PhotoError ? err.message : "That photo could not be added. Try another one.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  const remove = async () => { if (photoId) await repo.deletePhoto(photoId); onChange(null, null); setProblem(""); };
  const shown = problem || error;
  return (
    <div className="pl-field">
      <label htmlFor={id}>{label}{optional && <span className="pl-opt"> (optional)</span>}</label>
      <p className="pl-hint" id={`${id}-hint`}>{hint}</p>
      <div className="pl-drop">
        {photoId && <Photo src={url} alt={`${label}, as it will be shown`} />}
        <input ref={input} id={id} type="file" accept={ACCEPT_ATTR} onChange={(e) => void pick(e.target.files?.[0])} aria-describedby={`${id}-hint${shown ? ` ${id}-error` : ""}`} aria-invalid={shown ? true : undefined} disabled={busy} />
        {busy && <p className="pl-hint" role="status">Preparing the photo...</p>}
        {photoId && !busy && <div><button type="button" className="pl-linkbtn" onClick={() => void remove()}>Remove this photo</button></div>}
      </div>
      {shown && <p className="pl-error" id={`${id}-error`} role="alert">{shown}</p>}
    </div>
  );
}

/** The two-part private preview. Everything shown comes from the draft. */
export function ProjectPreview({ draft, onEdit }: { draft: ProjectDraft; onEdit?: () => void }) {
  const [tab, setTab] = useState<"page" | "ad">("page");
  const photoUrl = usePhotoUrl(draft.photoId);
  const beforeUrl = usePhotoUrl(draft.beforeId);
  const offer = useOffer();
  const page = pageFromDraft(draft, photoUrl, beforeUrl);
  const ad = adFromDraft(draft);
  const eligible = isPaidEligible(draft);
  const missing = draft.sample ? [] : missingDetails(draft);
  const sample = Boolean(draft.sample);
  const track = useTrack();
  // "See the job" in the private preview shows the page the ad would open: the other half of this screen.
  const seeJob = () => { setTab("page"); window.setTimeout(() => { const el = document.getElementById("pl-panel-page"); el?.scrollIntoView?.({ block: "start" }); el?.focus(); }, 0); };
  useEffect(() => { if (!sample) track.business("preview_viewed"); }, [sample]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="pl-section" style={{ paddingBottom: 0 }}>
      <div className="pl-wrap">
        <div className="pl-stack" style={{ marginBottom: 24 }}>
          <p className="pl-kicker">{sample ? "Illustration" : "Private preview"}</p>
          <h1 className="pl-h1">{sample ? "A sample project" : "Here is your project"}</h1>
          <p className="pl-lede">{sample ? "This is an illustration to show the format. It is not a completed job and the business is not real." : "Only you can see this. Nothing is saved to REVVIN or shown to anyone until you choose."}</p>
          {onEdit && <p><button type="button" className="pl-link" onClick={onEdit}>Edit project</button></p>}
        </div>

        <div className="pl-tabs" role="tablist" aria-label="Preview">
          <button type="button" role="tab" id="pl-tab-page" aria-selected={tab === "page"} aria-controls="pl-panel-page" className="pl-tab" onClick={() => setTab("page")}>Project page</button>
          <button type="button" role="tab" id="pl-tab-ad" aria-selected={tab === "ad"} aria-controls="pl-panel-ad" className="pl-tab" onClick={() => setTab("ad")}>Ad preview</button>
        </div>

        <div className="pl-preview" data-tab={tab}>
          <section data-panel="page" id="pl-panel-page" aria-labelledby="pl-h-page" tabIndex={-1}>
            <h2 className="pl-panel-title" id="pl-h-page">Project page</h2>
            <div className="pl-sheet"><ProjectPageView model={page} heading="h3" /></div>
            {missing.length > 0 && (
              <p className="pl-note" style={{ marginTop: 16 }}>Not on the page yet: {missing.join(", ")}. We only show what you tell us. {onEdit && <button type="button" className="pl-linkbtn" onClick={onEdit}>Add details</button>}</p>
            )}
          </section>

          <section data-panel="ad" id="pl-panel-ad" aria-labelledby="pl-h-ad" className="pl-stack-lg">
            <h2 className="pl-panel-title" id="pl-h-ad">Ad preview</h2>
            <div className="pl-stack">
              <SponsoredAd ad={ad} photo={page.photo} badge={page.badge} open={{ onClick: seeJob }} destination={<>Opens this project page and nothing else. Its address will end in <span className="pl-mono">{ad.destination}</span> and is set when the project is saved.</>} />
              <p className="pl-small pl-muted">The setup is a simulation until REVVIN confirms it.</p>
            </div>

            <div className="pl-request" aria-label="Request form preview">
              <h3 className="pl-h3">Ask {page.business} about this job</h3>
              <input className="pl-input" disabled aria-label="Name" placeholder="Name" />
              <input className="pl-input" disabled aria-label="Phone or email" placeholder="Phone or email" />
              <textarea className="pl-textarea" disabled aria-label="What do you need" placeholder="What do you need?" style={{ minHeight: 72 }} />
              <p className="pl-small pl-muted">Preview of the request form. It belongs to this project only, and requests go to {page.business} and no one else.</p>
            </div>

            {eligible && offer && (
              <div className="pl-stack">
                <OfferBox offer={offer} />
                <p className="pl-small pl-muted">Shown to homeowners in the Phoenix area. We do not promise a fixed radius.</p>
              </div>
            )}
            {!eligible && <p className="pl-note">Paid promotion is open for Phoenix-area roofing first. This is how an ad for this job could look later. Your free project page works today.</p>}
          </section>
        </div>
      </div>

      <div className="pl-after">
        <div className="pl-wrap">
          {sample ? (
            <p className="pl-actions"><Link to={paths.newProject("phoenix-roofing")} className="pl-btn pl-btn-primary">Preview my project</Link></p>
          ) : (
            <p className="pl-actions">
              {eligible && <Link to={paths.claim("review")} className="pl-btn pl-btn-primary">Review promotion</Link>}
              <Link to={paths.claim("save")} className={`pl-btn ${eligible ? "pl-btn-quiet" : "pl-btn-primary"}`}>Save free project</Link>
            </p>
          )}
          {!sample && <div style={{ marginTop: 20, maxWidth: 560 }}><ExitReason /></div>}
        </div>
      </div>
    </section>
  );
}

/** One tap from the roofer page. The illustration is never stored and cannot be saved. */
export function SampleProject() {
  usePageTitle("A sample project");
  return <ProjectPreview draft={{ ...ILLUSTRATION, id: "illustration", updatedAt: "" }} />;
}

const FIELD_ORDER: (keyof DraftErrors)[] = ["photo", "businessName", "trade", "metro", "area", "projectType", "problem", "work", "kept", "durationDays", "completed", "materials", "postal"];

export default function ProjectNew() {
  const [params, setParams] = useSearchParams();
  const { data: stored, isLoading } = useDraft();
  const { data: account, isLoading: accountLoading } = useAccount();
  const save = useSaveDraft();
  const [draft, setDraft] = useState<ProjectDraft | null>(null);
  const [errors, setErrors] = useState<DraftErrors>({});
  const dirty = useRef(false);
  const latest = useRef<ProjectDraft | null>(null);
  latest.current = draft;
  const summary = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const track = useTrack();
  const preset = params.get("for") === "phoenix-roofing";
  const wantsPreview = params.get("step") === "preview";

  // Restore what was typed before, or start a short empty form.
  useEffect(() => {
    if (draft || isLoading || accountLoading) return;
    setDraft(stored ?? emptyDraft({ ...(preset ? { trade: "roofing", metro: "greater-phoenix" } : {}), businessName: account?.businessName ?? "" }));
  }, [draft, isLoading, accountLoading, stored, preset, account]);

  // Keep entries as they are typed, so Back and a reload lose nothing.
  useEffect(() => {
    if (!draft || !dirty.current) return;
    const timer = window.setTimeout(() => { dirty.current = false; void save(draft); }, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);
  useEffect(() => () => { if (dirty.current && latest.current) void save(latest.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const valid = isValidDraft(draft);
  const step = wantsPreview && valid ? "preview" : "form";
  useEffect(() => {
    if (draft && wantsPreview && !valid) setParams((prev) => { const next = new URLSearchParams(prev); next.delete("step"); return next; }, { replace: true });
  }, [draft, wantsPreview, valid, setParams]);
  usePageTitle(step === "preview" ? "Your private preview" : "Preview my project");

  if (!draft) return <div className="pl-section" aria-busy="true" style={{ minHeight: "60vh" }} />;

  const update = (patch: Partial<ProjectDraft>) => {
    if (!started.current) { started.current = true; track.business("draft_started"); }
    if (patch.photoId) track.business("usable_photo");
    dirty.current = true;
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
    setErrors((prev) => { const next = { ...prev }; for (const k of Object.keys(patch)) delete next[(k === "photoId" ? "photo" : k) as keyof DraftErrors]; return next; });
  };
  const field = (key: "businessName" | "area" | "projectType" | "problem" | "work" | "kept" | "durationDays" | "completed" | "materials" | "trade" | "metro") => ({ value: draft[key] as string, onChange: (v: string) => update({ [key]: v }), error: errors[key] });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) { window.setTimeout(() => summary.current?.focus(), 0); return; }
    dirty.current = false;
    await save(draft);
    setParams((prev) => { const next = new URLSearchParams(prev); next.set("step", "preview"); return next; });
  };
  const edit = () => setParams((prev) => { const next = new URLSearchParams(prev); next.delete("step"); return next; });

  if (step === "preview") return <ProjectPreview draft={draft} onEdit={edit} />;

  const errorCount = FIELD_ORDER.filter((k) => errors[k]).length;
  const moreOpen = Boolean(draft.kept || draft.durationDays || draft.completed || draft.materials || draft.postal || errors.postal || errors.kept || errors.durationDays || errors.completed || errors.materials);
  return (
    <section className="pl-section">
      <div className="pl-wrap pl-narrow">
        <div className="pl-stack" style={{ marginBottom: 32 }}>
          <h1 className="pl-h1">Preview my project</h1>
          <p className="pl-lede">One photo and a few lines. No sign-in. Your entries stay in this browser until you choose to save.</p>
          <p className="pl-tryline">No photo to hand? <Link to={paths.sample()} className="pl-link">Open the labelled sample</Link> <span className="pl-muted">It is an illustration. It is never saved, and what you typed here is kept.</span></p>
        </div>
        <form className="pl-form" onSubmit={submit} noValidate>
          {errorCount > 0 && (
            <div className="pl-note" ref={summary} tabIndex={-1} role="alert">
              {errorCount === 1 ? "One thing is needed before the preview:" : `${errorCount} things are needed before the preview:`}
              <ul className="pl-ticks" style={{ marginTop: 8 }}>{FIELD_ORDER.filter((k) => errors[k]).map((k) => <li key={k}>{errors[k]}</li>)}</ul>
            </div>
          )}
          <PhotoInput label="Photo of the finished job" hint="JPEG, PNG or WebP. We resize it and remove location and camera details." photoId={draft.photoId} error={errors.photo} onChange={(id, orig) => update({ photoId: id, photoOrigId: orig })} />
          <TextField label="Business name" autoComplete="organization" maxLength={80} {...field("businessName")} />
          <div className="pl-row">
            <SelectField label="Trade" {...field("trade")}>
              <option value="">Choose a trade</option>
              {TRADES.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
            </SelectField>
            <SelectField label="Region" {...field("metro")}>
              <option value="">Choose a region</option>
              {MARKETS.map((m) => <option key={m.slug} value={m.slug}>{m.name}</option>)}
              <option value="other">Somewhere else</option>
            </SelectField>
          </div>
          <TextField label="Neighbourhood or part of town" hint="For example, North Phoenix. No street address." maxLength={60} {...field("area")} />
          <TextField label="What kind of job was it?" hint="A few words, such as tile roof underlayment replacement." maxLength={80} {...field("projectType")} />
          <TextArea label="What was wrong?" optional maxLength={700} rows={3} {...field("problem")} />
          <TextArea label="What did you do?" hint="A sentence or two is enough." maxLength={700} rows={4} {...field("work")} />

          <details className="pl-more" open={moreOpen || undefined}>
            <summary>More details (optional)</summary>
            <div className="pl-more-body">
              <TextArea label="What did you keep?" optional hint="Anything left in place or reused." maxLength={700} rows={2} {...field("kept")} />
              <div className="pl-row">
                <TextField label="Days on site" optional inputMode="numeric" maxLength={3} {...field("durationDays")} />
                <TextField label="Month completed" optional type="month" max={currentMonth()} {...field("completed")} />
              </div>
              {asksMaterials(draft.trade) && <TextArea label="Main materials" optional hint="Separate them with commas." maxLength={700} rows={2} {...field("materials")} />}
              <PhotoInput label="Before photo" optional hint="Only if you have one of the same job." photoId={draft.beforeId} onChange={(id, orig) => update({ beforeId: id, beforeOrigId: orig })} />
              <TextField label="ZIP or postal code of the job" optional hint="Used only to check the area. It is never shown." maxLength={10} autoComplete="off" error={errors.postal} value={draft.postal ?? ""} onChange={(v) => update({ postal: v })} />
            </div>
          </details>

          <p className="pl-actions"><button type="submit" className="pl-btn pl-btn-primary">Preview my project</button></p>
          <p className="pl-small pl-muted">Nothing is published. You see the page and the ad first.</p>
        </form>
      </div>
    </section>
  );
}
