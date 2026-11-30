// Upgrade prompts shown only when a real condition is true. Pure and shared.
export interface UpgradeSignals { pro: boolean; delayed_quotes: number; published_reviews: number; photos: number; contacts: number; launch_used: boolean }
export type PromptLabel = "first_look_delay" | "profile_limit" | "customer_cap" | "launch_used";
export interface Prompt { label: PromptLabel; text: string; feature: string }

export function upgradePrompts(s: UpgradeSignals | null, limits: { photos: number; reviewsShown: number; contacts: number }): Prompt[] {
  if (!s || s.pro) return [];
  const out: Prompt[] = [];
  if (s.delayed_quotes > 0) out.push({ label: "first_look_delay", feature: "First look at marketplace quote requests", text: `${s.delayed_quotes === 1 ? "A marketplace quote request" : `${s.delayed_quotes} marketplace quote requests`} reached you 2 hours after Pro businesses saw ${s.delayed_quotes === 1 ? "it" : "them"}.` });
  const overReviews = s.published_reviews > limits.reviewsShown, overPhotos = s.photos > limits.photos;
  if (overReviews || overPhotos) {
    const parts = [overReviews ? `${s.published_reviews} reviews` : "", overPhotos ? `${s.photos} photos` : ""].filter(Boolean).join(" and ");
    out.push({ label: "profile_limit", feature: "Full marketplace profile: cover photo, photo gallery, all reviews with stars, quote requests, featured placement, no competitors on your page", text: `You have ${parts}. Your Free profile shows ${overReviews ? `${limits.reviewsShown} reviews` : ""}${overReviews && overPhotos ? " and " : ""}${overPhotos ? `${limits.photos} photos` : ""}.` });
  }
  if (s.contacts >= Math.floor(limits.contacts * 0.9)) out.push({ label: "customer_cap", feature: "Unlimited customers", text: `You have ${s.contacts} of ${limits.contacts} customers allowed on Free.` });
  if (s.launch_used) out.push({ label: "launch_used", feature: "Unlimited launch campaigns", text: "You have used your Free launch campaign." });
  return out;
}
