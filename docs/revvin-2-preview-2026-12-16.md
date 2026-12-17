# REVVIN 2.0 demo at /v2-preview (2026-12-16)

An unpublished, self-contained product demo. Nothing was published or deployed.

## What it is

REVVIN 2.0 direction: homeowners choose a roofer by seeing finished work like theirs. Businesses get a free project page and can buy one promotion, Project Boost, for US$399 once ($245 media plus $154 service, seven active days after approval, unused media refunded, no renewal, no guaranteed jobs or radius). Pilot framing: Phoenix metro roofing.

## Paths

- `/v2-preview` project discovery with search, filters, empty state and reset
- `/v2-preview/projects/:slug` project detail; add `?sponsored=1` for the sponsored view
- `/v2-preview/companies/:slug` free company page (`your-preview` is the page made in the session)
- `/v2-preview/promote` Project Boost; steps at `?step=job`, `preview`, `confirm`, `done`
- `/v2-preview/promote/landing` landing page behind the ad built in the session
- `/v2-preview/promote/profile` create or edit a free business page
- `/v2-preview/report` sample statement; `?scenario=zero` and `?scenario=partial`

## Isolation

- `src/main.tsx` checks `shouldMountV2(pathname, hostname)` before anything else. Only on localhost and Lovable preview hosts does it lazy-load `src/v2/mount.tsx`, which has its own router and in-memory state. The v1 `App` (layout, auth, analytics, pixels, first-touch capture) is not mounted for these paths.
- On the published site and custom domains the check is false, the demo module is never requested, and `/v2-preview` renders the existing v1 not-found page.
- `src/App.tsx`, the sitemap, prerender routes, `index.html`, consent rules, the backend, billing and email were not changed. The demo is not in the sitemap and sets `noindex, nofollow` on its document.
- No demo code imports from v1 (`@/`), calls the network, or reads or writes browser storage. Photos chosen in the promote flow are local object URLs. Example contact details in the estimate form live in the form only and are discarded on close.
- Styles are in `src/v2/v2.css`, every rule scoped under `.v2`.

## Files added

- `src/v2/config.ts`, `data.ts`, `logic.ts`, `state.tsx`, `ui.tsx`, `mount.tsx`, `v2.css`
- `src/v2/pages/Discover.tsx`, `ProjectDetail.tsx`, `CompanyProfile.tsx`, `Promote.tsx`, `CreateProfile.tsx`, `Report.tsx`, `NotFound.tsx`
- `src/v2/images/*.asset.json` (seven generated sample roof photos, one per project)
- `src/v2/fonts/` Instrument Serif (regular, italic) and DM Sans, self-hosted
- `src/test/v2-preview.test.tsx`

## Files changed

- `src/main.tsx` (the gate above; v1 startup otherwise unchanged)
- `AGENTS.md`, `roadmap.md`

## Sample content

The seven projects, the three companies (Arroyo Roofing, Palo Brea Roofworks, Ocotillo Roof Co.), all report figures and the example contact are invented for the demo and labeled as samples in the interface. The photos are generated images, one per project, not photos of real jobs.

## Known limits

- The site-wide Google tag in `index.html` still loads on the demo URL in its all-denied state, as it does on every page. The demo sends it no events. Removing it for the demo would mean editing the page shell.
- State is memory only, so a reload or a direct link to a later step starts over.

## Free page work, independent of ads (2026-12-17)

Gap: on a free business page preview, "Add a job" led into Project Boost and only offered "Preview my ad".

Change, in `src/v2` and `src/test/v2-preview.test.tsx` only:

- New page `/v2-preview/companies/your-preview/add-job` (`pages/AddJob.tsx`): company and city prefilled from the page, own photo (kept on the device) or one of the seven sample photos (labeled "Sample photo" wherever it shows), title, roof type, type of work, city (list only, so no address can be typed), scope, two permissions. Street addresses in the title or scope are refused. Action: "Add to my page · Free".
- Page work lives in its own in-memory list (`jobs` in `state.tsx`), separate from the ad draft, approvals and orders. Rules are pure functions in `logic.ts` (`validatePageJob`, `addPageJob`, `pageJobToProject`, `draftFromPageJob`).
- Same job twice (double click, or the same words again) returns the first one. After adding, the form is replaced in history, so Back does not return to it.
- My page shows only work its owner added. The earlier behaviour that showed an ad draft there when the company name matched was removed, so a sample job for another business cannot appear on it.
- Added work opens as an unsponsored project page whose estimate request names that business only, and it joins browsing and search for the session.
- "My page" appears in the header and footer once a page exists.
- "Promote this job" is optional on each job. It copies that job's photo, text, company and city into the ad preview and clears approvals, so both must be given again.
- Removing a job or resetting the page does not touch the ad draft or orders, and placing an order does not touch the page.

Not changed: v1, the page shell, tracking, billing, backend, auth, data, the host gate.

## No measurement on demo paths (2026-12-17)

Finding: the site-wide Google tag in `index.html` loaded on `/v2-preview` and sent cookieless page-view pings that included the page address, including typed searches (`?q=`).

- `index.html`: the tag file is no longer requested from markup. A small loader script directly after the unchanged denied-consent defaults adds the same file, same ID, async, in the same place, on every path except `/v2-preview` and anything under it. The decision uses the path only (query strings do not matter) and runs before any app code.
- `src/v2/pages/Discover.tsx`: typed search text is held in the tab's history entry, not the address. City, roof and work filters stay in the address. Back, forward and reload restore the search. A `?q=` in a link is dropped.
- Tests: `src/test/google-ads-tag.test.tsx` (loader present once in every prerendered document, denied defaults first, one tag on normal paths, none on demo paths) and `src/test/v2-preview.test.tsx` (loader agrees with the demo path rule; search text never reaches the address).

Unchanged: consent defaults, grant, pause and withdraw logic, tag and conversion IDs, Meta and OpenAI code, v1 routes, the host gate and the production 404.
