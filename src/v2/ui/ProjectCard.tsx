import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Catalog } from "../data/hooks";
import type { Project } from "../data/types";
import { capitalize, formatMonth } from "../lib/format";
import { paths } from "../lib/paths";
import { Photo } from "./primitives";

export function ProjectCard({ project, catalog, showCompany = true, heading: Heading = "h3", children }: { project: Project; catalog: Catalog; showCompany?: boolean; heading?: "h2" | "h3"; children?: ReactNode }) {
  const company = catalog.contractor(project.contractorId);
  const service = catalog.service(project.serviceSlug);
  return (
    <article className="r2-card">
      <Link to={paths.project(project.slug)} className="r2-card-photo" tabIndex={-1} aria-hidden="true">
        <Photo src={project.hero.src} small={project.hero.small} alt="" sample={!project.hero.own} />
      </Link>
      <div className="r2-card-body">
        <p className="r2-kicker">{capitalize(service?.singular ?? "")}<span aria-hidden="true"> · </span>{catalog.cityLabel(project.citySlug)}</p>
        <Heading className="r2-card-title"><Link to={paths.project(project.slug)}>{project.title}</Link></Heading>
        <p className="r2-card-meta">{project.neighbourhood ? `${project.neighbourhood}. ` : ""}Completed {formatMonth(project.completed)}.</p>
        {showCompany && company && <p className="r2-card-by">By <Link to={paths.company(company.slug)}>{company.name}</Link></p>}
        {children}
      </div>
    </article>
  );
}
