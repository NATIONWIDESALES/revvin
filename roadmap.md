# REVVIN business app demo in /pilot, December 18
- [x] New /pilot home, website builder, homeowner request, workspace with one job flow from request to receipt, tools, pricing, Project Boost hand-off. Browser-only, unpublished. See docs/revvin-business-app-demo-2026-12-18.md.

# Cyber Monday copy, November 30
- [x] Update visitor and email sale wording only; preserve promotion wiring and expiry.
- [x] Verify expiry and coupon contracts; 74 related tests pass, full suite 1839 passed/3 skipped with 4 unrelated teardown errors. Seven functions deployed. Changelog: docs/cyber-monday-copy-2026-11-30.md. No website publication. Unchanged deadline is 10:59 PM PST, not the requested midnight.

# Google static installation checker, November 27
- [x] Move denied-consent bootstrap and single Google tag into index.html; remove dynamic injection while preserving all measurement gates and automatic-collection safeguards.
- [x] Update shared disclosure and test public/private prerender retention, denied defaults, event gates and withdrawal. Browser stub checks passed without Google transport, accounts or signup. Production checker and actual container behavior remain unverified. No publication. See docs/google-static-tag-2026-11-27.md.

# Google Ads tag, November 27
- [x] Install one permission-gated Google tag with cleaned SPA page views, new-account signup and one-use welcome eligibility.
- [x] Update shared privacy and llms disclosure; 193 related tests passed and intercepted actual-container browser checks covered single loading, SPA queue, later welcome exclusion and withdrawal. No publication or account creation. Provider page-view/sign-up receipt remains unverified; see docs/google-ads-tag-2026-11-27.md.

# Ownership verification after claiming, November 26
- [x] Add pending/verified/rejected/disputed ownership, grandfather 17 existing businesses, reconcile old verification meaning, and enforce trust, ranking, quote and Earn eligibility.
- [x] Add domain-email instant verification, expiring hashed email codes, private document review and website locking while pending.
- [x] Add owner dashboard verification, admin reviews/actions, public disputes, alerts and owner emails without changing signup, referrals, billing or claim speed.
- [x] Six ownership SQL scenarios and 11 focused tests pass. Browser claim/pending/card/dashboard checks passed with full database cleanup. Two admin claim emails were sent and cannot be retracted. Full suite: 1712 passed, 3 skipped; unrelated analytics fixture and known load-time admin SQL failures documented. Changelog: docs/ownership-verification-2026-11-26.md. No publication.

# Marketplace full-screen map layout, November 25
- [x] Decouple results from map readiness, preserve local bounds on failure, retry map and verify blocked tiles on desktop/phone. 45 related tests passed; changelog: docs/marketplace-map-loading-2026-11-25.md. No publication.
- [x] Full-screen map and results panel, filter bar, true area count, 40-per-page loading, owner card, new cards and pins, URL-shared views, time zone opening view, rewards toggle with empty state, phone bottom sheet.
- [x] Name cleanup (migrations 0052/0053) and the same cleaning in directory-import (deployed).
- [x] Browser checks at 1440x900, 2400x1200 and 390x844; /b/ and /r/ pages render. Not published.

# Prebuilt pages for outbound sales

# Scheduled HTTP timeouts and alert thresholds, November 24
- [x] Read all live application SQL HTTP callers; migration 0039 raises missing timeouts in email_queue_dispatch and email_queue_wake to 15 seconds with private reversible backups. Existing request arguments, grants and schedules preserved.
- [x] Deploy security-monitor with 20 percent / HTTP 4xx/5xx / explicitly correlated three-failure thresholds and sent-only HTTP recovery. Existing response logs and smoke/security rules unchanged.
- [x] 53 related tests passed; preview build OK. Live health RPC: 0/115 failures (0% rolling hour), but no updated SQL caller issued a natural request yet, so improvement is not established. Live monitor dry run rejected the available alternate service credential with 401; isolated actual-handler paths passed without emails or users. Details: docs/scheduled-http-health-2026-11-24.md.
- [ ] Update direct cron HTTP timeouts and correlate their job-specific streaks. Blocked: Cloud rejects cron command inspection and command rewrites, including the first migration attempt (nothing applied). No cron jobs changed; schedule metadata inventory recorded in the changelog. Requires supported existing-command access, not new schedules or auth changes.

