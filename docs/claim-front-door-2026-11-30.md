# Claim front door (2026-11-30)

## Files changed
- src/components/marketing/BusinessFinder.tsx (new): find-your-business search shared by the homepage and /claim; no typed text in analytics; "Add your business" carries name and city to signup.
- src/components/marketing/FindBusinessBand.tsx: now uses BusinessFinder (no longer rendered on the homepage).
- src/pages/Index.tsx: hero is two equal doors (Get found first, Get referred keeps the h1, instant preview and yard sign), tie line, /earn strip; old "Is your business already on Revvin" band removed as redundant.
- src/content/homeSeo.ts, src/components/SEOHead.tsx, index.html: homepage title "Revvin | Free business profile and referral program" and a description covering both offers.
- src/components/Navbar.tsx: "List your business" is now "Claim your business" linking to /claim (desktop and mobile).
- src/pages/Claim.tsx (new), src/App.tsx, src/content/pageMeta.ts, src/content/seoRoutes.ts, plugins/prerender.ts: /claim page, prerendered and in the sitemap.
- src/lib/analyticsPrivacy.ts: /claim public path; q and city tolerated only on /claim and never stored; six new public events.
- src/lib/track.ts: six new events.
- src/components/profile/HeldRequest.tsx (new), src/pages/DirectoryListingPage.tsx, src/lib/directory.ts: Request a quote / I'd recommend this business, held for the owner, optional one-tap send to claimed businesses nearby via the existing quote broadcast, share-to-owner button, up to 3 claimed nearby businesses.
- src/components/marketplace/GetQuotes.tsx: optional contact prefill.
- src/components/profile/ProfileParts.tsx: NearbyStrip claimedOnly option.
- src/components/dashboard/HeldRequestsCard.tsx (new), src/pages/dashboard/BusinessDashboard.tsx: held requests in the lead inbox after a verified claim.
- Tests: src/test/claim-front-door.test.tsx (new); updated track-signup-lane, sql-email-payloads, public-page-consistency, seo-pass, og-images, server-render.

## Database objects
- Migration 0077: fn_submit_public_capture accepted events now include claim_page_viewed, claim_search, claim_result_clicked, claim_add_clicked, listing_quote_held, listing_recommend_clicked and the five previously dropped marketplace events.
- Migration 0078: table directory_held_requests (RLS on, no client policies, service_role only); fn_directory_hold_request (anon/authenticated; honeypot, fn_bot_reason check, 5 per hour per visitor, 200 per hour global, consent required, emails info@revvin.co with listing name, trade, city and phone); fn_owner_held_requests (authenticated; only verified owners of the claimed listing).

## Verified
- One live test request stored and queued the team email, then that row was deleted by id. A curl user agent was refused. Anonymous callers cannot read the table or call fn_owner_held_requests.
- 375px browser check: homepage business search above the fold; /claim?q=Edmark&city=Nampa auto-searches; held-request form shows on an unclaimed listing.

## Not verified
- Event rows in funnel_events (recorded only on revvin.co after publishing).
- The owner inbox card with real data (no verified claim of a listing with held requests exists yet).
- The native share sheet (only on supporting phones).
