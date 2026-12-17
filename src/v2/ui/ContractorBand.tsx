import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Catalog } from "../data/hooks";
import type { Contractor } from "../data/types";
import { paths } from "../lib/paths";
import { SampleBadge, VerifiedTag } from "./primitives";
import { cn } from "@/lib/utils";

export function Logo({ contractor, large, small }: { contractor: Pick<Contractor, "initials" | "logo">; large?: boolean; small?: boolean }) {
  return (
    <span className={cn("r2-logo", large && "r2-logo-lg", small && "r2-logo-sm")} aria-hidden="true">
      {contractor.logo ? <img src={contractor.logo} alt="" /> : contractor.initials}
    </span>
  );
}

/** Who did the work. "Verified on REVVIN" shows only for companies marked verified. */
export function ContractorBand({ contractor, catalog, children, heading: Heading = "h2" }: { contractor: Contractor; catalog: Catalog; children?: ReactNode; heading?: "h2" | "h3" }) {
  const trades = contractor.tradeSlugs.map((t) => catalog.trade(t)?.name ?? "").filter(Boolean);
  return (
    <section className="r2-band" aria-label={`Work by ${contractor.name}`}>
      <div className="r2-band-top">
        <Logo contractor={contractor} />
        <div>
          <p className="r2-kicker">Work by</p>
          <Heading className="r2-band-name"><Link to={paths.company(contractor.slug)}>{contractor.name}</Link></Heading>
          <p className="r2-small r2-muted">{trades.join(", ")}</p>
        </div>
      </div>
      <div className="r2-tags">
        {contractor.verified && <VerifiedTag />}
        {contractor.sample && <SampleBadge>Sample company</SampleBadge>}
      </div>
      {children}
    </section>
  );
}
