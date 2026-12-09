# Activation push after publishing (2026-12-09)

Goal: after a page goes live, push owners to (1) upload their customer list and (2) start Pro today instead of waiting for the trial. Frontend only; no migrations, RPCs, edge functions, Stripe or trial-rule changes.

## What changed
- `src/config/upgradePitch.ts` (new): every new line of copy, the three unconfirmed perk flags (all `false`), and `pitchPerks()`, which resolves Pro perks from `PRO_FEATURES` by label.
- `src/lib/useProCheckout.ts` (new): checkout logic pulled out of `ProCheckoutCard` (plan, already-paying guard, `create-business-checkout` with `CHECKOUT_PRICE_VERSION`). It also reads `is_demo`.
- `src/components/billing/ProCheckoutCard.tsx`: now uses the hook. Same behaviour.
- `src/components/billing/GoProTodayCard.tsx` (new): the Go Pro today card. Hidden for paying owners, demos and non-owners.
- `src/pages/Onboarding.tsx`: the live screen is now a compact link row, Step 1 (upload, opens `/dashboard?tab=customers&intake=upload`; "Send us your list instead" uses the existing send-us email), Step 2 (Go Pro card), and a small "Skip for now" link that keeps the bf2026 billing-tab branch.
- `src/components/dashboard/DashboardShell.tsx`: optional sticky `banner` above every tab.
- `src/pages/dashboard/BusinessDashboard.tsx`: upload banner (live page, 0 customers, not demo, hidden for the session when dismissed); Go Pro card on Home for owners with no paid subscription (large once per session after `?welcome=1`); "Get listed first with a Pro badge" card on the Marketplace profile tab for non-Pro owners.
- `src/components/dashboard/HomeView.tsx`: `goPro` slot below the next step (standard and kit layouts).
- `src/components/dashboard/CustomerIntake.tsx`: `focusUpload` scrolls to and focuses "Upload a file". Browsers do not allow opening the file picker without a tap.
- `src/lib/dashboardHome.ts`: `showUploadBanner`, `goProSize` and the session keys.
- `src/lib/analyticsPrivacy.ts`: new fixed `upgrade_prompt_clicked` labels (`ACTIVATION_PROMPT_LABELS`).
- `src/content/pricingFaqs.ts`: the trial sentence now reads from `TRIAL_LINE` (same words). The pricing page itself already used `TRIAL_LINE`.

## Analytics decision
The database event allow-list is a fixed list inside `fn_submit_public_capture`, so new event names would need a migration. Per the brief, no new events were added. `cta_clicked` is dropped on signed-in pages by the privacy filter, so the existing signed-in event `upgrade_prompt_clicked` is reused with `prompt` labels `post_publish_upload`, `post_publish_send_us`, `post_publish_pro`, `post_publish_skip`, `dash_upload_banner`, `dash_go_pro`, `profile_go_pro`.

## Flags (all off)
`UNCONFIRMED_FEATURED_IN_AREA`, `UNCONFIRMED_CUSTOM_WEBSITE`, `UNCONFIRMED_VERIFIED_WITH_PRO`. While off, the card never says Pro makes you verified.

## Tests
`src/test/upgrade-pitch.test.tsx`: flag defaults and hidden lines, perk lookup by label, button and stay-free copy, hidden for paying and demo owners, banner and card-size rules, pricing trial line.

## Not verified
Real Stripe checkout from the new card, the signed-in dashboard in a browser, and analytics receipt in production.
