import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { paths } from "../config";
import { metroName, tradeName } from "../data/catalog";
import { useServer } from "../data/hooks";
import { Badge, usePageTitle } from "../ui";
import NotFound from "./NotFound";
import { ApprovedCard } from "./Work";

/** A free portfolio: who the business is, where it works and its approved projects. */
export default function Business() {
  const { slug = "" } = useParams();
  const server = useServer();
  const { data, isLoading, error } = useQuery({ queryKey: ["pilot", "srv", "business", slug], queryFn: () => server.publicBusiness(slug), staleTime: 0, enabled: /^[a-z0-9-]{3,80}$/.test(slug) });
  usePageTitle(data?.name ?? "Business");
  if (isLoading) return <div className="pl-section" aria-busy="true" style={{ minHeight: "50vh" }} />;
  if (error) return <div className="pl-section"><div className="pl-wrap pl-narrow"><p className="pl-error" role="alert">This page could not be loaded. Reload to try again.</p></div></div>;
  if (!data) return <NotFound />;
  const first = data.projects[0];
  return (
    <section className="pl-section">
      <div className="pl-wrap">
        <div className="pl-stack" style={{ marginBottom: 36, maxWidth: 680 }}>
          <p className="pl-kicker">{[tradeName(data.trade), metroName(data.metro)].filter(Boolean).join(" in ")}</p>
          <h1 className="pl-h1">{data.name}</h1>
          {data.fixture && <p><Badge>Fictional test business</Badge></p>}
          {data.service_areas.length > 0 && <p className="pl-lede">Works in {data.service_areas.join(", ")}.</p>}
          {first && <p className="pl-actions"><Link to={`${paths.workDetail(first.slug)}?src=business_page`} className="pl-btn pl-btn-primary">Request an estimate</Link></p>}
          <p className="pl-small pl-muted">Requests start from a finished project, so the business knows what you have in mind.</p>
        </div>
        <h2 className="pl-h2" style={{ marginBottom: 20 }}>Approved projects</h2>
        <div className="pl-grid">{data.projects.map((p) => <ApprovedCard key={p.slug} project={p} />)}</div>
      </div>
    </section>
  );
}
