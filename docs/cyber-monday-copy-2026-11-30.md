# Cyber Monday copy update, November 30, 2026

## Scope and unchanged behavior
Copy only. No discount logic, coupon IDs, price IDs, SALE_END_ISO, percentages, checkoutPromotion, internal bf2026 metadata, Stripe objects, RLS, auth, analytics or sending paths changed. Website not published. Seven affected functions were deployed as requested.

Important existing deadline mismatch: `2026-12-01T06:59:00.000Z` is **November 30 at 10:59 PM Pacific (PST, UTC-8)**, not 11:59 PM Pacific. The explicit instruction to leave SALE_END_ISO unchanged was honored. The requested midnight wording therefore promises one hour more than the unchanged server deadline allows. Correcting that requires separate authorization to change the deadline or revise the requested wording.

## Every file changed
- `src/components/billing/SaleBanner.tsx`
- `src/components/billing/SalePopup.tsx`
- `src/components/signup/SignupOfferNote.tsx`
- `src/lib/salePresentation.ts`
- `supabase/functions/_shared/promo.ts`
- `supabase/functions/_shared/transactional-email-templates/trial-ending.tsx`
- `src/test/black-friday.test.ts`
- `src/test/black-friday-ui.test.tsx`
- `src/test/sale-presentation.test.tsx`
- `src/test/invite-sale.test.tsx`
- `src/test/signup-offer-note.test.tsx`
- `scripts/social-anim/scenes.py`
- `public/social/anim/reel_bf.mp4`
- `public/social/anim/reel_bf_v2.mp4`
- `public/social/anim/story_bf.mp4`
- `public/social/anim/story_bf_v2.mp4`
- `public/social/nov-2026/revvin-nov-01.jpg`
- `public/social/nov-2026/revvin-nov-10.jpg`
- `roadmap.md`
- `docs/cyber-monday-copy-2026-11-30.md` (this changelog)

## Every customer-facing string changed, old to new

### Banner
- `Early Black Friday sale` to `Cyber Monday sale` (aria-label).
- `Early Black Friday` to `Cyber Monday` (label).
- Default `Ends November 30` to `Ends tonight at midnight Pacific`.

### Popup
- `Early Black Friday` to `Cyber Monday` (dialog title).
- `Locked in for as long as you stay subscribed. Ends November 30.` to `Locked in for as long as you stay subscribed. Ends tonight at midnight Pacific.`
- `Start free today and upgrade any time before November 30 to keep this price.` to `Start free today and upgrade by midnight Pacific tonight, November 30, to keep this price.`

### Signup note
- `Early Black Friday offer` to `Cyber Monday offer` (aria-label).
- `Early Black Friday:` to `Cyber Monday:` (label).
- `Locked in for as long as you stay subscribed. Create your free account first, then claim it on the billing step. Ends Nov 30.` to `Locked in for as long as you stay subscribed. Create your free account first, then claim it on the billing step. Ends tonight at midnight Pacific.`

### Shared presentation and server copy
- `Get the Black Friday price` to `Get the Cyber Monday price` (shared CTA).
- Last-day countdown `Ends tonight` to `Ends tonight at midnight Pacific`; countdown calculation unchanged.
- SALE_BANNER_COPY: `Early Black Friday: 30% off monthly, 40% off yearly. Locked in for as long as you stay subscribed. Ends November 30.` to `Cyber Monday: 30% off monthly, 40% off yearly. Locked in for as long as you stay subscribed. Ends tonight at midnight Pacific.`

### Trial-ending email
- `Early Black Friday: upgrade by November 30 and Pro is ${sale.monthly.toFixed(2)} a month or ${sale.annual} a year, locked in for as long as you stay subscribed.` to `Cyber Monday: upgrade by midnight Pacific tonight, November 30, and Pro is ${sale.monthly.toFixed(2)} a month or ${sale.annual} a year, locked in for as long as you stay subscribed.` Both price expressions and the isSaleLive guard unchanged. Subjects unchanged.

