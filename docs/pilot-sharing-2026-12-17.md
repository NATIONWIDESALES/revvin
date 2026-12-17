# Pilot step 2: persistence and permissioned sharing (2026-12-17)

Draft only. Nothing published, deployed or accepted. No live service, account, charge or message.

## Isolation
- The drafts list reports this draft has its own test database. All pilot data lives there.
- Migration `0090_pilot_step2_sharing` adds 16 `pilot_` tables and 39 `pilot_` functions. It touches no existing table, policy, bucket or function.
- If the draft were ever accepted, the migration would create the empty tables on the app. The functions refuse to run there: they need an `enabled` row that only `db/seed.sql` (example data, never applied to the app) creates.
- Rollback: `db/pilot/step2_rollback.sql` (review only, not applied).

## Server model
- Business, projects, numbered versions (area, scope, dates, stable slug, status), private originals and cleaned copies of photos.
- Permission records per version and per photo, for free publication and paid promotion separately, with time, approved location label, rights source and withdrawal history.
- Private allowlist: `pilot_public_projects` and `pilot_public_assets` are the only tables public reads use.
- Review links expire (72 hours by default), are stored hashed, and stop working when used, replaced, expired or when the project changes. A separate withdrawal link has no expiry.
- Requests: recipient derived from the approved project, ZIP or postal code checked against the project region, link spam and a hidden trap refused, same-key retry returns the first reference, same contact within 24 hours is kept as a duplicate and not delivered again, reference issued only after the save.
- Notices go to a table that stands in for delivery. Failed ones can be retried.
- Withdrawal: public rows removed at once, new requests and sponsored visits blocked, a provider stop recorded as requested, failed, escalated or acknowledged. Only acknowledged is ever described as stopped.

## Screens
- `/pilot/my-page`, `/pilot/my-page/:id`: owner projects, five steps with one next action, share link, QR download, estimate copy, own-ad link, edit, take down.
- `/pilot/approve#token`, `/pilot/withdraw#token`: property owner review and withdrawal, no account.
- `/pilot/work`, `/pilot/work/:slug`: approved projects first with an honest empty state, samples labelled apart, request form.
- `/pilot/business/:slug`: free portfolio.
- `/pilot/inbox`: requests by project, source, area and date, ten statuses, reasons, history, same-day same-area estimate suggestion.
- `/pilot/tester`: role switch, photo queue, identity, simulated promotion, provider stand-in, failure switches, one-tap fictional example.

## Verification
- `python3 db/pilot/check.py`: 99 server checks passed (two businesses, cross-business attempts, duplicate, failed save, withdrawal, expiry, stale links).
- Browser walkthrough at 390 px with three separate sessions, plus 1280 and 1440 px: 13 checks passed, 0 console errors, 0 tracking requests, no contact data in any address.
- Full suite: 2,128 passed, 3 skipped. Typecheck and production build clean. Pilot absent from sitemap, llms and robots.

## Not real yet
- Identity check, photo review and the ad provider are tester stand-ins. No automated photo detection exists; versions are held until a tester clears them.
- Owner sessions are pilot tokens kept in the browser, not REVVIN accounts.
- No request throttling. The backend has no standard primitive for it.
- Originals over 8 MB are not uploaded; the cleaned copy is stored in their place.
- Photos are stored in database rows, not a file bucket.
