import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useCatalog, useOwnProject } from "../data/hooks";
import { jobFromProject } from "../data/pro";
import { JobStudio } from "../features/job";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import NotFound, { Loading } from "../pages/NotFound";

/** "Add a job" and editing one: the same form as the open preview tool. */
export default function JobEdit() {
  const { id } = useParams();
  const catalog = useCatalog();
  const { data: project, isLoading } = useOwnProject(id);
  usePageTitle(id ? project?.title || "Edit job" : "Add a job");
  if (!catalog || (id && isLoading)) return <Loading />;
  if (id && !project) return <NotFound title="Job not found">That job is not in this tab. A reload clears jobs added in this preview.</NotFound>;
  return (
    <div className="r2-pro-page">
      <Link className="r2-back" to={paths.pro()}><ArrowLeft size={16} aria-hidden="true" />Projects</Link>
      <header className="r2-pro-head"><div>
        <h1 className="r2-h2">{project ? "Edit this job" : "Add a job"}</h1>
        {project?.origin === "jobdrop" && <p className="r2-muted">Drafted from your text. Check each field and fill in what is missing.</p>}
      </div></header>
      <JobStudio key={project?.id ?? "new"} mode={project ? "edit" : "new"} catalog={catalog} project={project ?? undefined} initial={project ? jobFromProject(project) : undefined} />
    </div>
  );
}
