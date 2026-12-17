import { Link } from "react-router-dom";
import { paths } from "../config";
import { usePageTitle } from "../ui";

export default function NotFound() {
  usePageTitle("Page not found");
  return (
    <div className="pl-section"><div className="pl-wrap pl-narrow pl-stack">
      <h1 className="pl-h1">That page is not in the pilot.</h1>
      <p className="pl-lede">The address may be mistyped, or the page may not be built yet.</p>
      <p className="pl-actions"><Link to={paths.home()} className="pl-btn pl-btn-primary">Go to the pilot home</Link></p>
    </div></div>
  );
}