### Public social assets
- Both reel files: `Early Black Friday` to `Cyber Monday`.
- Both story files: two-line `Early` / `Black Friday` to `Cyber` / `Monday`.
- nov-01 image: `EARLY BLACK FRIDAY` to `CYBER MONDAY`; `Your Black Friday price stays for as long as you stay subscribed. Ends November 30.` to `Your Cyber Monday price stays for as long as you stay subscribed. Ends tonight at midnight Pacific.`
- nov-10 image: `BLACK FRIDAY` to `CYBER MONDAY`; `ENDS NOVEMBER 30.` to `ENDS TONIGHT.`
- No price figures changed. Video durations, original audio tracks and scene timing retained. Internal filenames unchanged. Images were edited only in the text areas; their original price panels and remaining copy retained.

Tests' references and expected strings were updated to the corresponding new labels. No tests deleted or skipped.

## Database objects changed
None. No migrations or RLS changes.

## Functions redeployed
- `create-business-checkout` (imports promo directly).
- `lifecycle-emails`
- `preview-transactional-email`
- `notify-business-signup`
- `partner-apply`
- `partner-resend-link`
- `partner-admin`
The latter six import the shared template registry directly or through lifecycle/partner email helpers. All seven deployments reported success. No function entrypoint logic changed.

## Read-only wiring check
`promo.saleCouponFor`, called through the unchanged `checkoutPromotion`, selects `xH7aouoN` for monthly (30%) and `oe2UDUt4` for annual (40%) on the current explicit price version while the server sale is live. Actual-handler contract tests assert the discount in the Checkout request and the unchanged bf2026 tags in both metadata locations. Invites and previous-sale-subscriber exclusions are unchanged.

`src/config/pricing.ts` imports `salePrices` from the server promo file and derives $67.90/month and $582/year from $97 and $970. `Pricing.tsx` uses priceTextForSale(useSale()), with server-clock state from checkout GET, not only client eligibility. Browser verification against the deployed server showed both discounted pricing periods. No real checkout or Stripe writes performed.

## Automatic expiry tests and browser checks
- `black-friday-ui.test.tsx`: `renders sale banner and both discounted prices, then removes them at expiry in the same tab` covers banner, discounts and struck-through prices; `never advertises a sale after the server deadline` covers expired initial load.
- `sale-presentation.test.tsx`: `removes both sale surfaces after the server end` covers banner and popup.
- `signup-offer-note.test.tsx`: `does not render after the end date` covers signup note.
- `black-friday.test.ts`: `includes sale line in existing trial notice (today=%s) only before end` covers both trial-ending variants and absence of Cyber Monday at expiry.
- Browser with intercepted server time verified popup and banner before expiry, then removal of popup, banner, Cyber Monday text and struck-through prices in the same tab. Expired signup showed no offer note. No account created and no email sent.
- Static downloadable social media files have no isSaleLive execution and cannot expire automatically. They are not used by the website sale surfaces. Existing downloaded files, previously sent email, external posts and ad-platform assets cannot be withdrawn by this code-only change.

## Test results
- Related suites: **74 passed**, 5 files, no failures.
- Full suite: **1,839 passed, 3 skipped**, 136 files passed and 1 skipped; **4 unhandled teardown errors**, exit code 1. The errors are `window is not defined` from FindBusinessBand's pending count/cluster callbacks in `homepage-reposition.test.tsx` and `homepage-software-schema.test.tsx`. They are outside this copy-only task; no unrelated fixes or skips added. The full suite is not clean despite all test assertions passing.
- Preview build: build OK.

## Final grep
Executed after code, test and render-source changes:
```sh
rg -ni 'black friday|blackfriday|BF sale|early bf' src supabase public plugins index.html scripts \
  --glob '!*.mp4' --glob '!*.jpg' --glob '!*.png' --glob '!*.pyc'
```
Result: **no matches**, exit 1 (ripgrep's no-match status). Historical private changelogs are excluded, and internal bf2026 names remain intentionally unchanged.

Additional OCR scan across public images found only the two sale images before editing; both now read Cyber Monday. One-frame-per-second OCR across all four bf videos found no old sale text after re-rendering, with visual checks of representative frames. Binary media is not proven by grep alone.

## Unverified and limitations
- Website publication and production HTML still require owner/Claude publication; not performed.
- Actual inbox delivery of the revised template and a live checkout were not exercised. Function deployment succeeded, but no recipient email or live Stripe session was created.
- External ad creative and already-downloaded assets are unchanged outside this repository.
- Static sale assets do not auto-expire, as explained above.
- Existing Pacific deadline discrepancy and full-suite teardown errors remain, as explained above.
