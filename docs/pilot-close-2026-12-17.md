# Pilot step 4: results, pilot report and close-out (2026-12-17)

Draft only. Nothing published, deployed or accepted. No live payment, ad or messaging service, no credentials, no money moved, no ad submitted, nothing sent. The pilot stays hidden, noindex, and every production switch is off.

## How to open and test
1. Open this draft's preview address and add `/pilot/guide`. The pilot mounts only on preview and local hosts; on the published site every `/pilot` address is the normal not-found page.
2. Tap **Run the full sample**. It clears earlier pilot test data, then takes one fictional Phoenix roofing job from save to approval, test payment, simulated delivery, one sponsored request, an estimate and a settled refund.
3. Follow the links it shows: contractor results, promotion status, inbox, the public project page, and the pilot report.
4. To walk it by hand, follow the ten numbered steps on the same page. Use a photo with no people, plates or house numbers, a made-up name and an example.com address.
5. To check that businesses are kept apart, switch between the two fictional owners under "Who you are acting as".

## Route inventory (all under /pilot, all noindex and nofollow)
| Address | Who | What |
| --- | --- | --- |
| `/pilot` | Homeowner | Front door, search by project type and area, sample gallery |
| `/pilot/work`, `/pilot/work/:slug` | Homeowner | Browse approved and sample work; project page with one request form |
| `/pilot/business/:slug` | Homeowner | A business's free portfolio |
| `/pilot/pros` | Contractor | Any-trade front door |
| `/pilot/roofers/phoenix` | Contractor | Paid acquisition page, full price shown |
| `/pilot/projects/new`, `/pilot/projects/sample` | Contractor | Project form and private preview; labelled illustration |
| `/pilot/claim` | Contractor | One tap standing in for sign-in |
| `/pilot/my-page`, `/pilot/my-page/:id` | Contractor | Projects, photo questions, review link, publish, share tools |
| `/pilot/review` | Contractor | Review promotion |
| `/pilot/checkout/:id`, `/pilot/orders/:id` | Contractor | Payment simulator; promotion status and refunds |
| `/pilot/results/:order` | Contractor | **New.** Results for one promotion |
| `/pilot/inbox` | Contractor | Requests, status, **new** valid-request check |
| `/pilot/approve#token`, `/pilot/withdraw#token` | Property owner | Private approval and withdrawal links |
| `/pilot/ops` | Operator (test role) | Queue, launch, pause, refunds, emergency stop |
| `/pilot/report` | Operator (test role) | **New.** Private pilot report and scenario |
| `/pilot/guide` | Tester | **New.** Start page, one-tap sample, role switch |
| `/pilot/tester`, `/pilot/tester/promotion` | Tester | Test controls and the guided paid path |

No pilot page links into `/v2`, `/v2-preview` or 1.0, and none shows another package or plan.

## What was added in this step
- **Contractor results.** Project, reporting cutoff, active delivery dates, paid amount, confirmed ad spend, fee, credits, refunds settled and due, net price. Impressions, landing visits, phone reveals, forms, two-way conversations, valid requests, unanswered, not yet checked, exclusions, estimates and paid jobs are separate lines. Cost per valid request is net price divided by valid requests, and reads "No valid requests" when there are none. Requests are split into paid, self-shared, pass-on link, own ad and independent discovery. "Use this in an estimate" and "Promote another project" (business prefilled, nothing else).
- **Valid request rule.** Valid only when a reachable decision-maker authorized contact about the advertised service in the agreed area. Spam and repeats within 30 days are excluded on the server whatever is recorded; existing open opportunities are excluded; unanswered is counted apart.
- **Step tracking.** Business steps: landing, draft started, usable photo, preview viewed, saved free, approval requested, approved, checkout started, paid, delivered, refunded, reordered, plus an optional exit reason (price, own ads, low confidence, no usable job, permission friction). Homeowner steps: page opened, form opened, request, valid request, estimate, paid job. Each row holds an anonymous random id, offer version, a fixed source, project, order and campaign ids and a time. No names, contact details or typed text. Each step counts once; a repeated payment confirmation does not count a second payment.
- **Internal follow-ups.** Rows at 7, 30, 60 and 90 days after delivery ends and a reorder measurement at 45 days. They cannot be marked sent.
- **Pilot report.** Steps reached, exit reasons, first-time buyers by cohort (direct cold, assisted, organic, source not recorded, blended), repeat buyers, costs entered, follow-ups, and a test or live switch. The live view is empty because every payment is a simulation.
- **Scenario.** Editable and labelled. US$599 less $350 media, 4% payment allowance ($23.96), 29 dollars of service cost and $75 CAC leaves $121.04 before overhead and tax. The $100 contribution screen and the $75 cold CAC screen are shown separately, and the buyer's own allowable cost per valid inquiry has its own panel with example inputs.
- **Pass-on link.** A link a past customer passes on is its own source. No reward is attached.
- Small accent text was darkened to pass 4.5:1 contrast.

