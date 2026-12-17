import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useRepo } from "../data/hooks";
import { QuoteValidationError } from "../data/repository";
import { TIMEFRAMES, type Contractor, type LeadSource, type Project, type QuoteRequest } from "../data/types";
import { MAX_PHOTOS, validatePhotos, validateQuoteRequest, type QuoteErrors } from "../data/validation";
import { Button, CheckField, SelectField, TextAreaField, TextField } from "../ui";
import { useDevPanel } from "./dev";

interface Target { contractor: Contractor; project?: Project; cityLabel?: string; source?: LeadSource }

const QuoteContext = createContext<{ request: (target: Target) => void } | null>(null);

export function useQuote() {
  const ctx = useContext(QuoteContext);
  if (!ctx) throw new Error("useQuote must be used within QuoteProvider");
  return ctx;
}

export function QuoteProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<Target | null>(null);
  const request = useCallback((t: Target) => setTarget(t), []);
  const value = useMemo(() => ({ request }), [request]);
  return (
    <QuoteContext.Provider value={value}>
      {children}
      <Dialog open={target !== null} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent className="r2-dialog block h-[100dvh] max-h-[100dvh] w-full max-w-[640px] gap-0 overflow-y-auto rounded-none border-[hsl(var(--r2-line))] bg-white p-5 pt-12 sm:h-auto sm:max-h-[92dvh] sm:rounded-[6px] sm:p-8 sm:pt-10"
          // A stray tap outside must not throw away a half written request or the reference code.
          onInteractOutside={(e) => e.preventDefault()}>
          {target && <QuoteForm key={target.contractor.id + (target.project?.id ?? "")} target={target} onClose={() => setTarget(null)} />}
        </DialogContent>
      </Dialog>
    </QuoteContext.Provider>
  );
}

const EMPTY = { name: "", email: "", phone: "", postalCode: "", need: "", timeframe: "", consent: false };
const ORDER: (keyof QuoteErrors)[] = ["name", "contact", "email", "phone", "postalCode", "need", "timeframe", "photos", "consent"];

interface LocalPhoto { file: File; url: string }

