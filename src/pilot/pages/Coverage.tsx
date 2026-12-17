import { useState } from "react";

/** Generic parts of the Phoenix area, placed roughly. Not a map, not a targeting tool. */
const AREAS: { id: string; name: string; x: number; y: number; note: string }[] = [
  { id: "north", name: "North Phoenix", x: 150, y: 62, note: "Tile and shingle roofs on older single-storey homes are common here." },
  { id: "scottsdale", name: "Scottsdale", x: 232, y: 86, note: "Many tile roofs. Underlayment work is a frequent job." },
  { id: "glendale", name: "Glendale", x: 78, y: 104, note: "A mix of shingle and flat roofs." },
  { id: "central", name: "Central Phoenix", x: 150, y: 132, note: "Older homes, with more flat and foam roofs." },
  { id: "tempe", name: "Tempe", x: 214, y: 162, note: "Smaller lots, with shingle and tile roofs." },
  { id: "mesa", name: "Mesa", x: 276, y: 168, note: "Mostly tile and shingle roofs." },
  { id: "chandler", name: "Chandler", x: 236, y: 214, note: "Newer tile roofs, many now due for underlayment." },
  { id: "ahwatukee", name: "Ahwatukee", x: 158, y: 204, note: "Tile roofs from the same building years." },
];

/** An illustration of where a promotion could be shown. Approximate on purpose: no homes, no radius, no reach figure. */
export default function Coverage({ projectArea, areaLabel }: { projectArea: string; areaLabel: string }) {
  const match = AREAS.find((a) => projectArea.toLowerCase().includes(a.name.toLowerCase().replace("central ", "")))?.id ?? null;
  const [picked, setPicked] = useState<string | null>(match);
  const area = AREAS.find((a) => a.id === picked) ?? null;
  return (
    <figure className="pl-cover" aria-label="Example coverage illustration">
      <figcaption className="pl-cover-cap"><span className="pl-badge">Example coverage</span><span className="pl-small pl-muted">Illustration only. No ads run here.</span></figcaption>
      <svg viewBox="0 0 340 260" role="group" aria-label={`Parts of ${areaLabel}`}>
        <path d="M40 96 C52 40 132 18 196 28 C262 38 318 82 312 150 C306 214 258 246 186 242 C112 238 28 196 40 96 Z" className="pl-cover-shape" />
        <path d="M58 120 C120 108 220 150 300 132" className="pl-cover-line" />
        <path d="M168 34 C160 100 176 180 164 238" className="pl-cover-line" />
        {AREAS.map((a) => (
          <g key={a.id} className="pl-cover-mark" data-on={picked === a.id || undefined} data-project={match === a.id || undefined}>
            <circle cx={a.x} cy={a.y} r={picked === a.id ? 13 : 9} />
            <text x={a.x} y={a.y + 26} textAnchor="middle">{a.name}</text>
            <circle cx={a.x} cy={a.y} r="24" className="pl-cover-hit" role="button" tabIndex={0} aria-label={a.name} aria-pressed={picked === a.id}
              onClick={() => setPicked(a.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPicked(a.id); } }} />
          </g>
        ))}
      </svg>
      <div className="pl-cover-note" aria-live="polite">
        {area ? (
          <>
            <p><strong>{area.name}</strong>{match === area.id ? ". The general area of this project." : ""}</p>
            <p className="pl-small">{area.note}</p>
            <p className="pl-small pl-muted">People in and around this part of {areaLabel} could be shown the ad. The area is approximate and no number of people is promised.</p>
          </>
        ) : <p className="pl-small pl-muted">Tap an area to see how it relates to the promotion.</p>}
      </div>
    </figure>
  );
}
