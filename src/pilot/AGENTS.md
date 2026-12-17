# src/pilot

- src/pilot is the private Phase One pilot under /pilot: mounted only by the shouldMountPilot gate in src/main.tsx on preview and local hosts, with its own router and styles; never add it to App.tsx, navigation, prerender or sitemap. Why: it must fail closed on the published site and stay out of search.
- It may import only from src/v2 sample fixtures, images, fonts, format helpers and the preview-host guard, plus react-router and react-query; never 1.0 code, the backend client, storage keys or tracking, and never the /v2 app, repository or theme. Why: the pilot and /v2 must not change each other, and no real account or data is involved.
- Pages read and write only through PilotRepository (data/repository.ts); createBrowserRepository is the one place that picks the store (a test-only browser database, memory as fallback). Why: a hosted backend can replace it later without touching pages.
- Offers live only in data/offers.ts as whole cents, and the price is always ad budget plus fee; the visitor's offer is read through useOffer and can be changed only in the footer tester tools. Why: one place decides what a buyer is shown, and the selector must never reach a real buyer.
- Paid review is decided only by isPaidEligible (data/validation.ts); every other project still gets a working free page and no checkout. Why: the pilot sells one trade in one region.
- A project page or ad is built only by data/model.ts from what the contractor typed; empty details are left out or asked for, never filled in. The illustration is never stored and cannot be saved. Why: nothing invented may read as a real job.
- Photos pass through data/photo.ts (checked, resized, re-encoded so metadata is dropped) and stay in the browser store. Addresses carry fixed values and random ids only, never typed text. Why: no personal text or location reaches an address or a server.
- index.html's #google-tag-loader skips /pilot by path, alongside /v2. Why: private paths must make no measurement request.
- Styles are pl- classes with tokens on html.pl-doc in pilot.css. Why: pilot styles cannot leak into 1.0 or /v2.