function QuoteForm({ target, onClose }: { target: Target; onClose: () => void }) {
  const { contractor, project } = target;
  const repo = useRepo();
  const dev = useDevPanel();
  const [values, setValues] = useState(EMPTY);
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [errors, setErrors] = useState<QuoteErrors>({});
  const [saved, setSaved] = useState<QuoteRequest | null>(null);
  // A double click on "Send request" must not also land on "Done" and hide the reference code.
  const savedAt = useRef(0);
  const settled = () => Date.now() - savedAt.current > 600;
  const formRef = useRef<HTMLFormElement>(null);
  const photosRef = useRef<LocalPhoto[]>([]);
  photosRef.current = photos;
  // Photos never leave the device: previews are local object URLs, released on close.
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const set = <K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => {
      if (!e[key as keyof QuoteErrors] && !(e.contact && (key === "email" || key === "phone"))) return e;
      const next = { ...e };
      delete next[key as keyof QuoteErrors];
      if (key === "email" || key === "phone") delete next.contact;
      return next;
    });
  };

  const save = useMutation({
    mutationFn: () => repo.createQuoteRequest({ ...values, contractorId: contractor.id, projectId: project?.id, photoCount: photos.length, source: target.source }),
    onSuccess: (request) => { savedAt.current = Date.now(); setSaved(request); },
    onError: (error) => { if (error instanceof QuoteValidationError) setErrors(error.errors); },
  });

  const addPhotos = (files: FileList | null) => {
    if (!files) return;
    const next = [...photos, ...Array.from(files).map((file) => ({ file, url: URL.createObjectURL(file) }))];
    const problem = validatePhotos(next.map((p) => ({ type: p.file.type, size: p.file.size })));
    if (problem) {
      next.slice(photos.length).forEach((p) => URL.revokeObjectURL(p.url));
      setErrors((e) => ({ ...e, photos: problem }));
      return;
    }
    setPhotos(next);
    setErrors((e) => { const n = { ...e }; delete n.photos; return n; });
  };
  const removePhoto = (url: string) => { URL.revokeObjectURL(url); setPhotos((p) => p.filter((x) => x.url !== url)); };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (save.isPending || saved) return;
    const found = validateQuoteRequest({ ...values, photoCount: photos.length });
    setErrors(found);
    if (Object.keys(found).length) {
      const first = ORDER.find((k) => found[k]);
      const selector = first === "contact" ? '[name="email"]' : first === "consent" ? '[role="checkbox"]' : `[name="${first}"]`;
      formRef.current?.querySelector<HTMLElement>(selector)?.focus();
      return;
    }
    save.mutate();
  };

  if (saved) {
    return (
      <div className="grid gap-4" role="status">
        <DialogTitle>Your request is saved</DialogTitle>
        <DialogDescription className="text-base text-[hsl(var(--r2-muted))]">Only {contractor.name} receives this request. It is never shared with or sold to another company.</DialogDescription>
        <div>
          <p className="r2-kicker">Reference code</p>
          <p className="r2-ref">{saved.reference}</p>
        </div>
        <p className="r2-notice">This is a preview, so nothing was sent. The notice {contractor.name} would get is recorded in the dev panel.</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => settled() && onClose()}>Done</Button>
          <Button variant="secondary" onClick={() => { if (!settled()) return; dev.setOpen(true); onClose(); }}>Open the dev panel</Button>
        </div>
      </div>
    );
  }

  const count = Object.keys(errors).length;
  return (
    <form ref={formRef} className="r2-form" onSubmit={submit} noValidate>
      <div className="grid gap-2">
        <DialogTitle>Request a quote from {contractor.name}</DialogTitle>
        <DialogDescription className="text-base text-[hsl(var(--r2-muted))]">Only {contractor.name} receives this request.</DialogDescription>
        {project && <p className="r2-small r2-muted">About: {project.title}{target.cityLabel ? `, ${target.cityLabel}` : ""}.</p>}
      </div>
      {count > 0 && <p className="r2-notice r2-notice-error" role="alert">{count === 1 ? "One thing needs fixing below." : `${count} things need fixing below.`}</p>}
      {save.isError && !(save.error instanceof QuoteValidationError) && <p className="r2-notice r2-notice-error" role="alert">The request could not be saved. Try again.</p>}

      <TextField label="Your name" name="name" autoComplete="name" value={values.name} onChange={(v) => set("name", v)} error={errors.name} maxLength={80} />
      <fieldset className="r2-fieldset">
        <legend>How should {contractor.name} reach you? <span className="r2-optional">Give an email, a phone number, or both.</span></legend>
        <div className="r2-form-row">
          <TextField label="Email" name="email" type="email" inputMode="email" autoComplete="email" value={values.email} onChange={(v) => set("email", v)} error={errors.email} />
          <TextField label="Phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" value={values.phone} onChange={(v) => set("phone", v)} error={errors.phone} />
        </div>
        {errors.contact && <p className="r2-error">{errors.contact}</p>}
      </fieldset>
      <div className="r2-form-row">
        <TextField label="Postal or ZIP code" name="postalCode" autoComplete="postal-code" value={values.postalCode} onChange={(v) => set("postalCode", v)} error={errors.postalCode} maxLength={10} />
        <SelectField label="When do you want the work done?" name="timeframe" value={values.timeframe} onChange={(v) => set("timeframe", v)} error={errors.timeframe}>
          <option value="">Choose a timeframe</option>
          {TIMEFRAMES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </SelectField>
      </div>
      <TextAreaField label="What do you need?" name="need" value={values.need} onChange={(v) => set("need", v)} error={errors.need} maxLength={1000}
        hint="A sentence or two is enough: what the space is like now and what you want." />

      <div className="r2-field">
        <label className="r2-label" htmlFor="r2-quote-photos">Photos of your space <span className="r2-optional">(optional, up to {MAX_PHOTOS})</span></label>
        <input id="r2-quote-photos" name="photos" className="r2-control" type="file" accept="image/*" multiple disabled={photos.length >= MAX_PHOTOS}
          onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} aria-describedby="r2-quote-photos-hint" />
        <p className="r2-hint" id="r2-quote-photos-hint">In this preview photos stay on your device and are not uploaded.</p>
        {errors.photos && <p className="r2-error">{errors.photos}</p>}
        {photos.length > 0 && (
          <ul className="r2-thumbs" aria-label="Photos you added">
            {photos.map((p, i) => (
              <li key={p.url}>
                <img src={p.url} alt={`Your photo ${i + 1}`} />
                <button type="button" onClick={() => removePhoto(p.url)} aria-label={`Remove your photo ${i + 1}`}><span>Remove</span></button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <CheckField checked={values.consent} onChange={(v) => set("consent", v)} error={errors.consent}
        label={`I agree that ${contractor.name} may contact me about this request.`} />
      <Button type="submit" block disabled={save.isPending}>{save.isPending ? "Saving" : "Send request"}</Button>
    </form>
  );
}
