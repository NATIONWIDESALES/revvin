# Homepage hero layout fix (2026-11-30)

- Hero: two equal cards (same border, background and thin green top accent), same row structure: eyebrow, headline (clamp 26-38px), one sentence, three check benefits, action pinned with mt-auto, one secondary link. Get found stays first; the page keeps one H1 (HOME_SEO.h1, now identical to the prerendered H1).
- Get referred: the keyword line is shortened into the supporting sentence; the existing preview form is compact (InstantPreview `compact`: same fields, handlers and tracking; h-12 button; the "Free for your first 500 customers. No card." note sits beside "See an example referral page").
- Get found: same BusinessFinder and events; a static listing chip labelled "Example" fills the height gap at lg and up.
- Trial line, setup call link, tie line and Earn link moved under the cards as one centered text group (no grey bar).
- Yard sign moved out of the card into its own band below the hero ("Your sign does the asking"), scaled to 360px (280px on phones). It still mirrors what the visitor types in the hero form; its caption now sits in the text column (HeroYardSign `noCaption`).
- Elsewhere on the page: Free and Pro plan buttons now share a baseline; the "Coming to your city" column is vertically centred instead of top-heavy.
- Files: src/pages/Index.tsx, src/components/marketing/InstantPreview.tsx, src/components/marketing/HeroYardSign.tsx, src/index.css, src/test/homepage-reposition.test.tsx, src/test/homepage-demo.test.ts.
