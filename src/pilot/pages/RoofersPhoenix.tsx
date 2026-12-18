import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { paths } from "../config";
import { useTrack } from "../data/hooks";
import { businessSource } from "../data/session";
import { TILE_SAMPLE } from "../data/catalog";
import { useOffer } from "../data/hooks";
import { formatUsd } from "../data/offers";
import { OfferBox, Photo, usePageTitle } from "../ui";

/** "$350": the short form used beside the full price, which always carries US$. */
const shortUsd = (cents: number) => formatUsd(cents).replace(/^US/, "");

export default function RoofersPhoenix() {
  usePageTitle("Put your last roof to work");
  const [params] = useSearchParams();
  const track = useTrack();
  // Counts one landing for this browser's anonymous id. The source is one of three fixed words.
  useEffect(() => { track.business("landing", businessSource(params.get("src"))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const offer = useOffer();
  return (
    <>
      <section className="pl-hero">
        <div className="pl-wrap pl-lead">
          <div className="pl-lead-copy">
            <p className="pl-kicker">For Phoenix-area roofers</p>
            <h1 className="pl-lead-title">Put your last roof to work.</h1>
            <p className="pl-lede">Show homeowners what you fixed, even when the roof looks the same.</p>
            <p className="pl-actions">
              <Link to={paths.newProject("phoenix-roofing")} className="pl-btn pl-btn-primary">Preview my project</Link>
              <Link to={paths.sample()} className="pl-link">See a sample project</Link>
            </p>
            <div className="pl-priceline" data-testid="priceline" aria-busy={offer ? undefined : true}>
              {offer && <>
                <p><strong>Free project page</strong> · Optional {offer.activeDays}-day promotion <strong>{formatUsd(offer.priceCents)}</strong> once</p>
                <p className="pl-small pl-muted">{shortUsd(offer.adsCents)} ad spend + {shortUsd(offer.feeCents)} REVVIN fee. {offer.activeDays === 7 ? "Seven" : offer.activeDays} active days. No subscription.</p>
              </>}
            </div>
            <p className="pl-small pl-muted">No sign-in, phone call, card or client list to see a private preview.</p>
          </div>
          <figure className="pl-lead-fig">
            <Photo src={TILE_SAMPLE.hero.src} small={TILE_SAMPLE.hero.small} alt="Terracotta tile roof on a single storey house, seen close" ratio="4/3" focus="roof" eager badge="Sample photo" sizes="100vw" />
            <figcaption className="pl-caption">New underlayment, original tile. From the street it looks unchanged.</figcaption>
          </figure>
        </div>
      </section>

      <section className="pl-section">
        <div className="pl-wrap pl-split pl-split-top">
          <div className="pl-stack">
            <h2 className="pl-h2">One price. All of it shown here.</h2>
            <p className="pl-muted">You pay once for one project. Most of it is the ad budget. The rest is our fee for setting up and checking the ad.</p>
            <p className="pl-note">The project page is free. Save it without a card, with or without an ad.</p>
          </div>
          {offer ? <OfferBox offer={offer} /> : <div className="pl-offer" aria-busy="true" style={{ minHeight: 320 }} />}
        </div>
      </section>

      <section className="pl-section">
        <div className="pl-wrap pl-stack-lg">
          <h2 className="pl-h2">Three steps, about three minutes</h2>
          <ol className="pl-steps">
            <li><div><strong>Add one photo and what you did.</strong><span className="pl-muted">What was wrong, what you replaced, what you kept.</span></div></li>
            <li><div><strong>See the page and the ad.</strong><span className="pl-muted">Privately, built only from what you typed.</span></div></li>
            <li><div><strong>Save it free, or review the promotion.</strong><span className="pl-muted">Nothing runs until you approve it.</span></div></li>
          </ol>
          <p className="pl-actions"><Link to={paths.newProject("phoenix-roofing")} className="pl-btn pl-btn-primary">Preview my project</Link></p>
        </div>
      </section>
    </>
  );
}
