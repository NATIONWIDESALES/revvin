# REVVIN 2.0 build guide

Status on 2026-12-17: built in three steps in a draft, unpublished. Everything lives in `src/v2` and opens only on local and Lovable preview hosts. On revvin.co every `/v2` address shows the 1.0 "page not found". Nothing here sends, charges or advertises.

Step notes: `docs/revvin-2-step1-2026-12-17.md`, `docs/revvin-2-step2-2026-12-17.md`. This file replaces them as the overview.

## Routes

Homeowner side
| Route | What it is |
| --- | --- |
| `/v2` | Homepage: search by trade and area, recent projects, how it works |
| `/v2/explore` | List and schematic map, filters in the address |
| `/v2/projects/:slug` | Project page. `?sponsored=1` adds "Featured by REVVIN". Shows verified reviews for that job |
| `/v2/companies/:slug` | Contractor profile, projects, verified reviews, LocalBusiness structured data |
| `/v2/cities/:city/:trade` | City and trade page, only where projects exist |
| `/v2/review/:token` | Homeowner review page, one review per link |
| `/v2/how-it-works` | How REVVIN works for homeowners (draft) |
| `/v2/legal/promotion-agreement`, `/v2/legal/photo-consent`, `/v2/legal/refunds` | Draft terms, marked for lawyer review |
| `/v2/embed/:slug` | Projects grid a contractor embeds on their own site (no header or footer) |

Contractor side
| Route | What it is |
| --- | --- |
| `/v2/pros` | Contractor home |
| `/v2/pros/try` | Ad preview tool, no sign-in |
| `/v2/pros/start` | Business setup (simulated account) |
| `/v2/pricing` | Prices, `?currency=cad` or `usd` |
| `/v2/pro` | Projects and JobDrop |
| `/v2/pro/projects/new`, `/v2/pro/projects/:id` | Add or edit a job |
| `/v2/pro/projects/:id/sign` | Job-site sign with QR code, PDF and PNG |
| `/v2/pro/boost/:projectId` | Boost checkout |
| `/v2/pro/boosts`, `/v2/pro/boosts/:orderId` | Boost list and status timeline |
| `/v2/pro/results/:orderId` | Results |
| `/v2/pro/requests` | Inbox, stages, review requests, Instant Reply, Google review link |
| `/v2/pro/insights` | Page views, job views, requests by source |
| `/v2/pro/account` | Links to the four pages below |
| `/v2/pro/profile`, `/v2/pro/billing`, `/v2/pro/website`, `/v2/pro/growth` | Profile, plan, embed and domain, Growth credits |

Operations
| Route | What it is |
| --- | --- |
| `/v2/admin` | Orders queue, `?state=` filter, emergency "Stop all ads" |
| `/v2/admin/orders/:orderId` | Approved creative, confirmations, status, spend sync, actions, event log |
| `/v2/admin/contractors`, `/v2/admin/requests`, `/v2/admin/social`, `/v2/admin/site` | Lists, social queue, held-back sitemap section |

`/v2-preview` (the first demo) is retired: in previews it redirects to `/v2`.

## How the code is laid out

- `config.ts`: the preview-only gate. `mount.tsx`: entry, marks the page noindex.
- `data/`: types, `Repository` interface, local repository (`repository.ts` + `pro.ts`), pricing, orders, results, growth, ad copy, JobDrop parser, validation, fixtures.
- `ui/`: design system (`theme.css` tokens and classes, buttons, fields, photo, cards, reviews).
- `features/`: quote dialog, dev panel, job form with live ad previews, profile form, sign drawing.
- `pages/`, `pro/`, `admin/`: screens. `content/legal.ts`: draft terms. `seo.ts`: sitemap section.
- `tests/`: gate, step 1, step 2, step 3.

## What is simulated, and what the real thing needs

