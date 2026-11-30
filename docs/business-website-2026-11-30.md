# Business mini-website (2026-11-30)

Every claimed business gets a one-page website at `/site/:slug`, built from its Revvin profile.

## Behaviour
- Live for published, live, non-demo, non-internal businesses whose ownership is verified. Anything else redirects to `/b/:slug`. The owner sees a private preview of their own unpublished site.
- Standalone page: no Revvin header, footer or sale banner. Header shows the logo, name, call button and "Request a quote".
- Sections, each hidden without real data: hero (cover or brand color, headline, trade, city, service area), services, photos, reviews with average and count, about (welcome message and description), hours, service area with map, licence and founded year, "Refer a friend, get [reward]" (hidden for real estate, mortgage and insurance), contact (phone, quote form, social links).
- Brand color with computed contrast (text color and darkened ink both at 4.5:1 or better), system font stack, map loaded lazily.
- Classic or Bold layout plus light or dark header, chosen on the dashboard.
- Free: 3 photos, 3 reviews, "Free website by Revvin" footer link. Pro and trial: full gallery, all reviews, no footer link, own-domain request.
- Quote form: the existing direct quote request (submit-quote-request), never delayed. It keeps its existing rule (Pro or trial, verified owner), so Free websites show call and contact but no quote form.
- SEO: title and description from name, trade and city; LocalBusiness JSON-LD from real fields only; canonical `/site/:slug`; Open Graph image is the cover or logo. Build writes a head-only document per sitemap site.
- Sitemap: eligible sites that are approved for search and have a description or services plus a phone. Existing sitemap entries no longer fall back to the build date for lastmod.
- Views count in `business_daily_views` as kind `site` and show as "Website views" on the dashboard week card and the weekly email.
- Profile strength gains "Open or share your website", complete once the owner previews, copies or shares it.

## Files
- Added: `src/pages/BusinessSite.tsx`, `src/lib/site.ts`, `src/components/dashboard/WebsiteCard.tsx`, `src/components/admin/DomainRequestsPanel.tsx`, `src/test/business-site.test.ts`, this doc.
- Changed: `src/App.tsx`, `src/lib/analyticsPrivacy.ts`, `src/lib/track.ts`, `src/lib/businessViews.ts`, `src/config/planFeatures.ts`, `supabase/functions/_shared/pricing-copy.ts`, `supabase/functions/_shared/profile-strength.ts`, `supabase/functions/_shared/transactional-email-templates/weekly-digest.tsx`, `supabase/functions/lifecycle-emails/index.ts`, `src/components/dashboard/HomeView.tsx`, `src/components/dashboard/grow/ProfileStrength.tsx`, `src/components/dashboard/grow/WeekCard.tsx`, `src/pages/SuperAdminCRM.tsx`, `plugins/sitemap.ts`, `plugins/prerender.ts`, `src/test/profile-growth.test.ts`, `src/test/seo-sitemap-robots.test.ts`, `src/integrations/supabase/types.ts` (generated).
- Redeployed: lifecycle-emails, notify-business-signup, preview-transactional-email, send-notification.

## Database (migrations 0087, 0088)
- `businesses`: nullable `site_style` (classic/bold), `site_header` (light/dark), `site_opened_at`.
- `business_daily_views.kind` now allows `site`; `fn_record_business_view` accepts it; `fn_business_week_stats` returns `site_views`.
- New table `domain_requests` (business, domain, status requested/in_progress/live/declined, notes, created_at, updated_at). RLS on; owners read their own rows only; no client writes.
- New functions: `fn_site_eligible` (service only), `fn_site` (public), `fn_site_sitemap` (public), `fn_site_settings`, `fn_site_mark_opened`, `fn_domain_request` (signed-in Pro owners, 3 per day, emails info@revvin.co through the existing queue), `fn_admin_domain_requests`, `fn_admin_domain_update` (admin role and AAL2).
- `fn_submit_public_capture` accepts the six new events.
- No Stripe, checkout, price or promo changes. No existing RLS policy changed.
