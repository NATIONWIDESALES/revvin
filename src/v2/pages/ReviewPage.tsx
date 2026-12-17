import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { useCatalog, useRepo, useReviewPage } from "../data/hooks";
import { FormError } from "../data/pro";
import { validateReview, type ReviewErrors } from "../data/validation";
import { usePageTitle } from "../Shell";
import { Button, Photo, Rating, TextAreaField } from "../ui";
import NotFound, { Loading } from "./NotFound";

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/** The page a homeowner opens from a contractor's review request. One review per link. */
export default function ReviewPage() {
  const { token } = useParams();
  const repo = useRepo();
  const catalog = useCatalog();
  const { data, isLoading } = useReviewPage(token);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [errors, setErrors] = useState<ReviewErrors>({});
  const [failure, setFailure] = useState("");
  usePageTitle(data ? `Review ${data.contractor.name}` : "Leave a review", "Leave a review for a job done through REVVIN.");
  const save = useMutation({
    mutationFn: () => repo.submitReview(token ?? "", { rating, comment }),
    onError: (e) => { if (e instanceof FormError) setErrors(e.errors as ReviewErrors); else setFailure(e instanceof Error ? e.message : "The review could not be saved."); },
  });

  if (!catalog || isLoading) return <Loading />;
  if (!data) return <NotFound title="Review link not found">This link is not valid, or it belongs to a preview session that has ended.</NotFound>;
  const { review, contractor, project, googleReviewUrl } = data;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (save.isPending) return;
    setFailure("");
    const found = validateReview({ rating, comment });
    setErrors(found);
    if (Object.keys(found).length === 0) save.mutate();
  };

  return (
    <div className="r2-section"><div className="r2-wrap r2-narrow" style={{ display: "grid", gap: 24 }}>
      {review.status === "submitted" ? (
        <div style={{ display: "grid", gap: 16, justifyItems: "start" }} role="status">
          <p className="r2-kicker r2-kicker-clay">Verified REVVIN job</p>
          <h1 className="r2-h1">Thank you, {review.homeownerName.split(" ")[0]}.</h1>
          <p className="r2-lede">Your review of {contractor.name} is saved and shows on {project ? "the project page and " : ""}their REVVIN page.</p>
          <div className="r2-panel" style={{ width: "100%" }}><Rating value={review.rating ?? 0} /><blockquote className="r2-quote">{review.comment}</blockquote></div>
          {googleReviewUrl && (
            <div style={{ display: "grid", gap: 8, justifyItems: "start" }}>
              <p>{contractor.name} would also value a review on Google.</p>
              <a className="r2-btn r2-btn-secondary" href={googleReviewUrl} target="_blank" rel="noopener noreferrer">Leave a Google review too</a>
              <p className="r2-small r2-muted">Opens Google in a new tab. REVVIN does not see what you write there.</p>
            </div>
          )}
        </div>
      ) : (
        <>
          <header style={{ display: "grid", gap: 12 }}>
            <p className="r2-kicker r2-kicker-clay">Verified REVVIN job</p>
            <h1 className="r2-h1">How did {contractor.name} do?</h1>
            <p className="r2-lede">{review.homeownerName.split(" ")[0]}, you asked {contractor.name} for a quote through REVVIN and they did the work. A short, honest review helps the next homeowner.</p>
          </header>
          {project && (
            <div className="r2-item">
              <Photo src={project.hero.src} alt={project.hero.alt} ratio="4/3" sample={!project.hero.own} className="r2-item-photo" />
              <div className="r2-item-body"><p className="r2-kicker">The job you saw</p><p className="r2-item-title">{project.title}</p><p className="r2-small r2-muted">{catalog.cityLabel(project.citySlug)}</p></div>
            </div>
          )}
          <form className="r2-form" onSubmit={submit} noValidate>
            {failure && <p className="r2-notice r2-notice-error" role="alert">{failure}</p>}
            <fieldset className="r2-fieldset">
              <legend>Your rating</legend>
              <div className="r2-rate" role="radiogroup" aria-label="Your rating, from 1 to 5" aria-invalid={errors.rating ? true : undefined}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} data-checked={rating === n}>
                    <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => { setRating(n); setErrors((e) => ({ ...e, rating: undefined })); }} />
                    <span className="r2-rate-n">{n}</span><span className="r2-rate-w">{WORDS[n]}</span>
                  </label>
                ))}
              </div>
              {errors.rating && <p className="r2-error">{errors.rating}</p>}
            </fieldset>
            <TextAreaField label="Your review" name="comment" value={comment} onChange={(v) => { setComment(v); setErrors((e) => ({ ...e, comment: undefined })); }} error={errors.comment} maxLength={600}
              hint="What was the work, and how did it go? Your first name is shown with it." />
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving" : "Post my review"}</Button>
            <p className="r2-small r2-muted">Your review is shown on REVVIN with your first name and the tag "Verified REVVIN job". This link works once.</p>
          </form>
        </>
      )}
    </div></div>
  );
}