# Software schema, example link and internal signup email, November 24
- [x] Correct homepage software schema and example link; describe publication and search approval separately in internal notifications.
- [x] 243 related tests passed; preview build OK. Browser verified homepage software offers, example link to /sample, pricing and roofing schemas with no Product nodes or page errors. All prerender route graphs checked. notify-business-signup deployed successfully; live invalid-auth check returned 401. Email handler state cases tested with isolated delivery and persistence, no real email sent. No publication or test users.

# OpenAI signup auth race, November 24
- [x] Pause signed-in/private-route sends without withdrawing consent; capture one-use signup eligibility before the account request and retain live opt-out checks.
- [x] 222 related tests passed; preview build OK. Actual-SDK Playwright with intercepted backend/provider transport verified auth-first form success to /welcome, one registration request, retained cookies, no consent(false), no later signed-in sends, and pre-submit refusal blocking. No accounts created or publication; real provider receipt remains unverified.

# OpenAI top-level attribution and registration, November 24
- [x] Replace the OpenAI frame with once-per-document top-level loading, existing permission gates and vendor consent withdrawal. Anonymous session checks and signed-in/private transitions pause application events without deleting attribution cookies; demo/bot exclusions and real opt-outs still revoke.
- [x] Preserve oppref without application storage; wire qualified signup registration with the shared event ID and update OpenAI-only privacy wording.
- [x] 351 related tests passed and preview build OK. Signed-out actual-SDK checks with disabled-matching configuration and intercepted event transport verified top-level load, 30/365-day cookies, retained SPA attribution, exact deduplicated registration event, no user payload, opt-out cookie deletion and excluded-route blocking. No accounts or publication; provider receipt and real signup attribution remain unverified.
- [ ] Disable OpenAI automatic advanced matching before real loading. Blocked: the vendor's public configuration currently enables customer-field collection; no matching data is authorized.

# OpenAI advertising pixel, November 24
- [x] Install init-only isolated bridge with existing advertising permission and explicit marketing/signup, bot and demo exclusions. Keep debug enabled in one config flag; leave the typed event helper unwired.
- [x] Update shared privacy disclosures, llms privacy text and legal/prerender assertions.
- [x] 335 related tests passed; preview build OK. Signed-out browser checks passed permitted marketing/signup init, all opt-outs, bot/referral/private/demo exclusions, retained init across signup navigation, opaque isolation and privacy-button withdrawal. Actual SDK initialized with intercepted telemetry; OpenAI receipt and attribution are unverified. No accounts, publication, migrations or payment changes.

# Mobile dashboard actions, November 23
- [x] Stack Leads, Referrers and Rewards records below md using the same controls and handlers; wrap Customers controls and enlarge mobile actions.
- [x] 45 related tests passed; preview build OK. Signed-in Playwright with intercepted populated test responses passed all four tabs at 320, 375 and 1280px, including 44px mobile actions, no page overflow, notes and won-job value save/read-back, and reward confirmation. Real customer-data writes and native phone-app delivery were not tested. No publishing.

# Trustworthy alerts and slug rules, November 23
- [x] Align client/server segment rules and validate random fallback suggestions.
- [x] Replace only the three authorized SQL functions. Preserve permissions and all journey steps; add one bounded retry in the existing privileged scheduled runner.
- [x] Suppress first recovery and bot emails, label visitor/automated alerts, and confirm smoke failures from the two immediate runs. Missing-run warnings remain automated-test alerts.
- [x] Full suite: 1477 passed, 3 skipped, one existing SQL test timed out; isolated rerun passed both permission tests. Deno check and preview build OK. Live validator accepts all eleven contractor examples; 15:17 scheduled journey passed all ten steps after the suffix change. security-monitor deployed. No publishing or manual customer-data writes; live inbox and next scheduled retry remain unverified. Anonymous session correlation and client suggestions require frontend publication.

