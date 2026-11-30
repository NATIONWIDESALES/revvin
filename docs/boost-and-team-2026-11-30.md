# Boost requests and Team links (2026-11-30)

No Stripe, checkout, price, coupon or promo changes. No payment is taken in the app. Not published.

## Boost
- /boost: what it is, what the owner gets, "$100 for 7 days", "Most of the fee goes to ad spend. Revvin does not guarantee jobs." Signed-in owners get the request form (service area, trade, start date from tomorrow, optional note). Not-ready profiles see what is missing (published, logo, reward or description) and a link to profile strength.
- Boost card on dashboard Home and in the Marketplace profile tab; completed boosts show a results card (admin-entered impressions and clicks, plus profile views, quote requests and referrals counted from real rows between started_at and ended_at).
- Emails through the existing queue: info@revvin.co gets every request; the owner gets a confirmation (skipped if suppressed).
- Super admin: new Boosts tab (/__sa?tab=boosts) with status and results form; admin RPCs require admin role and two-step sign-in (aal2).

## Team
- Dashboard Team tab: add member (name, role, optional email/phone), personal link + QR, private member page link (/team/<token>, no account, own counts only), leaderboard (this month / all time: referrals, jobs closed, rewards), optional team reward, "ask me" card PDF.
- Lead inbox shows "via Mike, tech" for leads from a team member link.
- Rewards: a closed job from a team member uses the team reward when set and is labelled "Team reward" in Rewards. Owner pays directly.
- Gating: Free 1 member, Pro and trial unlimited (server-enforced). Second member on Free shows the upgrade prompt (label team_limit).
- "Team links and leaderboard" added to PRO_FEATURES and the email mirror; Pricing "Team, coming soon" block and waitlist replaced. /claim and structured data read the same config.
- Print: new TEAM_CARD_ASSET (3.5 x 2 in) rendered by the existing pdf-lib pipeline; Print pack points to Team. Business kit zip unchanged.

## Database (migration 0086)
- New table boost_requests (RLS on; owners select own; writes only via functions).
- referrers: is_team, team_role, member_token, team_added_at. businesses: team_reward_amount. rewards: is_team.
- Functions: fn_boost_ready, fn_boost_request, fn_boost_window_stats, fn_my_boosts, fn_admin_boosts, fn_admin_boost_update, fn_team_add_member, fn_team_remove_member, fn_team_set_reward, fn_team_board, fn_team_member_page (anon), fn_autocreate_reward_on_won (team reward), fn_submit_public_capture (6 events).

## Events
boost_page_viewed, boost_request_started, boost_request_submitted, team_member_added, team_link_shared, team_leaderboard_viewed: client FUNNEL_EVENTS and allow-lists, database list (tested). Member page sends no analytics (its URL holds a private token) and is excluded from Clarity and framing.

## Tests
New: src/test/team-boost-sql.test.ts, src/test/boost-team.test.ts. Full suite: 1,922 passed, 3 skipped, 0 failed.

## Unverified
Signed-in Team tab, Boost form, admin Boosts tab and the ask-me PDF were not opened in a browser; emails not seen arriving; real Boost results need a real campaign.
