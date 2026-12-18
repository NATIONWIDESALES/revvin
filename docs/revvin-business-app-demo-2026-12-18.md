# REVVIN business app demo in /pilot (2026-12-18)

Private working demo. Unpublished, unmerged. No changes to `/`, v1, `/v2`, the backend, migrations, sign-in, billing or pixels.

## Direction
The owner's direction on 2026-12-18 replaces the homeowner-first and promotion-first positioning: REVVIN is a contractor's business app with a free website, requests, quotes, a job calendar, invoicing and payments together. Homeowner browsing and Project Boost stay, as secondary doors.

## Routes
| Route | What it is |
| --- | --- |
| `/pilot` | New home: headline, two actions and a working example job (request, quote, visit, invoice) |
| `/pilot/start` | Website builder, no sign-up. Optional `?trade=` takes a fixed trade key |
| `/pilot/site/demo`, `/pilot/site/mine` | A site as a homeowner sees it, with the request form |
| `/pilot/site/:ws/estimate/:id` | The estimate as the customer sees it: accept or ask for a change |
| `/pilot/app/:ws` | Workspace: Today |
| `/pilot/app/:ws/requests`, `customers`, `estimates`, `calendar`, `invoices`, `website`, `promotion` | Workspace sections |
| `/pilot/app/:ws/jobs/new`, `/jobs/:id`, `/jobs/:id/promote` | Add a job, one job's four steps, hand-off to Project Boost |
| `/pilot/pricing`, `/pilot/tools` | Plan comparison, two calculators |
| `/pilot/homeowners` | The former `/pilot` home (find finished work) |
| `/pilot/work`, `/pilot/pros`, `/pilot/roofers/phoenix`, `/pilot/projects/new`, `/pilot/my-page`, `/pilot/inbox`, orders, results, report, guide, tester | Unchanged pilot pages |

`:ws` is `demo` (the sample company, Heron Lane Painting) or `mine` (the visitor's test business).

## Data
- `src/pilot/desk/store.tsx`: IndexedDB database `revvin-desk-demo`, key `state:v1`, plus photo blobs. Memory fallback when the browser blocks it. Nothing is sent to a server.
- Limits: 60 jobs, 60 customers, 20 lines per estimate, 12 photos, 8 services.
- Reset my test business (builder) and Reset the sample data (Today) both ask first and touch only their own book.
- Addresses carry `demo` or `mine`, random job ids, a fixed trade key, a week date and a step name. No typed text.

## Rules (src/pilot/desk/logic.ts)
- Money is whole cents; a line is quantity times unit price rounded to the cent; tax is the rate applied to the subtotal.
- A job moves request, estimate, sent, approved, booked, finished, invoiced, paid. Each move is refused out of order.
- A visit must be today or later, start between 6:00 am and 8:00 pm and not overlap another open job.
- The invoice copies the approved lines. One payment per invoice; a second is refused.
- A known phone or email reuses the customer, so a return visit stays on one record.
- Street addresses are refused in the neighbourhood and description fields.

## Project Boost hand-off
Promote this job is offered on finished jobs only. It carries the business name, trade, region and job type into the pilot's existing project form when the owner clicks. Customer details, prices, messages and customer photos stay in the demo. The pilot's own photo, owner approval, eligibility (Phoenix-area roofing) and order limits apply unchanged. Trades the pilot does not list (plumbing, heating and cooling, cleaning, landscaping) are told so and nothing is carried.

## Invented for the demo
Sample companies and people, 555 phone numbers, example.com addresses, sample price lists, sample tax rates (5%, 8.6%, 8.25%), the plan names Solo, Crew and Company and their planned features, and six generated photos in `src/pilot/images`.

## Changed outside src/pilot
None. `data/repository.ts` gained an optional database name; `tests/pilot.test.tsx` now opens the homeowner search at `/pilot/homeowners`.