Database: migrations `0094_pilot_step4_reports` and `0095_pilot_step4_fix1` in this draft's own test database. Three new `pilot_` tables (events, reminders, cost entries), defaulted or nullable columns on three pilot tables, triggers on pilot tables only, and two replaced pilot functions. Sources: `db/pilot/step4.sql`, `db/pilot/step4_fix1.sql`. Rollback for review: `db/pilot/step4_rollback.sql`. No rows are in the migrations. If the draft were accepted they would run on the app, where every pilot function still refuses to run without the example data's `enabled` row.

## Implemented and simulated
| Part | State |
| --- | --- |
| Project form, photo resize and metadata removal, private preview | Implemented |
| Saved projects, versions, permissions, private links, withdrawal | Implemented on the draft's test backend |
| Public project and business pages, request form, inbox | Implemented on the draft's test backend |
| Offer catalogue, order ledger, state machine, refund ledger | Implemented on the draft's test backend |
| Results, valid-request rule, step tracking, follow-ups, report | Implemented on the draft's test backend |
| Sign-in and business claim | Simulated: one tap, pilot actor token, no REVVIN account |
| Card payment, processor events and fees | Simulated: no card, no money |
| Ad provider: eligibility, review, delivery, spend, impressions, stop | Simulated: no ad runs; impressions are a tester-entered figure |
| Clock: active days, payment age, days since delivery ended | Simulated from the paid promotion test |
| Photo review and identity check | Simulated: a tester decision, labelled as not a human check |
| Notices to a business | Simulated: a row in a test table, nothing sent |
| Operator and tester roles | Fixtures in the draft's example data |
| Where a business first came from | Real for businesses created through the claim step; a tester setting for the two fixtures |
| Internal costs | Entered by hand or loaded as marked examples |

## Verification on the final code
- Server checks, local backend only: step 4 `db/pilot/check4.py` 67 of 67; step 3 `check3.py` 119 of 119; step 2 `check.py` 99 of 99.
- Full test suite: 2,164 passed, 3 skipped (155 files). Pilot tests: 76.
- Typecheck clean. Production build clean: 104 static documents, sitemap with 57 addresses, no /pilot address in the sitemap, robots or the llms files.
- Browser walkthrough, four sessions, run twice at 390 px and 1440 px (team screens at 1280 px): 13 of 13 checks each, 0 console errors.

### Tested click sequence (both widths)
1. Homeowner page, gallery, business page and Phoenix page render; price US$599 with $350 and $249; no A price; no sideways scroll; contrast and keyboard focus pass.
2. Sample project cannot be saved. Form with a photo that carries camera details; preview; edit the scope; preview changes; reload keeps it.
3. Save made to fail: error shown, nothing stored. Retry: one business, one project. The server refuses photos that still carry metadata, so the accepted save shows the photo was re-encoded.
4. Photo questions; tester clears; review link expired shows nothing; a fresh link approved in another session; published; estimate and pass-on links stay inside `/pilot`.
5. Review promotion: nine checks pass; checkout; offer assignment changed to A and the order still reads US$599; double tap and two repeated confirmations make one charge.
6. Launch and delivery. Sponsored destination shows sponsorship, no other business, no other offer. One request from the ad, one from the estimate link.
7. Inbox shows each source. Ad request recorded as valid with a two-way conversation, then estimate issued.
8. The second business cannot open the first one's results, order, project or requests.
9. Results: US$599 paid, US$310 spend, US$40 refunded, US$559 net, US$559 per valid request, 4,200 impressions, 1 visit, 1 form, 1 estimate, 0 paid jobs; estimate-link request listed apart; still one charge.
10. Advertising permission withdrawn: sponsorship gone, free page stays, checkout closed. Reorder opens a form with the business only; no order or charge made.
11. Report: steps counted once; Unknown until costs are entered; examples marked; cold contribution US$127.33 (559 less 310, 17.67, 29 and 75); an organic cohort with no purchase shows its US$50 as a loss; three follow-ups due after 46 days, none sent; live view empty.
12. One-tap sample reaches results; every new page loads directly; an unknown address shows the pilot's not-found page; pages are noindex, nofollow.
13. Zero measurement, payment or messaging requests from `/pilot`. `/` and `/pricing` still add their one Google tag and `/v2` adds none.

Legacy flows: the existing suite covers `/r/:slug`, referral forms, QR destinations, checkout, sign-up and consent, and passes unchanged. No 1.0 or `/v2` file was edited in this step.