# Legal operator identity, November 22
- [x] Identify the approved legal operator in the shared footer, legal introductions, Organization data and llms.txt without changing other copy or contact details.
- [x] 173 relevant tests passed; static Organization data verified on /, /about, /terms and /privacy. Live preview verified shared footer and legal identification, unchanged contact, no page errors and no 320px overflow. Preview build OK; no publication performed.

# Search verification and brand entity, November 22
- [x] Add the exact static Google verification file and LinkedIn company identity without changing visible copy.
- [x] Verified exact HTTP 200 local static serving, sitemap exclusion and prerendered home/about identity; 156 relevant tests passed and preview build OK.
- [ ] Confirm the production verification URL after owner publication. Current production response is 404; no publication authorized.

# Signup trade qualification, November 21
- [x] Require a preview-prefilled trade, persist signup metadata and category through the existing category handoff, and gate browser/server Meta registration.
- [x] Full suite: 1340 passed, 3 skipped; function checks and preview typecheck/build clean. Simulated signup at 320/390/1280 verifies validation, metadata, qualified-only pixel requests and preview preselection. No migrations or publishing.
- [ ] Deploy the meta-capi qualification change with the reviewed frontend release. Held for the owner's review; no live account creation or Meta receipt verification performed.

# Reliability, November 21
- [x] Install the missing size observer before React renders any page and test native preservation.
- [x] Filter routine signup role-alert emails only, retaining audit logging and split weekly totals. Function deployment remains unapplied for review.
- [ ] Fix smoke slug generation. Blocked: the live journey is a SQL function, not an edge function; no migrations authorized. Supply an unapplied proposal.
- [x] Full suite: 1287 passed, 3 skipped; security-monitor Deno check and preview build clean. Browser signup and sample load with native ResizeObserver removed and no page errors. Smoke proposal: 1000 read-only generated candidates passed the live validator. Commit without publishing.

# Social videos, November 20
- [x] Saved the four supplied render scripts unchanged and rendered seven static public MP4 files using temporary fonts; no app imports or app changes.
- [x] Verified all seven at 1080x1920 with H.264/AAC, exact requested durations and HTTP 200 video/mp4 locally. Inspected the 6-second Black Friday frame: green background, yellow heading, $67.90 and $582. Sizes reported in chat; not published.

# Invite landing sale, November 20
- [x] Reuse the site-wide banner on /i/:code and live-sale signup destination on its main CTA; preserve invite capture and expired-sale behavior. Invite pages remain popup-free.
- [x] Full suite: 1276 passed, 3 skipped; typecheck/server checks/build clean. Browser invite-to-signup note, unchanged invite storage and expiry verified at 320px, 390px and 1280px. Not published.

# Reliability, November 20
- [x] Harden path-specific 30-second chunk recovery; deferred reports use chunk_reload in existing code/message fields. Live homepage and index.html both return no-cache, must-revalidate, max-age=0.
- [x] Capture bounded scrubbed error/component source locations in existing fields; fix reproduced missing ResizeObserver crash and skip unsupported optional intersection features. Exact reported undefined-property failure remains unproven.
- [x] Full suite 1270 passed, 3 skipped; typecheck/server checks/build clean. Reduced-feature sample submission and failed lazy import with exactly one reload then normal error UI verified. Changelog: docs/reliability-2026-11-20.md. Not published.

# Dashboard miles and Advanced, November 19
- [x] Keep kilometre storage/search unchanged; convert radius inputs and distance displays to miles.
- [x] Move integrations into collapsed Settings Advanced and retain integrations deep link. Full suite 1259 passed, 3 skipped; typecheck/build clean. Simulated owner browser save/read-back and mobile overflow check passed; live owner verification unavailable because requester has no app account and temporary-user approval is unavailable.

# Onboarding slug and city, November 19
- [x] Investigate live signup metadata, active trigger, historical onboarding and slug lookup; leave affected rows unchanged.
- [x] Fix draft-name slugs and typed-city persistence; full suite 1250 passed, 3 skipped; typecheck clean. Simulated authenticated browser signup/publish/read-back passed. Live write verification unavailable: temporary-user approval unavailable and requester has no matching auth account.

