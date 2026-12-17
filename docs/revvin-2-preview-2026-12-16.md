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
