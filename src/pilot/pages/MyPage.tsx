import { Link, useLocation, useParams } from "react-router-dom";
import { paths } from "../config";
import { useAccount, usePhotoUrl, useProjects, useRefresh, useRepo } from "../data/hooks";
import { pageFromDraft, placeLine } from "../data/model";
import type { SavedProject } from "../data/types";
import { isPaidEligible } from "../data/validation";
import { Photo, ProjectPageView, usePageTitle } from "../ui";
import NotFound from "./NotFound";

function Row({ project }: { project: SavedProject }) {
  const repo = useRepo();
  const refresh = useRefresh();
  const url = usePhotoUrl(project.photoId);
  const title = project.projectType.trim();
  return (
    <li>
      <Link to={paths.myProject(project.id)} aria-label={title} tabIndex={-1}><Photo src={url} alt={`${title}, finished`} /></Link>
      <div>
        <h2 className="pl-card-title" style={{ marginTop: 0 }}><Link to={paths.myProject(project.id)}>{title}</Link></h2>
        <p className="pl-card-meta">{placeLine(project)}</p>
        <p className="pl-actions" style={{ marginTop: 6, gap: "0 20px" }}>
          <Link to={paths.myProject(project.id)} className="pl-link">View project page</Link>
          {isPaidEligible(project) && <Link to={paths.review(project.id)} className="pl-link">Review promotion</Link>}
          <button type="button" className="pl-linkbtn" onClick={async () => { await repo.removeProject(project.id); await refresh(); }}>Remove</button>
        </p>
      </div>
    </li>
  );
}

export default function MyPage() {
  const { data: account, isLoading } = useAccount();
  const { data: projects = [] } = useProjects();
  const location = useLocation();
  usePageTitle(account?.businessName ?? "My page");
  if (isLoading) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
  if (!account) {
    return (
      <div className="pl-section"><div className="pl-wrap pl-narrow"><div className="pl-empty">
        <h1 className="pl-h2">You do not have a page yet.</h1>
        <p className="pl-muted">Add one finished job and save it. The page is free.</p>
        <Link to={paths.newProject()} className="pl-btn pl-btn-primary">Preview my project</Link>
      </div></div></div>
    );
  }
  const justSaved = Boolean((location.state as { saved?: boolean } | null)?.saved);
  return (
    <section className="pl-section">
      <div className="pl-wrap pl-narrow" style={{ maxWidth: 860 }}>
        <div className="pl-stack" style={{ marginBottom: 28 }}>
          <p className="pl-kicker">Free project page</p>
          <h1 className="pl-h1">{account.businessName}</h1>
          <p className="pl-muted">Saved in this browser as a test. It is not published and no one else can see it.</p>
        </div>
        {justSaved && <p className="pl-note" role="status" style={{ marginBottom: 20 }}>Saved to your free page. No card was needed.</p>}
        {projects.length === 0 ? (
          <div className="pl-empty">
            <h2 className="pl-h3">No projects on your page yet.</h2>
            <Link to={paths.newProject()} className="pl-btn pl-btn-primary">Add a project</Link>
          </div>
        ) : (
          <>
            <ul className="pl-list">{projects.map((p) => <Row key={p.id} project={p} />)}</ul>
            <p className="pl-actions" style={{ marginTop: 24 }}><Link to={paths.newProject()} className="pl-btn pl-btn-quiet">Add another project</Link></p>
          </>
        )}
      </div>
    </section>
  );
}

export function MyProject() {
  const { id } = useParams();
  const { data: projects, isLoading } = useProjects();
  const project = projects?.find((p) => p.id === id);
  const photoUrl = usePhotoUrl(project?.photoId);
  const beforeUrl = usePhotoUrl(project?.beforeId);
  usePageTitle(project?.projectType.trim() ?? "My project");
  if (isLoading) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
  if (!project) return <NotFound />;
  return (
    <section className="pl-section">
      <div className="pl-wrap pl-narrow" style={{ maxWidth: 860 }}>
        <p style={{ marginBottom: 12 }}><Link to={paths.myPage()} className="pl-link">My page</Link></p>
        <ProjectPageView model={pageFromDraft(project, photoUrl, beforeUrl)} heading="h1" />
        {isPaidEligible(project) && <p className="pl-actions" style={{ marginTop: 28 }}><Link to={paths.review(project.id)} className="pl-btn pl-btn-quiet">Review promotion</Link></p>}
      </div>
    </section>
  );
}
