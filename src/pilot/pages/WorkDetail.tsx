import { Link, useParams } from "react-router-dom";
import { paths } from "../config";
import { findWork, metroOf, pageFromSample } from "../data/catalog";
import { ProjectPageView, usePageTitle } from "../ui";
import NotFound from "./NotFound";

export default function WorkDetail() {
  const { slug } = useParams();
  const project = findWork(slug);
  usePageTitle(project?.title ?? "Page not found");
  if (!project) return <NotFound />;
  return (
    <section className="pl-section">
      <div className="pl-wrap pl-narrow" style={{ maxWidth: 860 }}>
        <p style={{ marginBottom: 12 }}><Link to={paths.work({ trade: project.tradeSlug, metro: metroOf(project) })} className="pl-link">More work like this</Link></p>
        <ProjectPageView model={pageFromSample(project)} heading="h1" />
        <p className="pl-note" style={{ marginTop: 28 }}>This is sample work with an invented company. Request forms open when real, approved projects are shown.</p>
      </div>
    </section>
  );
}
