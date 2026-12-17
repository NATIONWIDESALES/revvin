import { Link } from "react-router-dom";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button } from "../ui";

export default function NotFound({ title = "Page not found", children = "That page is not part of this preview." }: { title?: string; children?: string }) {
  usePageTitle(title);
  return (
    <div className="r2-section"><div className="r2-wrap r2-narrow" style={{ display: "grid", gap: 16, justifyItems: "start" }}>
      <h1 className="r2-h1">{title}</h1>
      <p className="r2-lede">{children}</p>
      <Button asChild><Link to={paths.explore()}>Explore projects</Link></Button>
    </div></div>
  );
}

export function Loading() {
  return <div className="r2-section" aria-busy="true"><div className="r2-wrap"><div className="r2-skeleton" /><p className="r2-sr">Loading</p></div></div>;
}