| Area | Today | Real integration |
| --- | --- | --- |
| Data | In-memory fixtures behind `Repository`. A reload clears everything a visitor did | Supabase tables replacing fixtures: `contractors`, `projects`, `project_photos`, `quote_requests`, `orders`, `order_events`, `reviews`, `plans`/`subscriptions`, `social_queue`, `page_views`. Row level security so a contractor reads only their own requests and orders, admins by role table, homeowners write requests and reviews through checked functions. A hosted `Repository` then replaces `createLocalRepository` in `data/index.ts`; pages do not change |
| Sign-in | None. A "simulated business" per tab; the admin console is open to anyone in a preview | Supabase Auth for contractors; a separate admin role (roles table, never a profile column) with the admin routes checked on the server |
| Photos and logos | Kept in the browser as local previews | Storage bucket with size and type checks, resized copies, and a removal path for homeowners |
| Payments | Test checkout that records a paid order. One order per confirmation id | Stripe one-time payments (Checkout or Payment Intents) for Boost and Boost Plus, with success taken only from webhooks; Stripe subscriptions for Pro and Growth; refunds through the Stripe API for "never ran" (full) and "unspent ad money" (partial); CAD and USD prices as separate Stripe prices |
| Ads | No ad exists. Preview controls and admin actions move an order through its states; spend, reach and clicks are made up and labelled | Meta Marketing API on REVVIN's own ad account and pages: create campaign, ad set (area, dates, budget = ad money) and creative from the approved snapshot; read review status; pause, resume and stop; a scheduled spend and insights sync; a kill switch that pauses every active campaign |
| JobDrop | A thread played out on screen with sample photos | Twilio number per contractor (or one shared number matched by sender), inbound MMS webhook, photo storage, then the same draft parser |
| Instant Reply | Written to the dev panel | Twilio SMS (and email fallback) sent at request time, with opt-out handling and consent text reviewed by a lawyer |
| Request notices | Written to the dev panel | Email and SMS to the contractor |
| Review requests | A link shown to the contractor and logged | SMS or email with a signed, expiring token |
| Analytics | Counts in the tab since setup | Server-side counts of page and job views; no third-party tag is needed for this |
| Custom domain | A saved text field with instructions | Domain verification and routing at the host |
| Embed | A page at `/v2/embed/:slug` and an iframe snippet using the preview address | The same page on the live domain, allowed to be framed (the 1.0 frame guard must not apply to it) |
| Job-site sign | Drawn in the browser; the QR code points at the preview address | Same code, pointing at the live project address. Printing is done by the contractor or a print partner |
| Social queue | A list with a "scheduled" mark | A scheduler or a manual export to REVVIN's page tools |
| Ad copy | Rule-based template (`data/adcopy.ts`) | Any writer that fits the `AdWriter` type |
| Search engines | Every 2.0 page is `noindex`; titles, descriptions, share tags and LocalBusiness data are set in the browser; `seo.ts` lists the sitemap section but nothing publishes it | Prerender 2.0 pages (the site's prerender list in `src/content/seoRoutes.ts` and `plugins/`), add the `seo.ts` paths to the sitemap, remove `noindex` |

## Launch checklist

Decisions and content
- [ ] Owner approves all copy, including the founder note (marked "Draft, for owner approval") and a founder photo.
- [ ] Lawyer reviews the four draft pages, the two checkout confirmations and the Instant Reply consent wording. Fill in the contact details and refund timing they leave open.
- [ ] Confirm what Pro includes and whether features are locked by plan.
- [ ] Decide the Growth credit rules. Built today: two credits per calendar month, standard Boost only, no carry-over; a credit Boost refunds no money (none was charged) and the credit returns only if the Boost never ran.
- [ ] Replace every sample asset (list below).

Build
- [ ] Supabase tables, policies and a hosted repository; migrate nothing from fixtures.
- [ ] Contractor sign-in and the admin role.
- [ ] Stripe products and prices in both currencies, webhooks, refunds. Keep 1.0 billing separate.
- [ ] Meta Marketing API access on REVVIN's ad account, with the kill switch tested on real campaigns.
- [ ] Twilio numbers, inbound MMS, outbound SMS, opt-out.
- [ ] Photo storage with removal on request.
- [ ] Remove the dev panel, the preview bar, preview controls and the "simulated" labels; remove or lock the sample business button.

Go live
- [ ] Remove the preview-only gate for `/v2` in `src/v2/config.ts` and decide the final address (`/v2` or the root).
- [ ] Decide the Google tag and consent behaviour for 2.0 pages; today the tag is skipped on `/v2`.
- [ ] Prerender 2.0 pages, add them to the sitemap, remove `noindex`, add real share images.
- [ ] Give 2.0 its own entry bundle so it does not download 1.0 code (see performance note).
- [ ] Re-test at 390 px and 1440 px, on a real phone, in Safari and Firefox, and with a screen reader.

## Performance check (2026-12-17)

Built site, phone viewport, slow 4G profile with 4x slower processor:

| Page | First paint | Largest paint | Layout shift | Photos downloaded |
| --- | --- | --- | --- | --- |
| `/v2` | 2.9 s | 4.5 s | 0 | 197 KB |
| `/v2/projects/paver-patio-albion-maple-ridge` | 3.1 s | 5.0 s | 0.03 | 697 KB |

Before this pass the largest paint was 6.5 s on both: main photos now have an 840 px copy for small screens and load first, and the loading state fills the screen so the footer does not jump. What is left is script: about 286 KB compressed, because 2.0 shares the 1.0 entry bundle. Fixing that means a separate entry or prerendering, which is outside `src/v2` and a launch task. Not measured with Lighthouse itself.

## Sample assets to replace before launch

- 70 generated photos in `src/v2/images` (30 main photos, 13 "before" photos, 27 detail close-ups) plus 30 smaller copies of the main photos. All tagged "Sample photo".
- 12 invented companies (`data/fixtures/contractors.ts`): names, initials, about text, service areas, 555-01xx phone numbers, and which are "Verified on REVVIN".
- 30 invented projects (`data/fixtures/projects.ts`): titles, neighbourhoods, dates, sizes, days, the three story sections, materials.
- 4 invented finished Boosts with results (`data/fixtures/orders.ts`).
- The sample business "Northbank Paving (sample)", the sample request, the sample JobDrop number 604-555-0190 and sample homeowner number 604-555-0171.
- Founder block: initials "KS" in place of a photo; the quote is a draft.
- Draft copy: contractor home (steps, six reasons, comparison table, FAQ), pricing blurbs, Instant Reply default text, social captions, the four draft legal pages.
- Market and city list with schematic map positions (`data/fixtures/places.ts`); the map itself is a placeholder.
- Share image: pages use the project's main photo, which is a sample.
