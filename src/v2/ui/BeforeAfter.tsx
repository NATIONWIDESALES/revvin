import { useState, type CSSProperties } from "react";
import type { Photo } from "../data/types";
import { SampleBadge, Tag } from "./primitives";

/** Drag, tap or use the arrow keys to compare the two photos. */
export function BeforeAfter({ before, after }: { before: Photo; after: Photo }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="r2-ba" style={{ "--pos": `${pos}%` } as CSSProperties}>
      <img src={after.src} srcSet={after.small ? `${after.small} 840w, ${after.src} 1400w` : undefined} sizes={after.small ? "(min-width: 960px) 760px, 100vw" : undefined} alt={`After: ${after.alt}`} loading="lazy" decoding="async" />
      <img className="r2-ba-before" src={before.src} alt={`Before: ${before.alt}`} loading="lazy" decoding="async" />
      <span className="r2-ba-line" aria-hidden="true" />
      <Tag className="r2-ba-l">Before</Tag>
      <Tag className="r2-ba-r">After</Tag>
      <SampleBadge>Sample photos</SampleBadge>
      <input type="range" min={0} max={100} step={1} value={pos} onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Compare before and after" aria-valuetext={`${pos} percent before, ${100 - pos} percent after`} />
    </div>
  );
}
