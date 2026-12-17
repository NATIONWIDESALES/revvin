# Google Ads tag changelog

## Files touched
- `src/config/brand.ts`: supplied GTM-TX7W9QD3 and the AW-18599386401 destination read from that container.
- `src/lib/googleAds.ts`: once-per-document tag loading, cleaned page-view queue, preserved landing gclid/gbraid/wbraid, one-use pre-signup eligibility and per-account signup deduplication. No contact fields or account IDs sent. Enhanced conversions disabled; user-data and personalization consent remain denied. Automatic form/history/other enhanced-measurement events blocked through Google settings.
- `src/components/GoogleAdsTag.tsx`: reuse existing regional exclusions, refusal, GPC, DNT, bot/demo and route boundaries. Immediate withdrawal listeners. Welcome eligibility is tied to the just-created account and its first setup visit, not later setup navigation.
- `src/App.tsx`: mount beside the existing pixels, without an index.html script.
- `src/components/signup/SignupForm.tsx`: Google-only successful new-account handoff beside existing events, including non-home-service trades. Empty identities in existing-account responses do not report creation. No signup validation or auth changes.
- `src/content/legal.ts`, `src/pages/Privacy.tsx`, `public/llms.txt`: shared Google disclosure and existing opt-out coverage. Prerender uses the shared legal source.
- `src/test/google-ads-tag.test.tsx`, `src/test/google-signup-form.test.tsx`: permission, navigation, privacy, deduplication and mocked successful signup tests.
- `roadmap.md` and this changelog: completion and verification limits.

## Tested
- 193 tests passed across Google tag/signup, Meta pixel/delivery, OpenAI pixel/privacy and signup-trade suites.
- Preview build monitor reported build OK; diff whitespace check passed.
- Actual downloaded Google container executed locally with all Google measurement requests intercepted, not delivered. One tag script remained across navigation; cleaned page_view commands queued for home, pricing and signup. Landing click IDs remained intact. Later welcome navigation did not queue a page view. Privacy button cleared queued events and denied consent. No browser page errors observed.
- Synthetic sign_up command was queued with example values and blocked transport. No signup form was submitted, no account created and no live signup performed.

## Not verified
- Google receipt, counted conversions, attribution and production installation. The intercepted container issued an attribution request, but no provider-bound page_view/sign_up request was observed. Application queue checks are not evidence of provider receipt. Claude must review destination routing/container configuration before publishing.
- Real new-account welcome page navigation is covered by mocked tests, not a live signup. Actual provider automatic-collection suppression across all private-page transitions is not established by queue tests. The supplied container enables automatic first-party collection/history settings; app overrides disable enhanced conversions and auto events and keep user-data consent denied. Review those container settings before launch.
- Full repository test suite and production prerender output were not independently rerun. Shared legal/prerender/llms parity tests passed.

No publishing, database migrations, edge-function changes, Stripe/billing changes, auth changes, or changes to Meta/OpenAI behavior.

## Sign-up conversion action (added 2026-11-30)
- The account's new `Sign-up` conversion action is reported with label `AW-18599386401/LaRLCJ-PisIdEKG68KRF`, sent once per new account immediately after the existing `sign_up` event under the same permission, consent and once-per-account guards, with no value, transaction id or user data.
- Set the older URL-based `Sign ups` action (the `/welcome` page view) to Secondary in Google Ads once this is published, so one signup is not counted twice.

## Permit ordinary conversion measurement (2026-12-08)
- Changed only the `granted` consent object in `src/lib/googleAds.ts`: `ad_user_data` is now `"granted"` when advertising measurement is permitted. Defaults, pause and withdrawal still send `"denied"`, and `ad_personalization` remains `"denied"` in every state.
- Google requires `ad_user_data` for tag-based conversion measurement. Keeping it denied prevented permitted page-view, sign-up and conversion events from reaching Google Ads.
- Enhanced conversions remain disabled. No names, email addresses, phone numbers, addresses, account IDs or hashed user-provided data are sent. The existing legal wording already described this measurement accurately, so `src/content/legal.ts` and `public/llms.txt` were unchanged.

## Redesign restored on main, unpublished (2026-12-08)
- Restored byte for byte from commit `b1d8dd2badd4645594e04a5bef10977d91cc56f2`: `src/pages/Index.tsx`, `src/index.css`, `src/components/Navbar.tsx`, `src/components/marketing/FinalBand.tsx`, `src/components/marketing/TeamSection.tsx` and `src/components/marketplace/DirectoryCard.tsx`.
- The live site intentionally stays on the two-door homepage until the owner approves publishing the redesign. Nothing was published or deployed.

## Tag loader skips the unpublished demo paths (2026-12-17)

The `<script async src=".../gtm.js?id=GTM-TX7W9QD3">` line in `index.html` became an inline loader (`#google-tag-loader`) placed directly after the denied-consent defaults. On every path except `/v2-preview` and its nested paths it adds the same async tag file in the same position, so the app's check for that script element and all consent, page-view and sign-up logic are unchanged. On the demo paths nothing is added and no request is made. The tag ID still appears once in the page source. Not verified: Google's own tag checker against the published site, since nothing was published.

## Tag skip extended to /v2 (2026-12-17)

At the owner's request the path check in `#google-tag-loader` changed from `/v2-preview` only to `/v2` and `/v2-preview`, each with its nested paths (`/^\/v2(-preview)?(\/|$)/`). Nothing else in the tag or consent code changed: same ID, same position, same denied defaults. Look-alike paths such as `/v2x` and `/b/v2` still load the tag. Tests updated in `src/test/google-ads-tag.test.tsx` and `src/test/v2-preview.test.tsx`. A browser run with outside requests blocked and counted made zero outside requests across the whole `/v2` contractor walkthrough. On the published site `/v2` is a not-found page, and that page will now also skip the tag because the check goes by path only. Not published.
