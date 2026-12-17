import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { ACTIVE_DAYS, MEDIA, PRICE, SERVICE } from "../../config";
import { FEATURED, METRO_CITIES } from "../data";
import { type Draft, type DraftErrors, EMPTY_DRAFT, approvalsValid, draftHash, usd, validateDraft } from "../logic";
import { useV2 } from "../state";
import { ADD_JOB, AdMockup, DemoTag, Field, MY_PAGE, Photo, SampleNote, companyName, describedBy, path } from "../ui";

const EXAMPLE: Draft = {
  source: "example",
  company: companyName(FEATURED.companySlug),
  work: FEATURED.title,
  city: FEATURED.city,
  scope: FEATURED.summary,
  photoUrl: FEATURED.image,
  photoLabel: "Example photo",
};

const STEPS = [["job", "Your job"], ["preview", "Preview"], ["confirm", "Confirm"]] as const;

function Steps({ current }: { current: string }) {
  const at = STEPS.findIndex(([k]) => k === current);
  return (
    <ol className="v2-steps" aria-label="Progress">
      {STEPS.map(([k, label], i) => (
        <li key={k} aria-current={k === current ? "step" : undefined} data-done={i < at || current === "done" ? "true" : undefined}>
          <span>{i + 1}</span>{label}
        </li>
      ))}
    </ol>
  );
}

export default function Promote() {
  const [params, setParams] = useSearchParams();
  const step = params.get("step") || "";
  const store = useV2();
  const go = (next: string) => setParams(next ? { step: next } : {});

  if ((step === "preview" || step === "confirm") && !store.draft) return <Navigate to={path("/promote?step=job")} replace />;
  if (step === "confirm" && !approvalsValid(store.approvals, store.draft)) return <Navigate to={path("/promote?step=preview")} replace />;
  if (step === "done" && !store.lastOrder) return <Navigate to={path("/promote")} replace />;

  if (step === "job") return <Frame step={step} title="Start with one finished job."><JobStep go={go} /></Frame>;
  if (step === "preview") return <Frame step={step} title="Here is your ad."><PreviewStep go={go} /></Frame>;
  if (step === "confirm") return <Frame step={step} title="Confirm the order."><ConfirmStep go={go} /></Frame>;
  if (step === "done") return <Frame step={step} title="Simulated order placed."><DoneStep go={go} /></Frame>;
  return <Intro go={go} />;
}

function Frame({ step, title, children }: { step: string; title: string; children: React.ReactNode }) {
  return (
    <section className="v2-wrap v2-flow">
      <div className="v2-flow-head">
        <p className="v2-back"><Link to={path("/promote")}><span aria-hidden="true">←</span> Project Boost</Link></p>
        <Steps current={step} />
      </div>
      <h1 className="v2-display v2-display-sm">{title}</h1>
      {children}
    </section>
  );
}

function Intro({ go }: { go: (s: string) => void }) {
  const { profile } = useV2();
  return (
    <>
      <section className="v2-promo">
        <div className="v2-wrap v2-promo-in">
          <div>
            <p className="v2-eyebrow">For roofing businesses</p>
            <h1 className="v2-display">Turn your last job into a local ad.</h1>
            <p className="v2-lede">Pick one finished roof. Homeowners near it see the work, your name, and one way to ask you for an estimate.</p>
            <p className="v2-price"><span>{usd(PRICE)}</span> once. {ACTIVE_DAYS} active days. No renewal.</p>
            <div className="v2-actions">
              <button type="button" className="v2-btn v2-btn-citron" onClick={() => go("job")}>Preview my ad</button>
              <span className="v2-small">No signup needed to preview.</span>
            </div>
          </div>
          <div className="v2-promo-sample">
            <AdMockup company={EXAMPLE.company} work={EXAMPLE.work} city={EXAMPLE.city} scope={EXAMPLE.scope} photoUrl={EXAMPLE.photoUrl}
              to={path(`/projects/${FEATURED.slug}?sponsored=1`)} />
            <p className="v2-small">Sample ad for a fictional company.</p>
          </div>
        </div>
      </section>

      <section className="v2-wrap v2-section" aria-labelledby="v2-plans">
        <h2 id="v2-plans" className="v2-h2">Two things. One of them is free.</h2>
        <div className="v2-plans">
          <div className="v2-plan">
            <p className="v2-label">Free business page</p>
            <p className="v2-plan-price">$0</p>
            <ul className="v2-list">
              <li>Your own page with service area, services and finished projects</li>
              <li>Add finished jobs yourself, with no ad needed</li>
              <li>Projects appear in local browsing and search</li>
              <li>Estimate requests go to you only</li>
              <li>No ads, no time limit</li>
            </ul>
            {profile
              ? <Link to={path(MY_PAGE)} className="v2-btn v2-btn-ghost">Go to my page</Link>
              : <Link to={path("/promote/profile")} className="v2-btn v2-btn-ghost">Create a free business page</Link>}
          </div>
          <div className="v2-plan v2-plan-boost">
            <p className="v2-label">Project Boost</p>
            <p className="v2-plan-price">US{usd(PRICE)} <small>once</small></p>
            <ul className="v2-list">
              <li>One project shown as a REVVIN Sponsored ad near where the work was done</li>
              <li>{ACTIVE_DAYS} active days, starting after the ad is approved</li>
              <li>{usd(MEDIA)} goes to media, {usd(SERVICE)} is the service fee</li>
              <li>Any unused media is refunded</li>
              <li>No renewal. It ends on its own.</li>
              <li>No guaranteed jobs and no guaranteed radius</li>
            </ul>
            <button type="button" className="v2-btn" onClick={() => go("job")}>Preview my ad</button>
          </div>
        </div>
      </section>

      <section className="v2-wrap v2-section v2-howto" aria-labelledby="v2-how">
        <h2 id="v2-how" className="v2-h2">What you get back</h2>
        <div>
          <p className="v2-body">Every Project Boost ends with a plain statement: what was spent, how many people saw the ad, and how many valid estimate requests came in. Duplicates and requests from outside your area are counted separately.</p>
          <p><Link to={path("/report")} className="v2-btn v2-btn-ghost">See an example campaign report</Link></p>
        </div>
      </section>
    </>
  );
}

