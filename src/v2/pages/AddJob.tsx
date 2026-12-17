import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { MATERIALS, METRO_CITIES, PROJECTS, SCOPES } from "../data";
import { EMPTY_PAGE_JOB, type PageJobErrors, type PageJobInput, validatePageJob } from "../logic";
import { useV2 } from "../state";
import { DemoTag, Field, MY_PAGE, Photo, describedBy, path } from "../ui";

const SAMPLES = PROJECTS.map((p) => ({ url: p.image, label: `${p.material}, ${p.city}` }));

/** Adds finished work to the visitor's own free page. No ad, order or approval of an ad is involved. */
export default function AddJob() {
  const { profile, addJob } = useV2();
  const navigate = useNavigate();
  const [form, setForm] = useState<PageJobInput>({ ...EMPTY_PAGE_JOB, city: profile?.city ?? "" });
  const [rights, setRights] = useState(false);
  const [homeowner, setHomeowner] = useState(false);
  const [errors, setErrors] = useState<PageJobErrors>({});
  const [photoError, setPhotoError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const pending = useRef("");
  const lock = useRef(false);
  // A local photo that never made it onto the page is released on leaving.
  useEffect(() => () => { if (pending.current) URL.revokeObjectURL(pending.current); }, []);

  if (!profile) return <Navigate to={path("/promote/profile")} replace />;

  const set = <K extends keyof PageJobInput>(k: K, v: PageJobInput[K]) => {
    setForm((p) => ({ ...p, [k]: v }));
    // A message about a field goes away as soon as that field is corrected.
    setErrors((e) => (e[k as keyof PageJobErrors] ? { ...e, [k]: undefined } : e));
  };
  const dropPending = () => { if (pending.current) { URL.revokeObjectURL(pending.current); pending.current = ""; } };

  const pickPhoto = (file: File | undefined) => {
    setPhotoError("");
    if (!file) return;
    if (!file.type.startsWith("image/")) { setPhotoError("Choose an image file, such as a JPG or PNG."); return; }
    if (file.size > 20 * 1024 * 1024) { setPhotoError("That photo is over 20 MB. Choose a smaller one."); return; }
    dropPending();
    const url = URL.createObjectURL(file);
    pending.current = url;
    setForm((p) => ({ ...p, photoUrl: url, photoLabel: file.name, samplePhoto: false }));
    setErrors((e) => ({ ...e, photo: undefined }));
  };

  const pickSample = (s: { url: string; label: string }) => {
    setPhotoError("");
    dropPending();
    if (fileRef.current) fileRef.current.value = "";
    setForm((p) => ({ ...p, photoUrl: s.url, photoLabel: `Sample photo: ${s.label}`, samplePhoto: true }));
    setErrors((e) => ({ ...e, photo: undefined }));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (lock.current) return;
    const found = validatePageJob(form, { rights, homeowner });
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) { document.getElementById(`v2-j-${first}`)?.focus(); return; }
    lock.current = true;
    const res = addJob(form);
    // The page now owns the photo, unless this job was already there.
    if (!res.duplicate && pending.current === form.photoUrl) pending.current = "";
    navigate(path(MY_PAGE), { replace: true });
  };

  const pErr = errors.photo || photoError;

  return (
    <section className="v2-wrap v2-flow v2-narrow">
      <p className="v2-back"><Link to={path(MY_PAGE)}><span aria-hidden="true">←</span> My page</Link></p>
      <p className="v2-eyebrow">Free business page <DemoTag>Preview only</DemoTag></p>
      <h1 className="v2-display v2-display-sm">Add a finished job.</h1>
      <p className="v2-lede">It goes on your page and into local browsing. No ad and no cost. In this demo it stays in this browser tab.</p>
      <form onSubmit={submit} noValidate className="v2-form">
        <p className="v2-adding"><span className="v2-label">Adding to</span><strong>{profile.name}</strong><span className="v2-muted">{profile.city}</span></p>

        <div className="v2-field" data-invalid={pErr ? "true" : undefined}>
          <label htmlFor="v2-j-photo">Photo of the finished job</label>
          <div className="v2-upload">
            {form.photoUrl && <Photo src={form.photoUrl} alt="Selected job photo" eager label={form.samplePhoto ? "Sample photo" : "Your photo"} />}
            <div>
              <input ref={fileRef} id="v2-j-photo" type="file" accept="image/*" onChange={(e) => pickPhoto(e.target.files?.[0])}
                aria-invalid={!!pErr} aria-describedby={pErr ? "v2-j-photo-error" : "v2-j-photo-hint"} />
              {form.photoLabel && <p className="v2-small">Selected: {form.photoLabel}</p>}
              <p className="v2-hint" id="v2-j-photo-hint">Stays on this device. It is not uploaded.</p>
              {pErr && <p className="v2-error" id="v2-j-photo-error" role="alert">{pErr}</p>}
            </div>
          </div>
          <p className="v2-small v2-muted">No photo handy? Pick a sample. It will be labeled as a sample photo on your page.</p>
          <div className="v2-samples" role="group" aria-label="Sample photos">
            {SAMPLES.map((s) => (
              <button key={s.url} type="button" aria-pressed={form.samplePhoto && form.photoUrl === s.url} aria-label={`Sample photo: ${s.label}`} onClick={() => pickSample(s)}>
                <Photo src={s.url} alt="" label="Sample" />
              </button>
            ))}
          </div>
        </div>

        <Field id="v2-j-title" label="Job title" error={errors.title} hint="A few words. This is the headline on your page.">
          <input id="v2-j-title" maxLength={60} placeholder="Tile roof, new underlayment" value={form.title} onChange={(e) => set("title", e.target.value)}
            aria-invalid={!!errors.title} aria-describedby={describedBy("v2-j-title", errors.title, "h")} />
        </Field>
        <div className="v2-row">
          <Field id="v2-j-materialKey" label="Roof type" error={errors.materialKey}>
            <select id="v2-j-materialKey" value={form.materialKey} onChange={(e) => set("materialKey", e.target.value as PageJobInput["materialKey"])}
              aria-invalid={!!errors.materialKey} aria-describedby={describedBy("v2-j-materialKey", errors.materialKey)}>
              <option value="">Choose one</option>
              {MATERIALS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
          </Field>
          <Field id="v2-j-scopeKey" label="Type of work" error={errors.scopeKey}>
            <select id="v2-j-scopeKey" value={form.scopeKey} onChange={(e) => set("scopeKey", e.target.value as PageJobInput["scopeKey"])}
              aria-invalid={!!errors.scopeKey} aria-describedby={describedBy("v2-j-scopeKey", errors.scopeKey)}>
              <option value="">Choose one</option>
              {SCOPES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </Field>
        </div>
        <Field id="v2-j-city" label="City" error={errors.city} hint="City only. The homeowner's address is never asked for or shown.">
          <select id="v2-j-city" value={form.city} onChange={(e) => set("city", e.target.value)}
            aria-invalid={!!errors.city} aria-describedby={describedBy("v2-j-city", errors.city, "h")}>
            <option value="">Choose one</option>
            {METRO_CITIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field id="v2-j-description" label="Scope" error={errors.description} hint="One or two sentences on what was done.">
          <textarea id="v2-j-description" rows={3} maxLength={240} value={form.description} onChange={(e) => set("description", e.target.value)}
            aria-invalid={!!errors.description} aria-describedby={describedBy("v2-j-description", errors.description, "h")} />
        </Field>

        <fieldset className="v2-approvals">
          <legend className="v2-h3">Permissions</legend>
          <label className="v2-check">
            <input id="v2-j-rights" type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} aria-invalid={!!errors.rights} />
            <span>I am authorized to show this job for {profile.name}, and we have the right to use this photo.</span>
          </label>
          {errors.rights && <p className="v2-error" role="alert">{errors.rights}</p>}
          <label className="v2-check">
            <input id="v2-j-homeowner" type="checkbox" checked={homeowner} onChange={(e) => setHomeowner(e.target.checked)} aria-invalid={!!errors.homeowner} />
            <span>The homeowner agreed to this job being shown. No exact address or identifying detail is included.</span>
          </label>
          {errors.homeowner && <p className="v2-error" role="alert">{errors.homeowner}</p>}
        </fieldset>

        <div className="v2-actions">
          <button type="submit" className="v2-btn">Add to my page · Free</button>
          <Link to={path(MY_PAGE)} className="v2-link">Cancel</Link>
        </div>
        <p className="v2-small v2-muted">Free. No ad is created and nothing is charged, uploaded or published.</p>
      </form>
    </section>
  );
}
