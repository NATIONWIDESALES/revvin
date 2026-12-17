/**
 * Ad copy from the facts a contractor enters. This is a plain template for now.
 * AdWriter is the seam: a model-backed writer can replace templateWriter without touching a page.
 */
export interface AdFacts {
  businessName: string;
  title: string;
  /** "paver patio", "roof replacement" */
  singular: string;
  cityName: string;
  cityLabel: string;
  size?: string;
  days?: number;
}

export interface AdCopy {
  /** The one line above the photos. */
  primary: string;
  /** Title of the "Recently completed" block. */
  headline: string;
  /** Size, days and area, in that order, leaving out what was not given. */
  meta: string[];
  cta: "Get a quote";
}

export type AdWriter = (facts: AdFacts) => AdCopy;

const article = (word: string) => (/^[aeiou]/i.test(word) ? "An" : "A");
const days = (n: number) => (n === 1 ? "1 day" : `${n} days`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const templateWriter: AdWriter = (f) => {
  const name = f.businessName.trim() || "Your business";
  const kind = f.singular || "job";
  const where = f.cityName ? ` in ${f.cityName}` : "";
  const size = f.size?.trim();
  const hasDays = Number.isInteger(f.days) && (f.days as number) > 0;
  const subject = size ? `${article(size)} ${size} ${kind}${where}` : `${article(kind)} ${kind}${where}`;
  const primary = hasDays ? `${subject}, finished in ${days(f.days as number)}. Work by ${name}.` : `${subject}, just finished. Work by ${name}.`;
  return {
    primary,
    headline: f.title.trim() || cap(`${kind}${where}`),
    meta: [size ?? "", hasDays ? days(f.days as number) : "", f.cityLabel].filter(Boolean),
    cta: "Get a quote",
  };
};
