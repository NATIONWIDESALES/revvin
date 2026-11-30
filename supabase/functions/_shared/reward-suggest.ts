// Pure, no Deno globals: imported by the app (src/lib/rewardSuggest.ts) and by edge functions.
/** Suggested starting reward by trade, an editable default. Values set by the owner (2026-11-30). */
export const SUGGESTED_REWARDS: Record<string, number> = {
  "Roofing": 250, "Solar": 500, "HVAC": 150, "Plumbing": 100, "Electrical": 100, "Remodeling": 250,
  "Painting": 100, "Flooring": 100, "Landscaping": 75, "Tree Service": 75, "Cleaning": 50,
  "Handyman": 50, "Pest Control": 50,
};
export const DEFAULT_SUGGESTED_REWARD = 100;

export const suggestedRewardFor = (category: string | null | undefined): number =>
  SUGGESTED_REWARDS[String(category ?? "").trim()] ?? DEFAULT_SUGGESTED_REWARD;

/** Three quick picks around the suggestion: one step below, the suggestion, one step above. */
export function rewardChips(suggested: number): number[] {
  const step = suggested >= 250 ? 100 : suggested >= 100 ? 50 : 25;
  return [Math.max(25, suggested - step), suggested, suggested + step];
}

const AMOUNT = /\$?\s*([0-9][0-9,]*(?:\.[0-9]+)?)/g;

/** Null when the reward is usable, otherwise a friendly message. Non-cash rewards like "$25 gift card" or "Free gutter cleaning" pass. */
export function rewardProblem(text: string): string | null {
  const v = String(text ?? "").trim();
  if (!v) return "Enter the reward you pay, for example $100.";
  const amounts = [...v.matchAll(AMOUNT)].map((m) => Number(m[1].replace(/,/g, "")));
  if (amounts.length > 0 && Math.max(...amounts) <= 1) return "That reward looks too small to motivate anyone. Try an amount like $50 or $100.";
  if (amounts.length === 0) {
    const words = v.split(/\s+/).filter((w) => /[a-z]{3,}/i.test(w));
    if (words.length < 2) return "Describe the reward, for example $100 or a $25 gift card.";
  }
  return null;
}