# Meta server registration, November 18
- [x] Check confirmation and business-row timing; allow authenticated business signup intent with no row yet, retaining known-demo exclusions and the ten-minute window. Full suite: 1244 passed, 3 skipped; application and endpoint typechecks passed. Confirmation signups have no replay; direct transport remains prohibited by integration instructions.
- [x] Add runtime-disabled signup endpoint, shared browser/server event ID, consent-gated session identifiers, disabled hashing helper and privacy disclosure.
- [x] Full suite 1242 passed, 3 skipped; application and endpoint typechecks passed, preview build OK. Simulated browser signup reaches welcome despite server event failure, with matching browser/server event IDs. Live signup and Meta receipt unverified.
- [ ] Enable and verify Meta sending. Blocked: supported Meta service connection and runtime access token are not configured; no direct-token transport is permitted by the integration guidance.

# First-touch signup attribution, November 18
- [x] Capture bounded session-first public landing UTMs and pathname; use them for non-preview signup without changing database validation.
- [x] Full suite: 1225 passed, 3 skipped; typecheck/build clean. Browser verified original UTMs in signup request and confirmation UI with simulated auth response, direct signup capture and later-landing preservation. No publishing.

# Meta registration delivery, November 18
- [x] Reproduce missing CompleteRegistration request before fix using full signup UI with simulated auth success and delayed Meta stub.
- [x] Preserve eligible SPA bridge, bound pending-event disposal and acknowledge SDK dispatch; retain immediate withdrawal.
- [x] Browser assertion fails before and passes after; 1216 tests passed, 3 skipped; typecheck/build clean. Simulated auth and Meta transport only, live signup and Meta receipt remain unverified. Documented; not published.

# Paid-ad sale popup, November 18
- [x] Suppress automatic sale popup for paid-ad browser sessions without changing banner or signup.
- [x] Full suite: 1203 passed, 3 skipped; typecheck clean; mobile paid landing and Pricing retain banner without popup, organic popup opens. Documented; not published.

# Monitoring review, November 18
- [x] Email token finding is stale: live enqueue_email adds tokens and current worker repairs missing ones. Anonymous sale hypothesis is false: headerless GET returns 200 and preview Pricing shows sale.
- [x] Preserve explicit billing choices across delayed sale responses; 1186 tests passed, preview build clean, public Monthly-to-signup browser flow verified. No publishing. Authenticated dashboard flow covered by shared-hook regressions, not a live owner checkout.

# Meta attribution handoff, November 18
- [x] Add permission-gated validated session fbclid forwarding and storage-confirmed preview URL cleanup.
- [x] Full suite: 1182 passed, 3 skipped; typecheck and preview build clean; browser handoff, synthetic conversion and failed-storage blocking verified. Changelog appended; not published. Real signup completion, Meta receipt and attribution remain unverified.

# Stale chunk recovery, November 18
- [x] Add shared bounded recovery for Vite preload events and every React lazy import without changing crash UI or reporting.
- [x] Ten recovery regressions; full suite: 1124 passed, 3 skipped; typecheck and preview build clean. Browser verified single recovery and persistent-failure UI. Changelog: docs/chunk-recovery-2026-11-18.md. Not published.

# Security hardening, November 17
- [x] Audit database, functions, client and dependencies; auth setting updates accepted, unavailable hosted read-back documented.
- [x] Revoke trigger/internal access with reviewed rollback migrations; preserve public RPCs and make public business view read-only.
- [x] Add private-route frame guard and conditional admin TOTP gate across UI and server checks; affected admin functions deployed.
- [x] Full suite: 1114 passed, 3 skipped; typecheck/build clean; live permissions, public validation and frame guard checked. Changelog: docs/security-hardening-2026-11-17.md. Not published.
- [ ] Verify real admin enrollment and successful live customer write/read-back flows. Blocked: requester has no matching account and account-specific session approval is unavailable.
- [ ] Read hosted minimum password length, email confirmation, OTP expiry and independent HIBP/current-password read-back. Blocked: available auth tools expose writes, not these hosted setting reads; owner can inspect More > Users > Auth settings > Email.

