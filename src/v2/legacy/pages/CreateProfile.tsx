import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { METRO_CITIES } from "../data";
import { useV2 } from "../state";
import { DemoTag, Field, describedBy, path } from "../ui";

const SERVICES = ["Tile roofs", "Shingle roofs", "Flat roofs", "Repairs", "Coatings", "Inspections"];

export default function CreateProfile() {
  const { profile, saveProfile } = useV2();
  const navigate = useNavigate();
  const [name, setName] = useState(profile?.name ?? "");
  const [city, setCity] = useState(profile?.city ?? "");
  const [services, setServices] = useState<string[]>(profile?.services ?? []);
  const [about, setAbout] = useState(profile?.about ?? "");
  const [allowed, setAllowed] = useState(!!profile);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const toggle = (s: string) => setServices((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (name.trim().length < 2) found.name = "Enter your business name.";
    if (!city) found.city = "Choose the city you mainly work in.";
    if (services.length === 0) found.services = "Choose at least one service.";
    if (about.trim().length < 12) found.about = "Add a sentence about the work you do.";
    if (!allowed) found.allowed = "Confirm you can create a page for this business.";
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) { document.getElementById(first === "services" ? "v2-p-service-0" : `v2-p-${first}`)?.focus(); return; }
    saveProfile({ name: name.trim(), city, services, about: about.trim() });
    navigate(path("/companies/your-preview"));
  };

  const reset = () => { saveProfile(null); setName(""); setCity(""); setServices([]); setAbout(""); setAllowed(false); setErrors({}); };

  return (
    <section className="v2-wrap v2-flow v2-narrow">
      <p className="v2-back"><Link to={path("/promote")}><span aria-hidden="true">←</span> For businesses</Link></p>
      <p className="v2-eyebrow">Free business page <DemoTag>Preview only</DemoTag></p>
      <h1 className="v2-display v2-display-sm">{profile ? "Edit your page." : "Create your free page."}</h1>
      <p className="v2-lede">Four fields. You see the page right away. In this demo it stays in this browser tab and is not published.</p>
      <form onSubmit={submit} noValidate className="v2-form">
        <Field id="v2-p-name" label="Business name" error={errors.name}>
          <input id="v2-p-name" autoComplete="organization" value={name} onChange={(e) => setName(e.target.value)}
            aria-invalid={!!errors.name} aria-describedby={describedBy("v2-p-name", errors.name)} />
        </Field>
        <Field id="v2-p-city" label="Main city" error={errors.city}>
          <select id="v2-p-city" value={city} onChange={(e) => setCity(e.target.value)} aria-invalid={!!errors.city} aria-describedby={describedBy("v2-p-city", errors.city)}>
            <option value="">Choose one</option>
            {METRO_CITIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <fieldset className="v2-field" data-invalid={errors.services ? "true" : undefined}>
          <legend>Services</legend>
          <div className="v2-checks">
            {SERVICES.map((s, i) => (
              <label key={s} className="v2-check">
                <input id={`v2-p-service-${i}`} type="checkbox" checked={services.includes(s)} onChange={() => toggle(s)} />
                <span>{s}</span>
              </label>
            ))}
          </div>
          {errors.services && <p className="v2-error" role="alert">{errors.services}</p>}
        </fieldset>
        <Field id="v2-p-about" label="About your work" error={errors.about} hint="One or two sentences.">
          <textarea id="v2-p-about" rows={3} maxLength={220} value={about} onChange={(e) => setAbout(e.target.value)}
            aria-invalid={!!errors.about} aria-describedby={describedBy("v2-p-about", errors.about, "h")} />
        </Field>
        <div className="v2-field" data-invalid={errors.allowed ? "true" : undefined}>
          <label className="v2-check">
            <input id="v2-p-allowed" type="checkbox" checked={allowed} onChange={(e) => setAllowed(e.target.checked)} aria-invalid={!!errors.allowed} />
            <span>I am authorized to create a page for this business.</span>
          </label>
          {errors.allowed && <p className="v2-error" role="alert">{errors.allowed}</p>}
        </div>
        <div className="v2-actions">
          <button type="submit" className="v2-btn">{profile ? "Save and view page" : "Preview my page"}</button>
          <button type="button" className="v2-link" onClick={reset}>Reset</button>
        </div>
      </form>
    </section>
  );
}