## Gaps and limits
- Not opened on the numbered draft host, a real phone, Safari or a screen reader. Contrast was measured by script on eight pages, not audited by a person.
- Phone reveals are not measured: project pages show no phone number.
- Job value and revenue are not recorded.
- Two-way conversations and validity are what the contractor records; nobody else verifies them.
- Landing visits are a bare counter with no bot filter. Page views by source count once per browser, project and source a day.
- Request throttling is still not built (open since step 2).
- Follow-ups are created when delivery ends; nothing checks them on a schedule.
- The scenario and buyer inputs are not saved.
- The processor fee is 2.9% plus 30 cents, an assumption.
- Photos are stored in database rows, not file storage.
- Saved projects cannot be deleted by the owner.

## Release checklist (nothing here is done; each line blocks launch)
**External accounts and credentials still required**
- [ ] Payment provider: account, secret key, webhook signing secret, one-time price, refund access.
- [ ] Ad provider: business and ad account, access token, page and pixel or dataset ids, spend and stop endpoints.
- [ ] Email or text provider for business notices and receipts, with a sending domain.
- [ ] Identity or business verification provider, or a staffed manual check.
- [ ] Automated photo screening, or a staffed manual check.
- [ ] Real sign-in for contractors, operators and staff. Remove fixture roles.

**Decisions and reviews**
- [ ] Legal review of refund and fee terms, the homeowner permission wording, withdrawal handling and the advertising disclosures.
- [ ] Agency and commission review: whether REVVIN acts as an agent buying media, how the fee is described, tax on the fee, and whether any partner or referral payout applies to pilot orders. None is worked out today.
- [ ] Privacy review of step tracking and the request form, and how the pilot fits the existing consent rules.
- [ ] Final price, area and trade, and who may be assigned offer A (today: testers only).
- [ ] Who records validity when contractor and REVVIN disagree.

**Engineering before any real buyer**
- [ ] Webhook signature checks, a scheduled spend monitor, request throttling, bot filtering on visits.
- [ ] File storage for photos with private originals.
- [ ] Lift the "always simulated" and "always test" constraints in a reviewed migration, so live records are separate from test ones.
- [ ] Remove the simulators, tester pages and the guide from the live build.
- [ ] Accessibility pass with a screen reader; real phone and Safari pass.

## Reversible release plan (not started)
1. **Keep 1.0 addresses.** `/r/:slug`, existing QR destinations, referral links, dashboard and pricing stay as they are. No pilot route replaces one.
2. **Redirect only real equivalents.** A 1.0 address moves only when a live page serves the same purpose, using the project's existing moved-page entries. Nothing redirects to a pilot page that is not live.
3. **Open in stages behind the host gate.** Team hosts first, then named contractors by invitation, then public. Turning the gate back off returns every `/pilot` address to the not-found page.
4. **Search only after launch.** Public project and business pages get real titles and descriptions, a canonical address each, server-rendered content that crawlers can read, and sitemap entries generated from approved projects. Private, tester and operator pages stay noindex. Until then every pilot page keeps noindex, nofollow.
5. **Data.** Migrations are additive and each has a rollback file for review. The live app gets no pilot rows; the functions stay closed until an `enabled` row is deliberately added.
6. **Back out.** Remove the `enabled` row and close the host gate. Orders, permissions and requests stay stored for refunds and records.

## Changelog
- 2026-12-17: step 4 built and verified as above.

## Final visual pass (2026-12-17, later)

Scope: `src/pilot` only. No database, sign-in, pricing, 1.0 or /v2 change. Nothing published or accepted.

- Proposed placement card: REVVIN wordmark as proposed publisher, "Sponsored · Paid for by [business]", dominant photo, job title, the contractor's sentence attributed to the contractor, and a "Work by [business]" credit with the area. The illustrative label, the "no ad network has reviewed or approved this layout" note and the full destination sit outside the card. The same card is used on the business page, the private preview, promotion review and test checkout. Review and checkout draw it from the creative the server holds; stored snapshots are unchanged.
- "See the job" is a real control everywhere: the sample job on the business page, the project page panel in the private preview, and the order's own sponsored destination on review and checkout.
- Phoenix roofers page: the assigned offer (B or A) is one line beside the first action, above the photo at every width. The photo is framed on the tile.
- Homeowner and business front doors: copy and compact search on the left, the job photo with its title and credit on the right from 768 px up; on phones the search comes first and the photo follows directly. The search button reads "Find projects".
- The form at /pilot/projects/new links to the labelled sample. The sample is a separate page, is never saved and leaves typed entries in place.
- Approved projects lead the homeowner gallery when any exist. A sample job says it takes no estimate requests and links to an approved project that does.
- Test guide: three numbered steps (run the sample, be the homeowner, be the contractor), then the free path and the promotion path as separate lists.
- Inbox: reopening a request already saved as valid starts from the saved answers.

Known and not changed here (needs a database change, which this pass excluded): a first promotion's results page also counts ad requests that arrived during a later promotion of the same project. Fix belongs in a new step 4 correction file and migration.

Checked: /tmp walkthroughs at 390, 768, 950 and 1440 px (five checks each), the earlier 13 check walkthrough at 390 and 1440 px, zero sideways scroll on the three front doors at all four widths.
