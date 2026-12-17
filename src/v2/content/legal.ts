/** Draft text for REVVIN 2.0. None of it is in force, and all of it needs a lawyer's review before launch. */
export interface LegalDoc { slug: string; title: string; summary: string; description: string; sections: { heading: string; body: string[] }[] }

export const DRAFT_NOTICE = "Draft for lawyer review. This text is not in force and may change before REVVIN 2.0 launches.";

export const HOW_IT_WORKS: LegalDoc = {
  slug: "how-it-works", title: "How REVVIN works for homeowners",
  summary: "REVVIN shows finished jobs by local contractors. If you like one, you ask that company for a quote. Nobody else gets your request.",
  description: "How REVVIN works for homeowners: see finished local jobs, ask the company that did the work for a quote, and know who gets your details.",
  sections: [
    { heading: "What you are looking at", body: [
      "Every project on REVVIN is a job a contractor says they finished. The page shows the city, the month, what was done and what was kept. It never shows a street address.",
      "Some projects are shown to you as ads on REVVIN's Facebook and Instagram pages. Those are paid for by the contractor and say \"Featured by REVVIN\" on the project page. Paying for an ad does not change what the page says about the job.",
    ] },
    { heading: "Who gets your request", body: [
      "When you ask for a quote, your request goes to the one company named on the button. REVVIN does not send it to other companies and does not sell it.",
      "REVVIN keeps a copy so the company can answer you and so we can count how many requests an ad produced. The company may contact you about that request by the phone number or email you gave.",
    ] },
    { heading: "What REVVIN does not do", body: [
      "REVVIN does not do the work, set the price or guarantee the result. Your agreement for any job is with the contractor.",
      "\"Verified on REVVIN\" means REVVIN checked that the business exists and is who it says it is. It is not a rating and not a promise about workmanship. Check licences, insurance and references yourself, as you would with any contractor.",
    ] },
    { heading: "Reviews", body: [
      "A review on REVVIN can only be left through a link the contractor sends after a job that started with a REVVIN request. That is what \"Verified REVVIN job\" means. Contractors cannot write, edit or remove reviews.",
    ] },
    { heading: "If something is wrong", body: [
      "If a project page shows your home and you did not agree to it, tell REVVIN and it will be taken down while we look into it. Contact details for this will be added before launch.",
    ] },
  ],
};

export const LEGAL_DOCS: LegalDoc[] = [
  {
    slug: "promotion-agreement", title: "Contractor promotion agreement",
    summary: "What a contractor agrees to when they pay for a Boost, and what REVVIN agrees to in return.",
    description: "Draft contractor promotion agreement for REVVIN Boosts: what is bought, how the money is split, refunds and what REVVIN does not promise.",
    sections: [
      { heading: "What you are buying", body: [
        "A Boost is one ad campaign for one finished job, run from REVVIN's own Facebook and Instagram pages for the number of days shown at checkout, plus the project page the ad links to.",
        "The price is split into ad money, which REVVIN spends on the ad platform, and REVVIN's fee. Both amounts are shown before you pay.",
      ] },
      { heading: "What you confirm", body: [
        "You own the photos or have permission to use them in advertising.",
        "The homeowner agreed to the job being shown. You will keep a record of that agreement and give it to REVVIN if asked.",
        "What you say about the job is true: the work, the size, the time it took and the city.",
      ] },
      { heading: "Review, changes and stopping", body: [
        "REVVIN and the ad platform review each ad before it runs. REVVIN may ask for changes, decline an ad, or pause or stop one that breaks these terms or the platform's rules.",
        "You may ask REVVIN to pause or stop your ad at any time.",
      ] },
      { heading: "Requests", body: [
        "Every quote request that comes from your ad or your page goes to you only. REVVIN does not share it with other contractors or resell it.",
        "You agree to contact homeowners only about the request they made, and to stop if they ask.",
      ] },
      { heading: "No guarantee", body: [
        "REVVIN does not guarantee a number of views, clicks, requests or jobs. An ad can run in full and produce no requests.",
      ] },
      { heading: "No contract term", body: [
        "A Boost is a single payment. Nothing renews unless you choose a monthly plan, and a monthly plan can be stopped at any time.",
      ] },
    ],
  },
  {
    slug: "photo-consent", title: "Photo and job consent",
    summary: "The permission a contractor needs from a homeowner before a job is shown on REVVIN or in an ad.",
    description: "Draft photo and job consent for REVVIN: what a homeowner agrees to when a contractor shows their finished job, and how to withdraw.",
    sections: [
      { heading: "What the homeowner agrees to", body: [
        "Photos of the finished work at their property may be shown on REVVIN and in ads on REVVIN's Facebook and Instagram pages.",
        "The city and a short description of the work may be shown with the photos.",
      ] },
      { heading: "What is never shown", body: [
        "The street address, the homeowner's name, house numbers, licence plates, people's faces and anything else that identifies the household. Contractors must crop or remove these before uploading.",
      ] },
      { heading: "Changing your mind", body: [
        "A homeowner can withdraw consent at any time by telling the contractor or REVVIN. The project page is taken down and any ad using the photos is stopped. Copies already seen cannot be recalled.",
      ] },
      { heading: "The contractor's record", body: [
        "The contractor keeps the homeowner's agreement, in writing or by message, and confirms it at checkout for each Boost.",
      ] },
    ],
  },
  {
    slug: "refunds", title: "Refund policy",
    summary: "When money comes back, how much, and how it is worked out.",
    description: "Draft refund policy for REVVIN Boosts: a Boost that never runs is refunded in full, and unspent ad money is always refunded.",
    sections: [
      { heading: "A Boost that never runs", body: [
        "If an ad does not start, for example because it does not pass review or you cancel before it goes live, the whole price is refunded: ad money and REVVIN's fee.",
      ] },
      { heading: "A Boost that runs", body: [
        "Ad money that was not spent by the end of the run is refunded. This includes an ad that is paused and then stopped early, by you or by REVVIN.",
        "REVVIN's fee is not refunded once an ad has run, because the work it pays for has been done.",
      ] },
      { heading: "No results", body: [
        "There is no refund for an ad that ran and produced few or no requests. REVVIN does not guarantee leads. Your results page will show \"No valid requests\" plainly when that happens.",
      ] },
      { heading: "How and when", body: [
        "Refunds go back to the card that paid. The time it takes, and who to contact, will be added before launch.",
      ] },
      { heading: "Monthly plans", body: [
        "Pro and Growth can be stopped at any time and are not charged again after that. Whether part of a month is refunded is still to be decided.",
      ] },
    ],
  },
];

export const findLegal = (slug: string | undefined) => LEGAL_DOCS.find((d) => d.slug === slug);