# Marketing SEO and trust, November 17
- [x] Add footer Instagram link, Organization sameAs and the three requested homepage heading updates.
- [x] Verified server-rendered documents and unchanged metadata; 1086 tests passed, 3 skipped; typecheck clean; desktop/mobile checked. Changelog: docs/marketing-seo-trust-2026-11-17.md. Not published.

# Origami marketing snippet, November 16
- [x] Add isolated client-only marketing loader with opt-out and bot gates.
- [x] Update privacy disclosure; 1084 tests passed, 3 skipped, typecheck/build clean; browser gates and private-route shutdown verified. Not published; Origami receipt and company matching remain unverified.

# Early Black Friday presentation, November 16
- [x] Centralize the prominent, dismissible sale bar and lazy first-visit dialog on eligible pages.
- [x] Preserve sale signup intent through setup and default the live upgrade picker to Yearly.
- [x] Full tests: 1049 passed, 3 skipped; typecheck clean; desktop/mobile, dismissal, focus, pinning and expiry checked. No publish. Real owner/setup browser verification blocked by unavailable session.

# Early Black Friday, November 16
- [x] Reuse server promo selection and shared pricing for the timed sale; preserve legacy paths.
- [x] Add sale-only banners/prices and trial-ending email line.
- [x] Run full tests and typecheck, deploy only checkout/lifecycle functions, verify and document. Do not publish.

# Targeted public-page fixes, November 13
- [x] Require an explicit unlocked trade; preserve locked-trade signup.
- [x] Share pricing FAQs across the page, static HTML and FAQPage schema.
- [x] Clarify yearly calculator pricing and add sourced roundup FAQs/date.
- [x] Document post-publish referral HTML/preview limitations and hosting options.
- [x] Full Vitest: 933 passed, 3 skipped; typecheck clean; desktop/mobile public flows checked. Every changed file listed in docs/public-page-fixes-2026-11-13.md; not published. Rep work stays parked.

- [x] Migration: prospect_pages table, sales role, RLS, grants, RPCs, expiry cron
- [x] Edge function prospect-lookup (Google Places, sales/admin, 60/hour)
- [x] CRM Prospects tab (admin + sales; sales sees only prospect tools)
- [x] Public /preview/:code page (noindex, banner, mock, sign+QR, claim, remove)
- [x] Alerts: first-view + claim emails to info@revvin.co and caller
- [x] Clarity slot in brand.ts (empty default, masked, allowed routes only)
- [x] Hide Earn from homepage/nav/footer until a metro is live
- [x] Tests for every item (33 new, 862 total pass)
- [x] Changelog docs/prebuilt-pages-2026-11-01.md
- [x] Full suite + preview build; edge functions deployed; not published

# Sales-path incident fixes
- [x] Reproduce historical SQL email payload and owner publish failures
- [x] Check all current SQL writers and live grants/guards without modifying them
- [x] Harden awaited onboarding save and fixed publish failure diagnostics
- [x] Run full suite, inspect build signal, and document verification limits

# Sales rep partner engine
- [ ] Add rep linking, versioned terms, applied-rate snapshots and guarded attribution RPCs. Ready to resume after pricing verification; permission probe now succeeds.
- [ ] Connect claim precedence and collected-payment commissions to the existing ledger. Pending additive rep migration and integration.
- [ ] Add own-rep earnings and admin terms/leaderboard controls. Pending additive rep migration and integration.
- [x] Save isolated candidate tests and blocked-work changelog; no frontend publish
- [ ] Deploy and verify integrated admin/rep/payment flows. Pending authenticated verification.

