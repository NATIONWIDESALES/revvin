import { useParams } from "react-router-dom";
import { useCatalog, useContractor, useProjects } from "../data/hooks";
import { capitalize, formatMonth } from "../lib/format";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Photo } from "../ui";

/** The projects grid a contractor places on their own website. No header or footer: it sits inside their page. */
export default function Embed() {
  const { slug } = useParams();
  const catalog = useCatalog();
  const { data: company, isLoading } = useContractor(slug);
  const { data: projects } = useProjects({ contractorId: company?.id, sort: "recent" }, Boolean(company));
  usePageTitle(company ? `Finished jobs by ${company.name}` : "Finished jobs");
  if (!catalog || isLoading || (company && !projects)) return <p className="r2-embed-note" aria-busy="true">Loading projects</p>;
  if (!company) return <p className="r2-embed-note">These projects are not available.</p>;
  return (
    <div className="r2-embed">
      {projects!.length === 0 ? <p className="r2-embed-note">{company.name} has not added a finished job yet.</p> : (
        <ul className="r2-grid">
          {projects!.map((p) => (
            <li key={p.id} className="r2-card">
              <a href={paths.project(p.slug)} target="_top" className="r2-card-photo" tabIndex={-1} aria-hidden="true"><Photo src={p.hero.src} alt="" sample={!p.hero.own} /></a>
              <div className="r2-card-body">
                <p className="r2-kicker">{capitalize(catalog.service(p.serviceSlug)?.singular ?? "")}<span aria-hidden="true"> · </span>{catalog.cityLabel(p.citySlug)}</p>
                <h2 className="r2-card-title"><a href={paths.project(p.slug)} target="_top">{p.title}</a></h2>
                <p className="r2-card-meta">Completed {formatMonth(p.completed)}.</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="r2-embed-foot"><a href={paths.company(company.slug)} target="_top">{company.name} on REVVIN</a><span>See who did the work.</span></p>
    </div>
  );
}