function JobStep({ go }: { go: (s: string) => void }) {
  const { draft, profile, saveDraft, startAnother } = useV2();
  const [form, setForm] = useState<Draft>(draft ?? { ...EMPTY_DRAFT, company: profile?.name ?? "" });
  const [errors, setErrors] = useState<DraftErrors>({});
  const [photoError, setPhotoError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const pending = useRef<string>("");
  // A photo picked but never saved is released when leaving the step.
  useEffect(() => () => { if (pending.current) URL.revokeObjectURL(pending.current); }, []);

  const set = (k: keyof Draft, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const useExample = () => { saveDraft(EXAMPLE); go("preview"); };

  const pickPhoto = (file: File | undefined) => {
    setPhotoError("");
    if (!file) return;
    if (!file.type.startsWith("image/")) { setPhotoError("Choose an image file, such as a JPG or PNG."); return; }
    if (file.size > 20 * 1024 * 1024) { setPhotoError("That photo is over 20 MB. Choose a smaller one."); return; }
    if (pending.current) URL.revokeObjectURL(pending.current);
    const url = URL.createObjectURL(file);
    pending.current = url;
    setForm((p) => ({ ...p, source: "own", photoUrl: url, photoLabel: file.name }));
    setErrors((e) => ({ ...e, photo: undefined }));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found = validateDraft(form);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) { document.getElementById(first === "photo" ? "v2-d-photo" : `v2-d-${first}`)?.focus(); return; }
    if (pending.current === form.photoUrl) pending.current = "";
    saveDraft({ ...form, company: form.company.trim(), work: form.work.trim(), city: form.city.trim(), scope: form.scope.trim() });
    go("preview");
  };

  const reset = () => {
    if (pending.current) { URL.revokeObjectURL(pending.current); pending.current = ""; }
    startAnother();
    setForm({ ...EMPTY_DRAFT });
    setErrors({}); setPhotoError("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const pErr = errors.photo || photoError;

  return (
    <>
    <p className="v2-notice v2-free-note">
      <span><strong>Only want to show this work?</strong> Adding a job to your free business page costs nothing and needs no ad.</span>
      <Link to={path(profile ? ADD_JOB : "/promote/profile")} className="v2-link">{profile ? "Add a job to my page · Free" : "Create a free business page"}</Link>
    </p>
    <div className="v2-two">
      <div className="v2-example">
        <p className="v2-label">Fastest</p>
        <h2 className="v2-h3">Use the example job</h2>
        <Photo src={EXAMPLE.photoUrl} alt={FEATURED.alt} label="Example photo" />
        <p className="v2-body">{EXAMPLE.work} {EXAMPLE.company}, {EXAMPLE.city}.</p>
        <button type="button" className="v2-btn v2-btn-ghost" onClick={useExample}>Preview with the example job</button>
        <p className="v2-small v2-muted">Fictional company and sample project.</p>
      </div>

      <form onSubmit={submit} noValidate className="v2-form" aria-labelledby="v2-own">
        <p className="v2-label">Or</p>
        <h2 id="v2-own" className="v2-h3">Use your own job</h2>

        <div className="v2-field" data-invalid={pErr ? "true" : undefined}>
          <label htmlFor="v2-d-photo">Photo of the finished job</label>
          <div className="v2-upload">
            {form.photoUrl && <Photo src={form.photoUrl} alt="Selected job photo" eager label="Your photo" />}
            <div>
              <input ref={fileRef} id="v2-d-photo" type="file" accept="image/*" onChange={(e) => pickPhoto(e.target.files?.[0])}
                aria-invalid={!!pErr} aria-describedby={pErr ? "v2-d-photo-error" : "v2-d-photo-hint"} />
              {form.photoLabel && <p className="v2-small">Selected: {form.photoLabel}</p>}
              <p className="v2-hint" id="v2-d-photo-hint">Stays on this device for the preview. It is not uploaded.</p>
              {pErr && <p className="v2-error" id="v2-d-photo-error" role="alert">{pErr}</p>}
            </div>
          </div>
        </div>

        <Field id="v2-d-company" label="Company name" error={errors.company} hint="Shown on the ad as the payer.">
          <input id="v2-d-company" autoComplete="organization" value={form.company} onChange={(e) => set("company", e.target.value)}
            aria-invalid={!!errors.company} aria-describedby={describedBy("v2-d-company", errors.company, "h")} />
        </Field>
        <Field id="v2-d-work" label="The work, in a few words" error={errors.work} hint="This becomes the headline.">
          <input id="v2-d-work" maxLength={60} placeholder="Tile roof, new underlayment" value={form.work} onChange={(e) => set("work", e.target.value)}
            aria-invalid={!!errors.work} aria-describedby={describedBy("v2-d-work", errors.work, "h")} />
        </Field>
        <Field id="v2-d-city" label="City or broad area" error={errors.city} hint="No street address. The homeowner's exact location is never shown.">
          <input id="v2-d-city" list="v2-cities" placeholder="Mesa" value={form.city} onChange={(e) => set("city", e.target.value)}
            aria-invalid={!!errors.city} aria-describedby={describedBy("v2-d-city", errors.city, "h")} />
          <datalist id="v2-cities">{METRO_CITIES.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field id="v2-d-scope" label="Brief scope" error={errors.scope} hint="One or two sentences on what was done.">
          <textarea id="v2-d-scope" rows={3} maxLength={240} value={form.scope} onChange={(e) => set("scope", e.target.value)}
            aria-invalid={!!errors.scope} aria-describedby={describedBy("v2-d-scope", errors.scope, "h")} />
        </Field>

        <div className="v2-actions">
          <button type="submit" className="v2-btn">Preview my ad</button>
          <button type="button" className="v2-link" onClick={reset}>Reset</button>
        </div>
      </form>
    </div>
    </>
  );
}

function PreviewStep({ go }: { go: (s: string) => void }) {
  const { draft, approvals, approve } = useV2();
  const d = draft!;
  const still = approvalsValid(approvals, d);
  const stale = !!approvals.hash && approvals.hash !== draftHash(d);
  const [business, setBusiness] = useState(still);
  const [homeowner, setHomeowner] = useState(still);
  const [error, setError] = useState("");

  const next = () => {
    if (!business || !homeowner) { setError("Both approvals are needed before you can continue."); return; }
    approve({ business, homeowner });
    go("confirm");
  };

  return (
    <div className="v2-two v2-two-preview">
      <div>
        <AdMockup company={d.company} work={d.work} city={d.city} scope={d.scope} photoUrl={d.photoUrl} to={path("/promote/landing")} />
      </div>
      <div className="v2-form">
        <p className="v2-body">This is how the ad would look in a phone feed, using exactly what you entered. Tap Learn more to see the page it opens.</p>
        <div className="v2-actions">
          <button type="button" className="v2-btn v2-btn-ghost" onClick={() => go("job")}>Edit ad</button>
          <Link to={path("/promote/landing")} className="v2-link">View landing page</Link>
        </div>

        <fieldset className="v2-approvals">
          <legend className="v2-h3">Approvals</legend>
          {stale && <p className="v2-notice" role="status">You changed the ad, so the earlier approvals no longer apply. Please confirm again.</p>}
          <label className="v2-check">
            <input type="checkbox" checked={business} onChange={(e) => { setBusiness(e.target.checked); setError(""); }} />
            <span>I am authorized to advertise for {d.company}, and we have the right to use this photo.</span>
          </label>
          <label className="v2-check">
            <input type="checkbox" checked={homeowner} onChange={(e) => { setHomeowner(e.target.checked); setError(""); }} />
            <span>The homeowner approved showing this job. No exact address or identifying detail is included.</span>
          </label>
          {error && <p className="v2-error" role="alert">{error}</p>}
        </fieldset>
        <div className="v2-actions">
          <button type="button" className="v2-btn" onClick={next}>Continue to terms</button>
          <span className="v2-small v2-muted">{usd(PRICE)} once. Nothing is charged in this demo.</span>
        </div>
      </div>
    </div>
  );
}

function ConfirmStep({ go }: { go: (s: string) => void }) {
  const { draft, orders, placeOrder } = useV2();
  const d = draft!;
  const existing = orders.find((o) => o.hash === draftHash(d));
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const place = () => {
    if (lock.current) return;
    if (!agree) { setError("Confirm the terms to place the simulated order."); return; }
    lock.current = true;
    setBusy(true);
    window.setTimeout(() => { placeOrder(); go("done"); }, 800);
  };

  return (
    <div className="v2-confirm">
      <dl className="v2-terms">
        <div><dt>Ad</dt><dd>{d.work}<br /><span className="v2-muted">{d.scope}</span></dd></div>
        <div><dt>Payer and recipient</dt><dd>{d.company} is named on the ad as the payer. Estimate requests go to {d.company} only.</dd></div>
        <div><dt>Geography</dt><dd>Homeowners in and around {d.city}, within Phoenix metro. No radius is guaranteed.</dd></div>
        <div><dt>Budget</dt><dd>{usd(PRICE)} once: {usd(MEDIA)} media plus {usd(SERVICE)} service.</dd></div>
        <div><dt>Schedule</dt><dd>{ACTIVE_DAYS} active days, starting after the ad is approved. It does not renew.</dd></div>
        <div><dt>Refund</dt><dd>Any media that is not spent is refunded. The service fee is not.</dd></div>
        <div><dt>Results</dt><dd>No jobs or number of requests are guaranteed.</dd></div>
      </dl>
      <div className="v2-form">
        <DemoTag>Simulated order</DemoTag>
        <p className="v2-body">This demo places one clearly labeled sample order. No payment details are collected and nothing is charged.</p>
        {existing ? (
          <div className="v2-notice" role="status">
            <p><strong>You already placed a demo order for this exact ad ({existing.id}).</strong> A second one was not created.</p>
            <p className="v2-actions">
              <button type="button" className="v2-btn" onClick={() => go("done")}>View order</button>
              <button type="button" className="v2-link" onClick={() => go("job")}>Edit ad</button>
            </p>
          </div>
        ) : (
          <>
            <label className="v2-check">
              <input type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); setError(""); }} />
              <span>I confirm the recipient, geography, budget and terms above.</span>
            </label>
            {error && <p className="v2-error" role="alert">{error}</p>}
            <div className="v2-actions">
              <button type="button" className="v2-btn" onClick={place} disabled={busy} aria-busy={busy}>
                {busy ? "Placing simulated order" : `Place simulated order, ${usd(PRICE)}`}
              </button>
              <button type="button" className="v2-link" onClick={() => go("preview")} disabled={busy}>Back to preview</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function DoneStep({ go }: { go: (s: string) => void }) {
  const { lastOrder, startAnother } = useV2();
  const o = lastOrder!;
  const placed = new Date(o.placedAt).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" });
  return (
    <div className="v2-confirm" role="status">
      <dl className="v2-terms">
        <div><dt>Order</dt><dd>{o.id} <DemoTag>Simulated</DemoTag></dd></div>
        <div><dt>Placed</dt><dd>{placed}</dd></div>
        <div><dt>Ad</dt><dd>{o.draft.work}</dd></div>
        <div><dt>Payer and recipient</dt><dd>{o.draft.company}</dd></div>
        <div><dt>Geography</dt><dd>In and around {o.draft.city}, Phoenix metro</dd></div>
        <div><dt>Amount</dt><dd>{usd(PRICE)} once ({usd(MEDIA)} media, {usd(SERVICE)} service). Not charged.</dd></div>
      </dl>
      <div className="v2-form">
        <h2 className="v2-h3">What would happen next</h2>
        <ol className="v2-list v2-list-num">
          <li>REVVIN reviews the ad and photo, usually before anything runs.</li>
          <li>Once approved, the ad runs for {ACTIVE_DAYS} active days near {o.draft.city}.</li>
          <li>You get a spend and results statement. Unused media is refunded.</li>
        </ol>
        <p className="v2-body"><strong>This was a demo order.</strong> No ad was created, no one was charged, and none of these steps will run.</p>
        <div className="v2-actions">
          <Link to={path("/report")} className="v2-btn">See an example campaign report</Link>
          <button type="button" className="v2-btn v2-btn-ghost" onClick={() => { startAnother(); go("job"); }}>Promote another job</button>
        </div>
        <p><Link to={path("/promote/landing")} className="v2-link">View this ad's landing page</Link></p>
        <SampleNote>The example report shows a different, illustrative campaign. Your demo order has no results.</SampleNote>
      </div>
    </div>
  );
}