# Approved pricing and plan change, active before rep commissions
- [x] Owner sequencing correction: pricing proceeds now, rep commissions resume afterwards. Permission probe succeeded as postgres.
- [x] Create new recurring prices on existing Pro product ($97/month USD, $970/year USD); preserve legacy prices and the existing $17 subscriber. Stop before checkout/public copy changes if price creation is unavailable.
- [x] Version checkout so absent version retains legacy prices; recognize both generations throughout billing and commissions without repricing subscriptions.
- [x] Pause new invite redemptions behind one default-paused flag; preserve redeemed offers and coupons; paused surfaces apply standard offer.
- [x] Confirm no real business exceeds 25 contacts or uses automatic asks before migrating; enforce 25 Free contacts and Pro automatic-job asks at every server entry without deleting contacts/settings/connections.
- [x] Sweep config, marketing, product, SEO/generated documents, emails, legal, MCP and partner/admin surfaces to the approved split; preserve competitor facts.
- [x] Delete the $29 founding offer completely: hidden Pricing branch and homepage strips, FOUNDING_OFFER_ACTIVE, offer-only configuration/copy/CTA names/email/legal/tests/docs/admin references. Keep SETUP_CALL_URL and Done-for-you launch booking links. Confirm no code references a $29 Stripe price; add $29 and founding-as-Revvin-offer to retired-phrases guard. Report removals and justified retained references.
- [x] Add launch guarantee: $297 refund if no referral within 60 days of first asks, at least 50 customers asked, email request within 90 days of purchase; manual refunds only.
- [x] Update guards and isolated entitlement tests, run full suite and inspect build; report contradictions, exclusions, checkout verification limits and ordered publish steps. Do not publish frontend.
- [x] Pre-publish congruency review: 10 owner findings fixed (auth copy, webhook line item, setup-fee qualification, competitor fact revert, phone-support removal, Pro rail grouping, Rewards tab label, invite fail-closed guard, done-for-you launch naming, partner earnings and admin text). 12 new guard tests; 927 passed, 3 skipped; build clean; 4 functions redeployed; not published. Rep commissions stay parked.

# Congruency fixes, November 13
- [x] Retire stale agreement and its links; preserve reserved slug.
- [x] Distinguish trial email copy without changing selection or timing.
- [x] Derive live price copy from config, add guards and verify static parity.
- [x] Full suite, typecheck, public checks and file-by-file changelog; no frontend publish.

# Same-user auth refresh fix, November 13
- [x] Stabilize auth identity and identity-dependent loaders/forms.
- [x] Keep business dashboard mounted during background refreshes.
- [x] Add four regressions; 953 tests passed, 3 skipped; typecheck clean; append changelog. Authenticated browser check blocked by no matching requester account; not published.

# Product walkthrough fixes, November 13
- [x] Fix Campaign readiness, retry UX and apply recorded array-append migration.
- [x] Apply reversible two-hour default/backfill without changing scheduled asks.
- [x] Correct owner SMS controls, upgrade mapping, signup routing, edit labels and won-job prompt.
- [x] Apply the specified wording fixes and report owner-SMS/delay/worker findings.
- [x] Deploy only lifecycle-emails, send-notification and preview-transactional-email.
- [x] Run regressions, full Vitest and typecheck; document exact SQL and verification limits. No frontend publish.
- Verification: 967 passed, 3 skipped; typecheck clean. Authenticated browser verification unavailable. Frontend not published.

# Failure alerts, November 16
- [x] Apply migration 0032 with private RLS tables, guarded recording/admin RPCs, queue throttles and retention trigger.
- [x] Add reporting at existing failure branches and the admin Failures tab without customer changes.
- [x] Full Vitest: 988 passed, 3 skipped; typecheck clean; intercepted browser referral-failure check passed.
- [x] Remove inherited anon/authenticated failure-table grants. Resolved by reviewed security migration 0035; direct clients remain denied.
- [ ] Verify real admin list and inbox receipt. Admin-session verification remains blocked; queue acceptance and the failure-alert sent log were verified live on November 16.

# Email queue authorization, November 16
- [x] Diagnose worker rejection using current managed credentials and live dispatcher responses.
- [x] Restore existing worker behavior after supported credential refresh; add verified service authorization fallback and deploy only the queue worker.
- [x] Verify live dispatch, failure-alert sent log, 14-day unsent counts and expiry handling; document and run regressions.

- [x] 2026-11-24: Allow OpenAI pixel with owner-approved automatic advanced matching; debug off; privacy disclosure updated (docs/openai-matching-allowed-2026-11-24.md)

