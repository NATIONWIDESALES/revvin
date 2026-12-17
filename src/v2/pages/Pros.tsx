import { Link } from "react-router-dom";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Button } from "../ui";

export default function Pros() {
  usePageTitle("For contractors");
  return (
    <div className="r2-section"><div className="r2-wrap r2-narrow" style={{ display: "grid", gap: 20, justifyItems: "start" }}>
      <p className="r2-kicker r2-kicker-clay">For contractors</p>
      <h1 className="r2-h1">Your best job, in front of the whole neighbourhood.</h1>
      <p className="r2-lede">REVVIN publishes ads on its own Facebook and Instagram pages that feature a local contractor's finished job. Homeowners tap through to the project page and ask for a quote. The request goes to that contractor only. It is never shared and never resold.</p>
      <p className="r2-notice">The contractor side of this preview is built in the next step. For now, this is what a homeowner sees.</p>
      <Button asChild variant="secondary"><Link to={paths.explore()}>See the project pages</Link></Button>
    </div></div>
  );
}
