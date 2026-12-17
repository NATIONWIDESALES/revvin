import type { AdCopy } from "../data/adcopy";
import type { Photo as PhotoData } from "../data/types";
import { formatDays } from "../lib/format";
import { Logo, Photo } from "../ui";

export interface AdModel {
  copy: AdCopy;
  photos: PhotoData[];
  business: { name: string; initials: string; logo?: string };
  kicker: string;
  cityLabel: string;
  completed: string;
  done: string;
  stayed: string;
  size: string;
  days: number | null;
}

function Slot({ photo, ratio, label }: { photo?: PhotoData; ratio: "3/2" | "1/1" | "4/3"; label: string }) {
  if (!photo) return <span className="r2-ad-slot" data-ratio={ratio}>{label}</span>;
  return <Photo src={photo.src} small={photo.small} sizes="380px" alt={photo.alt || label} ratio={ratio} sample={!photo.own} eager />;
}

function Band({ business }: { business: AdModel["business"] }) {
  return (
    <div className="r2-ad-band">
      <Logo contractor={business} small />
      <span className="r2-ad-band-name">{business.name || "Your business"}</span>
      <span className="r2-ad-band-mark">REVVIN</span>
    </div>
  );
}

/** The ad as it would sit in a Facebook or Instagram feed. A picture of an ad: nothing here is clickable. */
export function FeedAd({ model }: { model: AdModel }) {
  const [hero, ...rest] = model.photos;
  return (
    <div className="r2-ad" role="group" aria-label="Feed ad preview">
      <div className="r2-ad-top">
        <span className="r2-ad-avatar" aria-hidden="true">R</span>
        <p><strong>REVVIN</strong><span>Sponsored</span></p>
      </div>
      <p className="r2-ad-copy">{model.copy.primary}</p>
      <div className="r2-ad-photos">
        <Slot photo={hero} ratio="3/2" label="Your best photo goes here" />
        <div className="r2-ad-shots">{[0, 1, 2].map((i) => <Slot key={i} photo={rest[i]} ratio="1/1" label={`Photo ${i + 2}`} />)}</div>
      </div>
      <div className="r2-ad-done">
        <p className="r2-kicker">Recently completed</p>
        <p className="r2-ad-title">{model.copy.headline}</p>
        {model.copy.meta.length > 0 && <p className="r2-ad-meta">{model.copy.meta.join(" · ")}</p>}
      </div>
      <Band business={model.business} />
      <div className="r2-ad-foot"><span>revvin.co</span><span className="r2-ad-btn">{model.copy.cta}</span></div>
    </div>
  );
}

/** The same job as a full-height story or Reel frame. */
export function StoryAd({ model }: { model: AdModel }) {
  const hero = model.photos[0];
  return (
    <div className="r2-story-ad" role="group" aria-label="Story and Reel preview">
      {hero ? <Photo src={hero.src} small={hero.small} sizes="200px" alt={hero.alt || "Finished job"} sample={!hero.own} eager className="r2-story-photo" /> : <span className="r2-ad-slot r2-story-photo">Your best photo goes here</span>}
      <p className="r2-story-top"><strong>REVVIN</strong><span>Sponsored</span></p>
      <div className="r2-story-bottom">
        <p className="r2-kicker">Recently completed</p>
        <p className="r2-ad-title">{model.copy.headline}</p>
        <Band business={model.business} />
        <span className="r2-ad-btn">{model.copy.cta}</span>
      </div>
    </div>
  );
}

/** The project page the ad opens. Only this company's request button is on it. */
export function DestinationPreview({ model }: { model: AdModel }) {
  const name = model.business.name || "Your business";
  return (
    <div className="r2-dest" role="group" aria-label="Project page preview">
      <Slot photo={model.photos[0]} ratio="3/2" label="Your best photo goes here" />
      <div className="r2-dest-body">
        <p className="r2-kicker r2-kicker-clay">{model.kicker}</p>
        <p className="r2-dest-title">{model.copy.headline}</p>
        <p className="r2-small r2-muted">{model.cityLabel ? `${model.cityLabel}. ` : ""}Completed {model.completed} by {name}.</p>
        <p className="r2-dest-h">What we did</p>
        <p className="r2-small">{model.done || "What you write about the job shows here."}</p>
        {model.stayed && <><p className="r2-dest-h">What stayed</p><p className="r2-small">{model.stayed}</p></>}
        {(model.days || model.size) && (
          <dl className="r2-dest-facts">
            {model.days ? <div><dt>Time on site</dt><dd>{formatDays(model.days)}</dd></div> : null}
            {model.size ? <div><dt>Size</dt><dd>{model.size}</dd></div> : null}
          </dl>
        )}
        <span className="r2-ad-btn r2-ad-btn-block">Request a quote from {name}</span>
        <p className="r2-small r2-muted">Only {name} receives this request.</p>
      </div>
    </div>
  );
}

export function AdPreviews({ model, story = true }: { model: AdModel; story?: boolean }) {
  return (
    <div className="r2-previews">
      <figure className="r2-preview"><figcaption>Feed ad</figcaption><FeedAd model={model} /></figure>
      {story && <figure className="r2-preview r2-preview-story"><figcaption>Story and Reel</figcaption><StoryAd model={model} /></figure>}
      <figure className="r2-preview"><figcaption>The page it links to</figcaption><DestinationPreview model={model} /></figure>
    </div>
  );
}
