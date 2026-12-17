import { useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import type { Catalog } from "../data/hooks";
import { FormError } from "../data/pro";
import type { ProfileInput } from "../data/types";
import { initialsFor, MAX_PHOTO_BYTES, validateProfile, type ProfileErrors } from "../data/validation";
import { Button, CheckField, Logo, SelectField, TextAreaField, TextField } from "../ui";

export const EMPTY_PROFILE: ProfileInput = { name: "", tradeSlugs: [], citySlug: "", otherCitySlugs: [], phone: "", email: "", initials: "", logo: "", about: "" };
const ORDER: (keyof ProfileErrors)[] = ["name", "tradeSlugs", "citySlug", "phone", "email", "initials", "about"];

/** Business details, used to set up the simulated business and to edit it later. */
export function ProfileForm({ catalog, initial, submitLabel, onSave, onSaved }: {
  catalog: Catalog; initial: ProfileInput; submitLabel: string;
  onSave: (input: ProfileInput) => Promise<unknown>; onSaved?: (result: unknown) => void;
}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<ProfileErrors & { logo?: string }>({});
  const [failure, setFailure] = useState("");
  const [savedOnce, setSavedOnce] = useState(false);
  const initialsTouched = useRef(Boolean(initial.initials));
  const formRef = useRef<HTMLFormElement>(null);
  const known = useMemo(() => ({ services: [], cities: catalog.cities.map((c) => c.slug), trades: catalog.trades.map((t) => t.slug) }), [catalog]);
  const market = catalog.city(values.citySlug)?.marketSlug;
  const nearby = catalog.cities.filter((c) => c.marketSlug === market && c.slug !== values.citySlug);

  const set = <K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) => {
    setSavedOnce(false);
    setValues((v) => {
      const next = { ...v, [key]: value };
      if (key === "name" && !initialsTouched.current) next.initials = initialsFor(String(value));
      if (key === "citySlug") next.otherCitySlugs = [];
      return next;
    });
    setErrors((e) => { if (!(key in e)) return e; const n = { ...e }; delete n[key as keyof typeof n]; return n; });
  };
  const toggle = (key: "tradeSlugs" | "otherCitySlugs", slug: string, on: boolean) => set(key, on ? [...values[key], slug] : values[key].filter((s) => s !== slug));

  const addLogo = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > MAX_PHOTO_BYTES) return setErrors((e) => ({ ...e, logo: "Use an image file under 10 MB." }));
    if (values.logo.startsWith("blob:") && values.logo !== initial.logo) URL.revokeObjectURL(values.logo);
    setErrors((e) => { const n = { ...e }; delete n.logo; return n; });
    set("logo", URL.createObjectURL(file));
  };

  const save = useMutation({
    mutationFn: () => onSave(values),
    onSuccess: (result) => { setSavedOnce(true); onSaved?.(result); },
    onError: (error) => { if (error instanceof FormError) setErrors(error.errors as ProfileErrors); else setFailure(error instanceof Error ? error.message : "That could not be saved. Try again."); },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (save.isPending) return;
    setFailure("");
    const found = validateProfile(values, known);
    setErrors(found);
    if (Object.keys(found).length) {
      const first = ORDER.find((k) => found[k]);
      const selector = first === "tradeSlugs" ? '[role="checkbox"]' : `[name="${first}"]`;
      formRef.current?.querySelector<HTMLElement>(selector)?.focus();
      return;
    }
    save.mutate();
  };

  const count = Object.keys(errors).length;
  return (
    <form ref={formRef} className="r2-form" onSubmit={submit} noValidate>
      {count > 0 && <p className="r2-notice r2-notice-error" role="alert">{count === 1 ? "One thing needs fixing below." : `${count} things need fixing below.`}</p>}
      {failure && <p className="r2-notice r2-notice-error" role="alert">{failure}</p>}
      <TextField label="Business name" name="name" autoComplete="organization" value={values.name} onChange={(v) => set("name", v)} error={errors.name} maxLength={60} />
      <fieldset className="r2-fieldset">
        <legend>Trades</legend>
        <div className="r2-checks">
          {catalog.trades.map((t) => <CheckField key={t.slug} label={t.name} checked={values.tradeSlugs.includes(t.slug)} onChange={(on) => toggle("tradeSlugs", t.slug, on)} />)}
        </div>
        {errors.tradeSlugs && <p className="r2-error">{errors.tradeSlugs}</p>}
      </fieldset>
      <SelectField label="Main city" name="citySlug" value={values.citySlug} onChange={(v) => set("citySlug", v)} error={errors.citySlug}>
        <option value="">Choose your main city</option>
        {catalog.markets.map((m) => (
          <optgroup key={m.slug} label={m.name}>
            {catalog.cities.filter((c) => c.marketSlug === m.slug).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </optgroup>
        ))}
      </SelectField>
      {nearby.length > 0 && (
        <fieldset className="r2-fieldset">
          <legend>Other cities you serve <span className="r2-optional">(optional)</span></legend>
          <div className="r2-checks">
            {nearby.map((c) => <CheckField key={c.slug} label={c.name} checked={values.otherCitySlugs.includes(c.slug)} onChange={(on) => toggle("otherCitySlugs", c.slug, on)} />)}
          </div>
        </fieldset>
      )}
      <div className="r2-form-row">
        <TextField label="Phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" value={values.phone} onChange={(v) => set("phone", v)} error={errors.phone} />
        <TextField label="Email" name="email" type="email" inputMode="email" autoComplete="email" value={values.email} onChange={(v) => set("email", v)} error={errors.email} />
      </div>
      <fieldset className="r2-fieldset">
        <legend>Logo</legend>
        <div className="r2-logo-row">
          <Logo contractor={{ initials: values.initials.toUpperCase() || "YB", logo: values.logo || undefined }} large />
          <div className="r2-form" style={{ gap: 12 }}>
            <TextField label="Initials" name="initials" value={values.initials} onChange={(v) => { initialsTouched.current = true; set("initials", v); }} error={errors.initials} maxLength={3} hint="Shown when there is no logo." />
            <div className="r2-field">
              <label className="r2-label" htmlFor="r2-logo-file">Logo image <span className="r2-optional">(optional)</span></label>
              <input id="r2-logo-file" className="r2-control" type="file" accept="image/*" onChange={(e) => { addLogo(e.target.files); e.target.value = ""; }} />
              {errors.logo ? <p className="r2-error">{errors.logo}</p> : <p className="r2-hint">Kept on your device in this preview.</p>}
              {values.logo && <Button variant="quiet" size="sm" onClick={() => set("logo", "")}>Remove the logo</Button>}
            </div>
          </div>
        </div>
      </fieldset>
      <TextAreaField label="About your business" optional name="about" value={values.about} onChange={(v) => set("about", v)} error={errors.about} maxLength={400} hint="Two or three plain sentences: what you build and where." />
      <div className="r2-inline-actions">
        <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving" : submitLabel}</Button>
        {savedOnce && <p className="r2-small r2-muted" role="status">Saved.</p>}
      </div>
    </form>
  );
}
