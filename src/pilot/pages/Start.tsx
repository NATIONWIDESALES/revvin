import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { paths } from "../config";
import { ACCEPT_ATTR, PhotoError, processPhoto } from "../data/photo";
import { isTheme, LIMITS, siteErrors, type Site, type SiteErrors } from "../desk/logic";
import { ConfirmButton, SiteView } from "../desk/parts";
import { useDesk, useDeskPhoto } from "../desk/store";
import { CITIES, isTradeKey, KITS, kitOf, photosFor, REGIONS, THEMES } from "../desk/trades";
import { SelectField, TextField, usePageTitle } from "../ui";
import { sampleSite } from "./Home";

const blank = (trade: string): Site => { const kit = kitOf(trade); return { name: "", trade: kit.key, city: "", services: kit.services, theme: "pine", photo: kit.photos[0].key, about: "" }; };

/** The website builder. Works at once with no sign-in: what is typed stays in this browser, and nothing is published. */
export default function Start() {
  usePageTitle("Build my free website");
  const [params] = useSearchParams();
  const { ready, state, set, putPhoto, dropPhoto, resetMine } = useDesk();
  const [site, setSite] = useState<Site | null>(null);
  const [errors, setErrors] = useState<SiteErrors>({});
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [extra, setExtra] = useState("");
  const [photoNote, setPhotoNote] = useState("");
  const [justSaved, setJustSaved] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const ownUrl = useDeskPhoto(site?.ownPhotoId);
  const wanted = params.get("trade");

  // Resume what was typed before, saved or not. A trade in the address only seeds a brand new form.
  useEffect(() => {
    if (!ready || site) return;
    setSite(state.draft ?? state.site ?? blank(isTradeKey(wanted) ? wanted : "painting"));
  }, [ready, site, state.draft, state.site, wanted]);

  if (!site) return <div className="pl-section" aria-busy="true" style={{ minHeight: "60vh" }} />;

  const change = (patch: Partial<Site>) => {
    const next = { ...site, ...patch };
    setSite(next); setJustSaved(false);
    set((s) => ({ ...s, draft: next }));
    setErrors((prev) => { const e = { ...prev }; for (const k of Object.keys(patch)) delete e[k as keyof SiteErrors]; return e; });
  };
  const kit = kitOf(site.trade);
  const changeTrade = (trade: string) => {
    if (!isTradeKey(trade)) return;
    const to = kitOf(trade);
    // The service list follows the trade until the owner has made it their own.
    const untouched = site.services.length === 0 || site.services.every((s) => kit.services.includes(s));
    change({ trade, services: untouched ? to.services : site.services, photo: site.photo === "own" ? "own" : photosFor(trade, site.city)[0].key });
  };
  const changeCity = (city: string) => change({ city, photo: site.photo === "own" ? "own" : photosFor(site.trade, city)[0].key });
  const toggle = (service: string) => change({ services: site.services.includes(service) ? site.services.filter((s) => s !== service) : [...site.services, service] });
  const addService = () => {
    const name = extra.trim();
    if (name.length < 2 || site.services.some((s) => s.toLowerCase() === name.toLowerCase())) return;
    change({ services: [...site.services, name.slice(0, 40)] }); setExtra("");
  };
  const fillSample = () => { const sample = sampleSite(kit); change({ name: sample.name, city: sample.city, services: sample.services, about: sample.about, photo: photosFor(kit.key, sample.city)[0].key }); };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    setPhotoNote("Preparing the photo...");
    try {
      const id = await putPhoto(await processPhoto(f));
      if (!id) { setPhotoNote(`This demo keeps up to ${LIMITS.photos} photos in your browser. Reset your test business to add more.`); return; }
      await dropPhoto(site.ownPhotoId);
      change({ photo: "own", ownPhotoId: id }); setPhotoNote("");
    } catch (err) { setPhotoNote(err instanceof PhotoError ? err.message : "That photo could not be added. Try another one."); }
    finally { if (file.current) file.current.value = ""; }
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    const clean: Site = { ...site, name: site.name.trim(), about: site.about.trim(), services: site.services.map((s) => s.trim()).filter(Boolean), theme: isTheme(site.theme) ? site.theme : "pine" };
    const found = siteErrors(clean);
    setErrors(found);
    if (Object.keys(found).length) { setTab("edit"); return; }
    const saved = { ...clean, savedAt: new Date().toISOString() };
    setSite(saved); set((s) => ({ ...s, site: saved, draft: saved })); setJustSaved(true);
  };
  const saved = Boolean(state.site);
  const listed = [...kit.services, ...site.services.filter((s) => !kit.services.includes(s))];
  const photos = photosFor(site.trade, site.city);

  return (
    <section className="pl-section pl-build-sec">
      <div className="pl-wrap">
        <div className="pl-head">
          <div className="pl-stack">
            <h1 className="pl-h1">{saved ? "Your website" : "Build your website"}</h1>
            <p className="pl-lede">Fill in five things and watch it take shape. No sign-up, no card. It stays in this browser and is not published.</p>
          </div>
          <button type="button" className="pl-btn pl-btn-quiet" onClick={fillSample}>Fill with a sample {kit.name.toLowerCase()} business</button>
        </div>
        {saved && (
          <div className="pl-savedbar" role="status">
            <p><strong>{justSaved ? "Saved." : "Saved in this browser."}</strong> This is a private test site. It has no public address and no one else can open it.</p>
            <p className="pl-actions"><Link to={paths.site("mine")} className="pl-btn pl-btn-primary">View like a homeowner</Link><Link to={paths.desk("mine")} className="pl-btn pl-btn-quiet">Open my workspace</Link></p>
          </div>
        )}
        <div className="pl-buildtabs" role="tablist" aria-label="Builder view">
          <button type="button" role="tab" aria-selected={tab === "edit"} className="pl-tab" onClick={() => setTab("edit")}>Edit</button>
          <button type="button" role="tab" aria-selected={tab === "preview"} className="pl-tab" onClick={() => setTab("preview")}>Preview</button>
        </div>
        <div className="pl-build" data-tab={tab}>
          <form className="pl-form pl-build-form" onSubmit={save} noValidate>
            <TextField label="Business name" value={site.name} onChange={(name) => change({ name })} error={errors.name} maxLength={60} autoComplete="off" />
            <div className="pl-row">
              <SelectField label="Trade" value={site.trade} onChange={changeTrade} error={errors.trade}>{KITS.map((k) => <option key={k.key} value={k.key}>{k.name}</option>)}</SelectField>
              <SelectField label="Area" value={site.city} onChange={changeCity} error={errors.city}>
                <option value="">Choose your area</option>
                {REGIONS.map((r) => <optgroup key={r.key} label={r.name}>{CITIES.filter((c) => c.region === r.key).map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}</optgroup>)}
              </SelectField>
            </div>
            <fieldset className="pl-fieldset">
              <legend>Services</legend>
              <div className="pl-checks-grid">{listed.map((s) => <label key={s} className="pl-check"><input type="checkbox" checked={site.services.includes(s)} onChange={() => toggle(s)} /> <span>{s}</span></label>)}</div>
              <div className="pl-addrow">
                <input className="pl-input" aria-label="Add another service" placeholder="Add another service" value={extra} maxLength={40} onChange={(e) => setExtra(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addService(); } }} />
                <button type="button" className="pl-btn pl-btn-quiet" onClick={addService} disabled={extra.trim().length < 2 || site.services.length >= LIMITS.services}>Add</button>
              </div>
              {errors.services && <p className="pl-error" role="alert">{errors.services}</p>}
            </fieldset>
            <fieldset className="pl-fieldset">
              <legend>Header photo</legend>
              <p className="pl-hint">Samples for your trade, the ones from your area first. Or use your own; it stays in this browser.</p>
              <div className="pl-picks">
                {photos.map((p) => (
                  <label key={p.key} className="pl-pick"><input type="radio" name="pl-photo" checked={site.photo === p.key} onChange={() => change({ photo: p.key })} /><img src={p.src} alt={p.alt} loading="lazy" /><span>Sample · {REGIONS.find((r) => r.key === p.region)?.short}</span></label>
                ))}
                {site.ownPhotoId && <label className="pl-pick"><input type="radio" name="pl-photo" checked={site.photo === "own"} onChange={() => change({ photo: "own" })} />{ownUrl ? <img src={ownUrl} alt="Your own photo" /> : <span className="pl-pick-empty" />}<span>Your photo</span></label>}
              </div>
              <label className="pl-linkbtn pl-filebtn">Use my own photo<input ref={file} type="file" accept={ACCEPT_ATTR} className="pl-sr" onChange={(e) => void pick(e.target.files?.[0])} /></label>
              {photoNote && <p className="pl-hint" role="status">{photoNote}</p>}
            </fieldset>
            <fieldset className="pl-fieldset">
              <legend>Colour</legend>
              <div className="pl-swatches">{THEMES.map((t) => <label key={t.key} className="pl-swatch"><input type="radio" name="pl-theme" checked={site.theme === t.key} onChange={() => change({ theme: t.key })} /><span style={{ background: t.accent }} aria-hidden="true" />{t.name}</label>)}</div>
            </fieldset>
            <TextField label="A line about your business" optional value={site.about} onChange={(about) => change({ about })} error={errors.about} maxLength={160} hint="One sentence in your own words. Leave it empty and nothing is shown." />
            <p className="pl-actions"><button type="submit" className="pl-btn pl-btn-primary">{saved ? "Save changes" : "Save my website"}</button><button type="button" className="pl-link pl-build-peek" onClick={() => setTab("preview")}>See the preview</button></p>
            {saved && <ConfirmButton label="Reset my test business" question="This removes your test website and every request, estimate, visit and invoice you made with it from this browser. The sample company is not touched." confirm="Yes, reset it" onConfirm={async () => { await resetMine(); setSite(blank("painting")); setErrors({}); setJustSaved(false); }} />}
          </form>
          <div className="pl-build-view">
            <p className="pl-eyebrow">Preview · not published</p>
            <div className="pl-frame"><SiteView site={site} heading="h2" compact /></div>
          </div>
        </div>
      </div>
    </section>
  );
}
