import { Star } from "lucide-react";
import type { Catalog } from "../data/hooks";
import type { Project, Review } from "../data/types";
import { formatDate } from "../lib/format";
import { SampleBadge, Tag } from "./primitives";

/** A rating as five marks plus words, so it never depends on colour or shape alone. */
export function Rating({ value }: { value: number }) {
  return (
    <span className="r2-rating">
      <span aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={18} strokeWidth={1.5} data-on={n <= value} />)}</span>
      <span>{value} out of 5</span>
    </span>
  );
}

const firstName = (name: string) => name.trim().split(/\s+/)[0];

/** Reviews exist only for jobs won through a REVVIN request, which is what the tag says. */
export function ReviewList({ reviews, projects, heading: Heading = "h3" }: { reviews: Review[]; projects?: Project[]; catalog?: Catalog; heading?: "h3" | "h4" }) {
  return (
    <ul className="r2-reviews">
      {reviews.map((r) => {
        const project = projects?.find((p) => p.id === r.projectId);
        return (
          <li key={r.id}>
            <div className="r2-tags"><Rating value={r.rating ?? 0} /><Tag tone="verified">Verified REVVIN job</Tag>{r.sample && <SampleBadge>Sample review</SampleBadge>}</div>
            <Heading className="r2-sr">Review by {firstName(r.homeownerName)}</Heading>
            <blockquote>{r.comment}</blockquote>
            <p className="r2-small r2-muted">{firstName(r.homeownerName)}, {formatDate(r.submittedAt ?? r.requestedAt)}{project ? `. About: ${project.title}.` : "."}</p>
          </li>
        );
      })}
    </ul>
  );
}
