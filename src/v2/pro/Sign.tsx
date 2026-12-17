import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useAccount, useCatalog, useOwnProject } from "../data/hooks";
import { canvasBlob, downloadBlob, drawSign, signPdf, SIGN_LAYOUTS, type SignLayout } from "../features/sign";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button } from "../ui";
import NotFound, { Loading } from "../pages/NotFound";

interface Files { layout: SignLayout; png: Blob; pdf: Blob; preview: string }

/** A printable job-site sign for one project, with a QR code to its page. */
export default function Sign() {
  const { id } = useParams();
  const catalog = useCatalog();
  const { data: account } = useAccount();
  const { data: project, isLoading } = useOwnProject(id);
  const [layout, setLayout] = useState<SignLayout>("letter");
  const [files, setFiles] = useState<Files | null>(null);
  const [failure, setFailure] = useState("");
  usePageTitle("Job-site sign");

  const company = account?.contractor.name ?? "";
  const title = project?.title ?? "", slug = project?.slug ?? "";
  const cityLabel = project && catalog ? catalog.cityLabel(project.citySlug) : "";
  const url = slug ? new URL(paths.project(slug), window.location.origin).href : "";

  // The files are made ahead of the click, so the download starts the moment a button is pressed.
  useEffect(() => {
    if (!company || !title || !url) return;
    let cancelled = false, preview = "";
    setFiles(null); setFailure("");
    (async () => {
      const png = await canvasBlob(await drawSign(layout, { company, title, cityLabel, url }));
      const pdf = await signPdf(png, layout);
      if (cancelled) return;
      preview = URL.createObjectURL(png);
      setFiles({ layout, png, pdf, preview });
    })().catch((e) => { if (!cancelled) setFailure(e instanceof Error ? e.message : "The sign could not be made."); });
    return () => { cancelled = true; if (preview) URL.revokeObjectURL(preview); };
  }, [layout, company, title, cityLabel, url]);

  if (!catalog || !account || isLoading) return <Loading />;
  if (!project) return <NotFound title="Job not found">That job is not in this tab.</NotFound>;
  const spec = SIGN_LAYOUTS[layout];
  const name = `revvin-sign-${layout}-${project.slug}`.slice(0, 80);
  const ready = files?.layout === layout ? files : null;

  return (
    <div className="r2-pro-page">
      <Link className="r2-back" to={paths.pro()}><ArrowLeft size={16} aria-hidden="true" />Projects</Link>
      <header className="r2-pro-head"><div>
        <h1 className="r2-h2">Job-site sign</h1>
        <p className="r2-muted">For "{project.title}". Neighbours scan the code, see the job and ask you for a quote.</p>
      </div></header>
      {project.visibility !== "page" && <p className="r2-notice">This job is not on your page yet, so the code would open a page that is not found. Show it on your page before printing.</p>}
      <div className="r2-sign">
        <div className="r2-form">
          <fieldset className="r2-fieldset">
            <legend>Size</legend>
            <div className="r2-choices">
              {(Object.keys(SIGN_LAYOUTS) as SignLayout[]).map((key) => (
                <label key={key} className="r2-choice" data-checked={layout === key}>
                  <input type="radio" name="layout" value={key} checked={layout === key} onChange={() => setLayout(key)} />
                  <span className="r2-choice-body"><strong>{SIGN_LAYOUTS[key].name}</strong><span className="r2-small r2-muted">{SIGN_LAYOUTS[key].note}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          {failure && <p className="r2-notice r2-notice-error" role="alert">{failure}</p>}
          <div className="r2-inline-actions">
            <Button disabled={!ready} onClick={() => ready && downloadBlob(ready.pdf, `${name}.pdf`)}>Download PDF</Button>
            <Button variant="secondary" disabled={!ready} onClick={() => ready && downloadBlob(ready.png, `${name}.png`)}>Download PNG</Button>
          </div>
          <p className="r2-hint" role="status">{ready ? `Ready. The PDF is one page at ${spec.name.toLowerCase()}.` : failure ? "" : "Making the sign."}</p>
          <p className="r2-small r2-muted">The code opens {url.replace(/^\w+:\/\//, "")}. In this preview that is a preview address, so do not print it for real use. The file is made on your device.</p>
        </div>
        <figure className="r2-sign-preview">
          {ready ? <img src={ready.preview} alt={`Sign preview: Recently completed by ${company}. ${project.title}. A QR code to the project page.`} width={spec.width} height={spec.height} /> : <div className="r2-skeleton" style={{ aspectRatio: `${spec.width} / ${spec.height}` }} />}
          <figcaption className="r2-small r2-muted">Preview of the {spec.name.toLowerCase()} layout.</figcaption>
        </figure>
      </div>
    </div>
  );
}
