import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { paths } from "../config";
import { useTrack } from "../data/hooks";
import { businessSource } from "../data/session";
import { companyOf, PAVING_SAMPLE, placeOf } from "../data/catalog";
import { firstSentence } from "../data/model";
import { SponsoredAd, usePageTitle } from "../ui";

export default function Pros() {
  usePageTitle("Turn your last job into your next ad");
  const [params] = useSearchParams();
  const track = useTrack();
  // Counts one landing for this browser's anonymous id. The source is one of three fixed words.
  useEffect(() => { track.business("landing", businessSource(params.get("src"))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const sample = PAVING_SAMPLE;
  const ad = { business: companyOf(sample)?.name ?? "", headline: sample.title, body: firstSentence(sample.done), destination: paths.workDetail(sample.slug), area: placeOf(sample) };
  return (
    <>
      <section className="pl-hero">
        <div className="pl-wrap pl-lead pl-lead-ad">
          <div className="pl-lead-copy">
            <p className="pl-kicker">For businesses</p>
            <h1 className="pl-lead-title">Turn your last job into your next ad.</h1>
            <p className="pl-lede">Add one finished job. See its page and its ad before you sign in or pay anything.</p>
            <p className="pl-actions"><Link to={paths.newProject()} className="pl-btn pl-btn-primary">Preview my project</Link></p>
            <p className="pl-small pl-muted">Any trade. No sign-in, card or client list.</p>
          </div>
          <div className="pl-lead-fig">
            <SponsoredAd ad={ad} photo={sample.hero} badge="Sample" open={{ to: paths.workDetail(sample.slug) }} />
          </div>
        </div>
      </section>

      <section className="pl-section">
        <div className="pl-wrap pl-stack-lg">
          <h2 className="pl-h2">How it works</h2>
          <ol className="pl-steps">
            <li><div><strong>Add one photo and what you did.</strong><span className="pl-muted">A few short fields. No street address.</span></div></li>
            <li><div><strong>See it privately.</strong><span className="pl-muted">The project page and the ad, built only from what you typed.</span></div></li>
            <li><div><strong>Save it free.</strong><span className="pl-muted">Your page stays up with or without an ad.</span></div></li>
          </ol>
        </div>
      </section>

      <section className="pl-section">
        <div className="pl-wrap pl-split pl-split-top">
          <div className="pl-stack">
            <h2 className="pl-h2">The project page is free.</h2>
            <p className="pl-muted">It shows the job, your business name and a request form that belongs to that project. No card is needed to save it.</p>
          </div>
          <div className="pl-stack">
            <h2 className="pl-h2">Paid promotion starts with Phoenix-area roofers.</h2>
            <p className="pl-muted">One price, shown in full before sign-in. Other trades and areas get free pages for now.</p>
            <p><Link to={paths.roofersPhoenix()} className="pl-link">See the Phoenix roofing offer</Link></p>
          </div>
        </div>
      </section>
    </>
  );
}
