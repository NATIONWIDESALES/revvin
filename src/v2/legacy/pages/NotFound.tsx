import { Link } from "react-router-dom";
import { path } from "../ui";

export default function NotFound() {
  return (
    <section className="v2-wrap v2-section v2-narrow">
      <p className="v2-eyebrow">Not in this demo</p>
      <h1 className="v2-display v2-display-sm">That page is not here.</h1>
      <p className="v2-lede">The link may be mistyped, or it pointed to something that only existed before a reload.</p>
      <p><Link to={path()} className="v2-btn">Browse projects</Link></p>
    </section>
  );
}
