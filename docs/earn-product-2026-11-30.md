# Earn product, referrer home and business invites (2026-11-30)

## Before
- /earn: marketing headline, a list of "live cities" (metros) or a city waitlist form, three rules, and an invite form that saved the business to Revvin ("We'll reach out to them").
- /me: email magic-link sign-in, then per business: personal link with Copy/Share, owed and paid totals, each referral's first name, date, status (New, Contacted, Quoted, Closed, Lost) and reward.
- fn_earn_get_link only worked for businesses inside a live metro and always emailed the link to signed-out visitors.

## Now
- /earn: location (use my location, or city) and trade filter; claimed, published, verified businesses with a reward, nearest first within about 80 km, list plus optional map. Cards show reward as written, the business's trigger text, Verified owner and Has paid rewards (count, never zero). Honest empty state with reward alert and invite. Three-line explainer with the direct-pay line.
- Refer someone (Earn card, profile): name, email, optional phone. New referrer sees the link at once; an existing one gets it by email only (no token lookup by email). One email with the link and /me link. Share, Text, Email, Copy, and a link to submit a specific person on /r/:slug.
- /me: stages Received, Contacted, Quoted, Closed, Reward owed, Reward paid; reward amount; last change date; "The business you invited has joined"; Refer someone else; reward alerts toggle; invite a business.
- Invite a business: directory search or typed name and city; ready message with /claim?q=&city=&invite=CODE sent from the visitor's phone. Revvin sends nothing to the business. Joined on first dashboard load after signup in the same tab.
- Dashboard Home: "Referrals I've sent" and "Refer to another business".

## Database
- 0081: fn_paid_reward_count (service only), fn_earn_find, fn_business_trust, fn_earn_get_link with optional phone.
- 0082: business_invites (RLS on, no client policies, service_role only), fn_create_business_invite, fn_invite_mark_joined, fn_my_referrals (adds updated_at), fn_my_joined_invites, fn_my_reward_alerts.
- 0083: seven earn events allowed in fn_submit_public_capture.
- 0084: fix for typed-name invites. 0085: single fn_earn_get_link signature (phone optional).

## Analytics
earn_search, earn_card_clicked, earn_refer_started, earn_link_created, earn_invite_started, earn_invite_shared, me_viewed: in FUNNEL_EVENTS and the database list (tested). /me and /dashboard use the milestone lane. "invite" is an ignored query key.