# Referral launch campaign (run 1 of 4), November 24
- [x] Migrations 0040 (launch columns, claims, click capture, results, Free cap 500) and 0041 (launch events). send-campaign, process-campaign-sends, process-email-queue deployed.
- [x] Launch composer and results under "Ask your customers"; Home next step; 25 to 500 in plan copy.
- [ ] Signed-in preview walkthrough as QA Test Plumbing. Blocked: signing in as that account needs owner approval, not available this turn. Covered by a component test with its data instead.
- [ ] trial-ending email number update needs lifecycle-emails deploy (not deployed this run).

# Trial at first launch and one plan story (run 4 of 4), November 24
- [x] Migrations 0045 (trial starts at first launch, once per user) and 0046 (owner read of trial availability); send-campaign starts the trial.
- [x] Free/Pro/trial facts in planFeatures.ts reused across pages, emails, legal, llms.txt, FAQ and structured data; stale statements removed.
- [x] Homepage eyebrow, hero paragraph and four how-it-works steps; hero marketplace promise removed.
- [x] Deployed changed functions; lazy chunk check; full suite 1,628 passed, 3 skipped.
- [ ] Signed-in check of the trial note and a real first-launch trial start. Blocked: no approved test sign-in; covered by database and component tests.

# Website capture, December 2
- [ ] Add optional signup website and preview opt-in through existing business creation.
- [ ] Reuse one request action across dashboard, profile, finish and claim success.
- [ ] Add owner-isolated requests, existing queue notifications and admin Websites tab.
- [ ] Verify SQL rules, full suite and phone/desktop signup measurements; document remaining checks.

# Platform polish brief, December 3
- [x] Homepage industries showcase with labeled example rewards; realty/mortgage without amounts (RESPA unconfirmed).
- [ ] Remaining brief items (nav, marketplace, profiles, /r pages, pricing, dashboard) to continue next turns.

# REVVIN 2.0 demo, December 16
- [x] Unpublished demo at /v2-preview (discovery, project and company pages, Project Boost flow, sample report), preview hosts only.
- [ ] Owner review of sample copy, company names and report figures before any of it is treated as real.

# REVVIN 2.0 build, December 17
- [x] Step 1 of 3: /v2 foundation, design system and homeowner side on local fixtures. Details: docs/revvin-2-step1-2026-12-17.md. No publication, no database change.
- [x] Google tag skip extended to /v2 (owner approved, path check only).
- [x] Step 2 of 3: contractor side and the paid offer under /v2 (marketing home, preview tool, setup, contractor app, pricing), all simulated. Details: docs/revvin-2-step2-2026-12-17.md.
- [x] Owner confirmed the step 2 figures for the draft (CAD splits, Pro and Growth CAD, Growth split, ad radius, start date).
- [x] Step 3 of 3: admin console, verified reviews, job-site sign, Pro tools, Growth view, draft legal pages, SEO basics, polish. /v2-preview retired (redirects to /v2). Overview: docs/revvin-2-build.md.
- [ ] Draft preview address showed the 1.0 not-found page for the owner: the gate already accepts that host and it could not be reproduced here. Waits on the owner retrying after this turn.
- [ ] Launch work listed in docs/revvin-2-build.md waits on the owner (real integrations, lawyer review, real content).

## REVVIN pilot (private, /pilot, draft only)
- [x] Step 1 of 4: front doors (/pilot, /pilot/pros, /pilot/roofers/phoenix), sample work, project form, private preview, simulated claim, free page. Details: docs/pilot-front-door-2026-12-17.md. Not published, draft not accepted.
- [x] Step 2 of 4: server persistence in the draft's own test database, permissions per version and photo, private review and withdrawal links, public project and business pages, requests, inbox, tester panel. Details: docs/pilot-sharing-2026-12-17.md. Not published, draft not accepted.
- [ ] Step 2 open question: request throttling (waits on the owner accepting an ad-hoc limit).
- [x] Step 3 of 4: server offer catalogue, order ledger, campaign states, payment and ad simulators, refunds ledger, operator queue, guided test. Details: docs/pilot-paid-workflow-2026-12-17.md. Not published, draft not accepted.
- [x] Step 4 of 4: contractor results, valid-request rules, step tracking, internal follow-ups, private pilot report with editable scenario, test guide with one-tap sample, release checklist. Details: docs/pilot-close-2026-12-17.md. Not published, draft not accepted. Launch is blocked by the items listed there.
