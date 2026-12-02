# Website capture and free-preview requests, December 2, 2026

## Changes
- Optional Business website field after business name/trade, with unchecked preview opt-in. Invalid addresses produce a gentle hint and save as null without blocking signup.
- Name and trade share a row, preserving the short signup layout. All existing signup error handling, fields, navigation, tracking and conversion calls remain unchanged.
- Website and explicit opt-in travel in signup metadata. New business-insert triggers normalize and store the website and create the request in the existing creation transaction, including email-confirmation signup without a client session. No changes to the existing Auth trigger or signupErrors behavior.
- One shared request control is used under profile/Finish website fields, in the dashboard WebsiteCard, and on the newly claimed no-website success screen. The dashboard alone accepts a note up to 500 characters. Requests read back their actual date and status.
- Super admin Websites tab supports new-request count, status filtering, contact details, profile/site/email links, quote amount and notes. Admin reads/updates require existing admin role verification and AAL2.
- `website_preview_requested` is the only added event. The client allows only source signup/dashboard/profile/claim, with no website or personal fields; the existing database capture RPC accepts the event and preserves source in funnel_events.meta. Existing analytics and advertising code are untouched.
- Existing mini-site footer, Stripe, checkout, prices, promo logic and existing RLS policies are untouched. No dependencies added. Not published.

## Database
Migration **0089_website_capture_requests.sql** applied to Lovable Cloud.
- New `website_requests` table, owner/business/status indexes and a unique partial index for one open request per business (new/contacted/preview_sent).
- New policies: `website_requests_read`, `website_requests_insert`, `website_requests_admin_update`. Owner insert/read, AAL2 admin read/update, no anonymous access, no owner status/quote edits.
- Functions: `fn_normalize_business_website`, `fn_website_request_guard`, `fn_website_request_notify`, `fn_website_request`, `fn_business_signup_website`, `fn_business_signup_website_request`, `fn_admin_website_requests`, `fn_admin_website_update`.
- Triggers: `website_requests_guard`, `website_requests_notify`, `business_signup_website`, `business_signup_website_request`.
- Existing `fn_submit_public_capture` gains only the event name. No existing policy changed.
- Repeated RPC requests update the existing open request under a business-row lock. Direct owner inserts also merge into an open request; only a genuinely new row queues notifications.
- Existing email queue/sender supplies unsubscribe handling. Both sends respect demo/internal and suppression; owner confirmation also respects promo opt-out. Owner mini-site link is included only when fn_site_eligible is true.

## Files
- `src/lib/businessWebsite.ts`
- `src/components/signup/SignupForm.tsx`
- `src/components/dashboard/WebsitePreviewRequest.tsx`
- `src/components/dashboard/WebsiteCard.tsx`
- `src/components/dashboard/MarketplaceProfileTab.tsx`
- `src/components/dashboard/FinishPageCard.tsx`
- `src/pages/Onboarding.tsx`
- `src/components/admin/WebsiteRequestsPanel.tsx`
- `src/pages/SuperAdminCRM.tsx`
- `src/lib/analyticsPrivacy.ts`
- `src/lib/track.ts`
- `src/test/business-website.test.ts`
- `src/test/signup-website.test.tsx`
- `src/test/website-requests-sql.test.ts`
- `src/test/track-signup-lane.test.ts`
- `src/test/sql-email-payloads.test.ts`
- `src/test/setup.ts`: jsdom ResizeObserver stand-in for the existing Radix checkbox's form integration.
- `drizzle/migrations/0089_website_capture_requests.sql`
- Tool-generated `drizzle/migrations/meta/_journal.json`, `drizzle/migrations/meta/0089_snapshot.json`, `drizzle.config.ts` (environment-access syntax only), `src/integrations/supabase/types.ts`.
- `roadmap.md`
- `docs/website-capture-2026-12-02.md`

## Verification
- Initial focused run exposed missing jsdom ResizeObserver and an isolated SQL rollback ordering issue, not production failures. Both corrected without deleting or skipping tests.
- Focused tests: 131 passed across 8 files before additional signup and SQL-normalization coverage.
- Full-suite final result: pending.
- Automated preview build: clean so far. Separate manual build/typecheck are prohibited by this project's verification harness; final automated status is recorded below.
- Browser signup at 375×900 and 1280×900: unchecked by default, can be selected, invalid website hint visible, no horizontal overflow, no browser page errors. No live signup was submitted.

| Width | Submit top before | Submit top after | Change | Button height |
|---|---:|---:|---:|---:|
| 375 | 840px | 840px | 0px | 44px |
| 1280 | 709px | 745px | +36px | 44px |

- Mobile keeps its existing sticky submit button. Desktop increase is less than one input height.
- Real signed-in verification used a temporary test owner, not the user's account: profile preview request saved and read back through the UI, survived reload, and was confirmed with a database read (source profile, status new, normalized current website).
- Team notification confirmed `sent` in email_send_log. Test owner confirmation did not deliver: the reserved example.com test address was refused; subsequent log moved it to the dead-letter queue. Delivery to a real owner remains unverified. No delivery bypass or email settings change made.
- Deleted only test request `d963fb9b-3d16-45e8-a29e-a3e9bbe5bd42` and unpublished test business `10000000-0000-4000-8000-00000000dc02`; read-back confirmed zero remaining. The sent team email and delivery audit logs remain.

## Human checks before publishing
1. Owner confirmation arriving at a real allowed email address, including the mini-site link for an eligible published business.
2. Super admin Websites tab with AAL2: filtering, new count, quote amount, notes and status changes.
3. Dashboard note submission and newly claimed no-website success link on a phone.
4. Actual new-account signup capture and production event collection after publishing. Unit and isolated PostgreSQL tests cover the signup creation behavior without another live signup.