# REVVIN pilot, step 1 of 4: front door and private preview (2026-12-17)

Private, tester-only, unpublished. Built in a draft on top of bfbc9cd6, which is the rollback point.

## Routes (preview and local hosts only)

- /pilot: homeowner front door, "See who did the work."
- /pilot/work and /pilot/work/:slug: sample work and detail pages
- /pilot/pros: business front door, "Turn your last job into your next ad."
- /pilot/roofers/phoenix: paid acquisition page, "Put your last roof to work."
- /pilot/projects/new: short form, then the private preview (?step=preview)
- /pilot/projects/sample: the labelled illustration, one tap from the roofer page
- /pilot/claim: simulated owner claim (stands in for sign-in)
- /pilot/review: where "Review promotion" lands. No payment in this step.
- /pilot/my-page and /pilot/my-page/:id: the saved free page

On the published site and custom domains the gate is false, so every /pilot address is the normal not-found page.

## What changed outside src/pilot

- src/main.tsx: one extra branch, shouldMountPilot, that lazy-loads src/pilot/mount. The 1.0 and /v2 branches are unchanged.
- index.html: the Google tag loader's path test now also skips /pilot and nested paths. Consent defaults, tag id and every other path are unchanged.

## Offers

- Pilot B (default): US$599 once, US$350 ad budget, US$249 fee, 7 active days.
- Pilot A (tester tools only): US$399 once, US$245 ad budget, US$154 fee, 7 active days.
- Paid review is offered for Phoenix-area roofing only. Every other trade and area gets a working free page and no checkout.

## Data

A typed PilotRepository over a test-only browser database (IndexedDB, memory fallback). No backend, no sign-in, no email, no payment, no ad call, no tracking. Photos are checked, resized to 1600 px on the long edge and re-encoded as JPEG, which drops metadata; they stay in the browser.

## Not in this step

Payment (step 3), real sign-in or claim, hosted storage, a working homeowner request form, editing a saved project.
