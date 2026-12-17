# Pilot step 3: paid promotion workflow (2026-12-17)

Draft only. Nothing published, deployed or accepted. No live payment or ad service, no credentials, no money moved, no ad submitted.

## Isolation
- The drafts list reports this draft has its own test database. All orders live there.
- Migrations `0091_pilot_step3_orders`, `0092_pilot_step3_fix1`, `0093_pilot_step3_fix2` add 13 `pilot_` tables and the order functions, add an operator role and a partner-attribution flag to two step 2 pilot tables, and replace three step 2 pilot functions. Sources: `db/pilot/step3*.sql`. Rollback: `db/pilot/step3_rollback.sql` (review only).
- `0091` includes the two offer catalogue rows. If the draft were accepted they would be created on the app, where the pilot functions still refuse to run (no `enabled` row).

## What is simulated
| Part | Stand-in | Driven from |
| --- | --- | --- |
| Card payment and processor events | `pilot_sim_charges`, `pilot_payment_events` | `/pilot/checkout/:id`, `/pilot/tester/promotion` |
| Ad provider (eligibility, creative check, launch, spend, pause, resume, stop) | `pilot_sim_*` functions, `pilot_sim_campaigns` | `/pilot/ops`, `/pilot/tester/promotion` |
| Clock for active days and payment age | tester actions `advance`, `age_paid` | `/pilot/tester/promotion` |
| Processor fee | 2.9% plus 30 cents, an assumption | reconciliation |
| Operator and tester | fixture roles in example data | `/pilot/ops`, `/pilot/tester/promotion` |

## Rules on the server
- Catalogue: B v1 US$599 = $350 media + $249 fee (default); A v1 US$399 = $245 + $154 (internal, tester assignment only). Whole cents, USD, 7 active days, Greater Phoenix roofing. A constraint enforces media + fee = total on offers and orders.
- An order stores offer id and version, price, media, fee, currency, area, sponsor, destination, duration, the exact ad (headline, body, photo id and hash, version) and the permission records it relied on.
- One open order per project. One explicit confirmation per order. The price shown must equal the server's price or the order is refused.
- Checks before checkout and again before launch: identity, paid permission, current version, service area, creative, provider eligibility (unknown counts as no), budget, partner attribution, no other open order.
- Budget is reserved atomically against an account-wide limit and released on failure, rejection, stop or reconciliation. Real spend stays counted.
- Payment is confirmed only by a processor event. Events are deduplicated by id. At most one charge per attempt and one successful payment per order.
- Launch is deduplicated per order.
- Pause and stop are requests until the provider acknowledges. Active time runs only while delivering.
- Spend that is unknown or older than six hours pauses delivery and is not recorded. Spend above the order's media stops it. 25% of media with zero landing visits raises an unconfirmed alert and pauses. No spend after two active days raises an alert and pauses.
- Refund ledger, separate from payments: due, submitted, settled. Full for non-launch after five business days, final rejection, or permission loss before launch. Partial after an early stop = unused media + fee x undelivered active time / bought active time. After a full run = unused media. Never more than paid less earlier refunds. Needs confirmed final spend.
- Permission withdrawal: before payment the order waits for rights; after payment and before launch it stops with a full refund due; after launch a stop is requested and confirmed only by the provider.
- Emergency stop: blocks checkout, launch and resume, and asks every live campaign to stop.

## Tested state transitions (119 server checks, `db/pilot/check3.py`)
draft > eligible; eligible > payment_pending; payment_pending > eligible (failed payment); payment_pending > paid; eligible > awaiting_rights; awaiting_rights > stopped; paid > in_review; paid > stopped; in_review > scheduled; in_review > rejected; scheduled > delivering; delivering > pause_requested; pause_requested > paused; pause_requested > stopped; pause_requested > completed; paused > delivering; rejected > reconciled; stopped > reconciled; completed > reconciled.

Defined and not exercised: draft > awaiting_rights, awaiting_rights > eligible, eligible > stopped, payment_pending > awaiting_rights, in_review > pause_requested, scheduled > pause_requested, paused > pause_requested.

Scenarios verified: failed payment, duplicate webhook, duplicate launch, delayed spend, rejected ad, permission loss before and during delivery, pause and resume, partial delivery refund, full non-launch refund, expiry, no delivery, overspend, emergency stop, account limit, offer A assignment, and no order with more than one successful charge.

## Other results
- Step 2 server checks still pass: 99 of 99.
- Browser walkthrough, three sessions, 390 px plus 1280 and 1440 px: 10 of 10 checks, 0 console errors, 0 tracking or payment-provider requests.
- Full suite 2,142 passed, 3 skipped. Typecheck and production build clean. Pilot absent from sitemap, llms and robots.

## Unresolved dependencies before any live sale
1. A real payment provider with a one-time charge, signed webhooks and refunds. Signature checking is not built; the simulator's events never leave the database.
2. A real ad provider account: eligibility, creative review, targeting support, spend reporting cadence and stop acknowledgement.
3. Final refund and service-fee terms, reviewed legally. The terms shown are labelled as proposed.
4. Actual processor fees and who bears them on refunds.
5. Partner attribution: no commission is worked out. Flagged accounts are held for manual review; who flags them is undecided.
6. Real operator accounts with their own sign-in. The operator and tester roles are fixtures.
7. Holidays in the five-business-day count (weekends only today).
8. Landing visit counting is a bare counter that anyone could inflate, and it has no bot filter.
9. Automated photo review, identity checks and request throttling remain open from step 2.
10. Scheduled monitoring. Spend is fetched only when someone presses a button.
