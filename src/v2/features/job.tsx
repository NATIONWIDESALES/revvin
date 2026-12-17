import { useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { templateWriter } from "../data/adcopy";
import { useAccount, useProjects, useRepo, type Catalog } from "../data/hooks";
import { FormError } from "../data/pro";
import { randomCode } from "../data/repository";
import type { JobInput, Photo as PhotoData, Project } from "../data/types";
import { MAX_JOB_PHOTOS, MAX_PHOTO_BYTES, validateJob, type JobErrors } from "../data/validation";
import { capitalize, formatMonth } from "../lib/format";
import { paths } from "../lib/paths";
import { Button, SelectField, TextAreaField, TextField } from "../ui";
import { AdPreviews, type AdModel } from "./adpreview";

export const EMPTY_JOB: JobInput = { serviceSlug: "", citySlug: "", title: "", done: "", size: "", days: "", stayed: "", photos: [] };

export function adModel(job: JobInput, business: AdModel["business"], catalog: Catalog, completed?: string): AdModel {
  const service = catalog.service(job.serviceSlug);
  const city = catalog.city(job.citySlug);
  const days = /^\d{1,3}$/.test(job.days.trim()) && Number(job.days) > 0 ? Number(job.days) : null;
  const cityLabel = catalog.cityLabel(job.citySlug);
  const copy = templateWriter({ businessName: business.name, title: job.title, singular: service?.singular ?? "", cityName: city?.name ?? "", cityLabel, size: job.size, days: days ?? undefined });
  const now = new Date();
  return {
    copy, photos: job.photos, business, kicker: capitalize(service?.singular ?? "Finished job"), cityLabel,
    completed: formatMonth(completed ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`),
    done: job.done.trim(), stayed: job.stayed.trim(), size: job.size.trim(), days,
  };
}

const ORDER: (keyof JobErrors | "businessName")[] = ["businessName", "serviceSlug", "citySlug", "photos", "title", "done", "size", "days", "stayed"];

interface StudioProps {
  /** "try" is the open preview tool; "new" and "edit" are inside the contractor app. */
  mode: "try" | "new" | "edit";
  catalog: Catalog;
  initial?: JobInput;
  initialName?: string;
  project?: Project;
}

/** The job form with the ad, the story frame and the project page beside it, all redrawn as you type. */
export function JobStudio({ mode, catalog, initial, initialName = "", project }: StudioProps) {
  const repo = useRepo();
  const navigate = useNavigate();
  const { data: account } = useAccount();
  const [job, setJob] = useState<JobInput>(initial ?? EMPTY_JOB);
  const [name, setName] = useState(initialName);
  const [errors, setErrors] = useState<JobErrors & { businessName?: string }>({});
  const [failure, setFailure] = useState("");
  const titleTouched = useRef(Boolean(initial?.title));
  const clientKey = useRef(randomCode(10));
  const formRef = useRef<HTMLFormElement>(null);
  const known = useMemo(() => ({ services: catalog.services.map((s) => s.slug), cities: catalog.cities.map((c) => c.slug) }), [catalog]);

  const trade = catalog.service(job.serviceSlug)?.tradeSlug;
  const { data: samples } = useProjects({ trade, sort: "recent" }, Boolean(trade));
  const sampleSet = useMemo(() => {
    const list = (samples ?? []).filter((p) => p.sample);
    const market = catalog.city(job.citySlug)?.marketSlug;
    const near = (p: Project) => catalog.city(p.citySlug)?.marketSlug === market;
    // Closest match first: same kind of job nearby, then the same kind anywhere, then the same trade.
    const source = list.find((p) => p.serviceSlug === job.serviceSlug && near(p)) ?? list.find((p) => p.serviceSlug === job.serviceSlug) ?? list.find(near) ?? list[0];
    return source ? [source.hero, ...source.details].slice(0, MAX_JOB_PHOTOS) : [];
  }, [samples, job.serviceSlug, job.citySlug, catalog]);

  const business = account ? account.contractor : { name: name.trim(), initials: initialsOf(name), logo: undefined };
  const model = adModel(job, business, catalog, project?.completed);

  const clear = (key: string) => setErrors((e) => { if (!(key in e)) return e; const n = { ...e }; delete n[key as keyof typeof n]; return n; });
  const set = <K extends keyof JobInput>(key: K, value: JobInput[K]) => {
    setJob((j) => {
      const next = { ...j, [key]: value };
      // Until the title is typed, keep suggesting one from the kind of job and the city.
      if ((key === "serviceSlug" || key === "citySlug") && !titleTouched.current) {
        const s = catalog.service(next.serviceSlug), c = catalog.city(next.citySlug);
        next.title = s ? capitalize(`${s.singular}${c ? ` in ${c.name}` : ""}`) : "";
      }
      return next;
    });
    clear(key);
    if (key === "serviceSlug" || key === "citySlug") clear("title");
  };

  const addFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    if (list.some((f) => !f.type.startsWith("image/"))) return setErrors((e) => ({ ...e, photos: "Photos must be image files." }));
    if (list.some((f) => f.size > MAX_PHOTO_BYTES)) return setErrors((e) => ({ ...e, photos: "Each photo must be under 10 MB." }));
    if (job.photos.length + list.length > MAX_JOB_PHOTOS) return setErrors((e) => ({ ...e, photos: `Use up to ${MAX_JOB_PHOTOS} photos.` }));
    // Photos stay in this browser tab as local previews. They are not uploaded.
    set("photos", [...job.photos, ...list.map((f): PhotoData => ({ src: URL.createObjectURL(f), alt: "", own: true }))]);
  };
  const removePhoto = (index: number) => {
    const photo = job.photos[index];
    if (photo.own && photo.src.startsWith("blob:") && !project) URL.revokeObjectURL(photo.src);
    set("photos", job.photos.filter((_, i) => i !== index));
  };

  const save = useMutation({
    mutationFn: async (intent: "boost" | "page") => {
      if (!account) {
        await repo.saveDraft({ businessName: name.trim(), job, intent });
        return { to: paths.prosStart() };
      }
      // Boosting does not put a job on the page by itself: paying does. An edited job keeps where it was.
      const visibility = intent === "page" ? "page" : project?.visibility ?? "draft";
      const saved = await repo.saveOwnProject(job, project ? { id: project.id, visibility } : { clientKey: clientKey.current, visibility });
      return { to: intent === "boost" ? paths.proBoost(saved.id) : paths.pro() };
    },
    onSuccess: ({ to }) => navigate(to),
    onError: (error) => { if (error instanceof FormError) setErrors(error.errors as JobErrors); else setFailure(error instanceof Error ? error.message : "That could not be saved. Try again."); },
  });

  const submit = (intent: "boost" | "page") => (event?: FormEvent) => {
    event?.preventDefault();
    if (save.isPending) return;
    setFailure("");
    const found: typeof errors = validateJob(job, known);
    if (!account && name.trim().length < 2) found.businessName = "Enter your business name.";
    setErrors(found);
    if (Object.keys(found).length) {
      const first = ORDER.find((k) => found[k]);
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    save.mutate(intent);
  };

  const count = Object.keys(errors).length;
  return (
    <div className="r2-studio">
      <form ref={formRef} className="r2-form r2-studio-form" onSubmit={submit("boost")} noValidate>
        {count > 0 && <p className="r2-notice r2-notice-error" role="alert">{count === 1 ? "One thing needs fixing below." : `${count} things need fixing below.`}</p>}
        {failure && <p className="r2-notice r2-notice-error" role="alert">{failure}</p>}

        <fieldset className="r2-fieldset r2-step">
          <legend>{mode === "try" ? "1. Your business and the job" : "1. The job"}</legend>
          {!account && <TextField label="Business name" name="businessName" autoComplete="organization" value={name} onChange={(v) => { setName(v); clear("businessName"); }} error={errors.businessName} maxLength={60} />}
          <SelectField label="Kind of job" name="serviceSlug" value={job.serviceSlug} onChange={(v) => set("serviceSlug", v)} error={errors.serviceSlug}>
            <option value="">Choose the kind of job</option>
            {catalog.trades.map((t) => (
              <optgroup key={t.slug} label={t.name}>
                {catalog.services.filter((s) => s.tradeSlug === t.slug).map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
              </optgroup>
            ))}
          </SelectField>
          <SelectField label="City" name="citySlug" value={job.citySlug} onChange={(v) => set("citySlug", v)} error={errors.citySlug} hint="The city is shown. A street address never is.">
            <option value="">Choose the city</option>
            {catalog.markets.map((m) => (
              <optgroup key={m.slug} label={m.name}>
                {catalog.cities.filter((c) => c.marketSlug === m.slug).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </optgroup>
            ))}
          </SelectField>
        </fieldset>

        <fieldset className="r2-fieldset r2-step">
          <legend>2. Photos of the finished job</legend>
          <div className="r2-field">
            <label className="r2-label" htmlFor="r2-job-photos">Add 1 to {MAX_JOB_PHOTOS} photos</label>
            <input id="r2-job-photos" name="photos" className="r2-control" type="file" accept="image/*" multiple disabled={job.photos.length >= MAX_JOB_PHOTOS}
              onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} aria-describedby="r2-job-photos-hint" aria-invalid={errors.photos ? true : undefined} />
            <p className="r2-hint" id="r2-job-photos-hint">The first photo is the big one. In this preview photos stay on your device and are not uploaded.</p>
            {errors.photos && <p className="r2-error">{errors.photos}</p>}
          </div>
          <div>
            <Button variant="secondary" size="sm" disabled={!sampleSet.length} onClick={() => set("photos", sampleSet)}>Use sample photos instead</Button>
            {!trade && <p className="r2-hint" style={{ marginTop: 6 }}>Choose the kind of job first to get matching sample photos.</p>}
          </div>
          {job.photos.length > 0 && (
            <ul className="r2-thumbs" aria-label="Photos in this job">
              {job.photos.map((p, i) => (
                <li key={p.src + i}>
                  <img src={p.src} alt={p.own ? `Your photo ${i + 1}` : `Sample photo ${i + 1}`} />
                  <button type="button" onClick={() => removePhoto(i)} aria-label={`Remove photo ${i + 1}`}><span>Remove</span></button>
                </li>
              ))}
            </ul>
          )}
        </fieldset>

        <fieldset className="r2-fieldset r2-step">
          <legend>3. A few facts</legend>
          <TextField label="Job title" name="title" value={job.title} onChange={(v) => { titleTouched.current = true; set("title", v); }} error={errors.title} maxLength={80} hint="Short and plain, like you would say it to a neighbour." />
          <TextAreaField label="What was done" name="done" value={job.done} onChange={(v) => set("done", v)} error={errors.done} maxLength={600} />
          <div className="r2-form-row">
            <TextField label="Size" optional name="size" value={job.size} onChange={(v) => set("size", v)} error={errors.size} maxLength={40} placeholder="420 sq ft" />
            <TextField label="Days on site" name="days" inputMode="numeric" value={job.days} onChange={(v) => set("days", v)} error={errors.days} maxLength={3} />
          </div>
          <TextAreaField label="What stayed" optional name="stayed" value={job.stayed} onChange={(v) => set("stayed", v)} error={errors.stayed} maxLength={300} hint="What you kept or worked around: a tree, the old steps, the gutters." />
        </fieldset>

        <div className="r2-studio-actions">
          <Button type="submit" block disabled={save.isPending}>Boost this job</Button>
          <Button variant="secondary" block disabled={save.isPending} onClick={() => submit("page")()}>Save it to my free page</Button>
          <p className="r2-hint">{account ? "Boosting shows the price and both previews again before anything is paid." : "Either one sets up your free page first. It takes a minute, and no card is asked for."}</p>
        </div>
      </form>

      <section className="r2-studio-preview" aria-labelledby="r2-preview-title">
        <div className="r2-studio-head">
          <h2 className="r2-h3" id="r2-preview-title">Your job as an ad</h2>
          <p className="r2-small r2-muted">A preview. Nothing is published. The wording is drafted from your facts and changes as you type.</p>
        </div>
        <AdPreviews model={model} />
      </section>
    </div>
  );
}

function initialsOf(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "YB";
}
