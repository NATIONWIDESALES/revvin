// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

const MIG = `drizzle/migrations/${readdirSync("drizzle/migrations").find((n) => /_boost_requests_and_team_links\.sql$/.test(n))}`;
const OWNER = "00000000-0000-0000-0000-0000000000a1", OTHER = "00000000-0000-0000-0000-0000000000b2";
const BIZ = "10000000-0000-0000-0000-000000000001", BIZ2 = "10000000-0000-0000-0000-000000000002";

async function setup(plan = "free") {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email text);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT jsonb_build_object('aal', current_setting('test.aal', true)) $$;
    CREATE TABLE public.user_roles(user_id uuid, role text);
    CREATE FUNCTION public.has_role(u uuid, r text) RETURNS boolean LANGUAGE sql AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=u AND role=r) $$;
    CREATE FUNCTION public.fn_rate_bucket_hit(k text, w interval, m int) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    CREATE TABLE public.sent(q text, p jsonb);
    CREATE FUNCTION public.enqueue_email(q text, p jsonb) RETURNS bigint LANGUAGE sql AS $$ INSERT INTO public.sent VALUES (q,p); SELECT 1::bigint $$;
    CREATE FUNCTION public.fn_email_unsubscribe_token(e text) RETURNS text LANGUAGE sql AS $$ SELECT 'tok' $$;
    CREATE TABLE public.suppressed_emails(email text);
    CREATE TABLE public.businesses(id uuid PRIMARY KEY, user_id uuid, name text, slug text, logo_url text, description text, offer_amount text, is_published boolean, plan text, logo text, created_at timestamptz DEFAULT now());
    CREATE FUNCTION public.fn_effective_plan(b uuid) RETURNS text LANGUAGE sql AS $$ SELECT plan FROM public.businesses WHERE id=b $$;
    CREATE TABLE public.referrers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid, name text, email text, phone text, token text);
    CREATE TABLE public.leads(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid, referrer_id uuid, referrer_name text, referrer_email text, referrer_phone text, status text, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(), closed_at timestamptz);
    CREATE TABLE public.rewards(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid, lead_id uuid, referrer_name text, referrer_contact text, amount numeric, status text DEFAULT 'pending', created_at timestamptz DEFAULT now());
    CREATE TABLE public.business_daily_views(business_id uuid, day date, kind text, views int);
    CREATE TABLE public.quote_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid, created_at timestamptz DEFAULT now());
    CREATE FUNCTION public.fn_submit_public_capture(p_kind text, p_data jsonb) RETURNS boolean LANGUAGE plpgsql AS $f$ DECLARE allowed_events text[] := ARRAY['me_viewed']; BEGIN RETURN p_data->>'event' = ANY(allowed_events); END $f$;
    INSERT INTO auth.users VALUES ('${OWNER}', 'owner@x.co'), ('${OTHER}', 'other@x.co');
    INSERT INTO public.businesses(id, user_id, name, slug, logo_url, offer_amount, is_published, plan) VALUES
      ('${BIZ}', '${OWNER}', 'Roofs', 'roofs', 'https://x/logo.png', '$250', true, '${plan}'),
      ('${BIZ2}', '${OTHER}', 'Pipes', 'pipes', NULL, NULL, false, 'free');`);
  await db.exec(readFileSync(MIG, "utf8").replace(/--> statement-breakpoint/g, ""));
  await db.exec(`CREATE TRIGGER t AFTER UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.fn_autocreate_reward_on_won();
    GRANT USAGE ON SCHEMA public, auth TO anon, authenticated; GRANT SELECT ON public.businesses TO authenticated;`);
  return db;
}
const as = async (db: PGlite, uid: string | null, role = "authenticated", aal = "") => { await db.exec(`RESET ROLE; SET test.uid = '${uid ?? ""}'; SET test.aal = '${aal}'; SET ROLE ${role}`); };
const one = async <T,>(db: PGlite, sql: string) => (await db.query<{ r: T }>(sql)).rows[0].r;

describe("team links", () => {
  it("Free can add one team member; a second is refused with team_limit", async () => {
    const db = await setup("free");
    await as(db, OWNER);
    await one(db, "SELECT public.fn_team_add_member('Mike Lee','','','tech') r");
    await expect(db.query("SELECT public.fn_team_add_member('Sara','','','rep')")).rejects.toThrow(/team_limit/);
  });
  it("Pro and the Pro trial add more than one", async () => {
    const db = await setup("pro");
    await as(db, OWNER);
    await one(db, "SELECT public.fn_team_add_member('Mike','','','tech') r");
    await one(db, "SELECT public.fn_team_add_member('Sara','','','rep') r");
    const board = await one<any>(db, "SELECT public.fn_team_board() r");
    expect(board.members.map((m: any) => m.name)).toEqual(["Mike", "Sara"]);
  });
  it("member page shows only that member's own counts, no account needed", async () => {
    const db = await setup("pro");
    await as(db, OWNER);
    const mike = await one<any>(db, "SELECT public.fn_team_add_member('Mike Lee','','','tech') r");
    const sara = await one<any>(db, "SELECT public.fn_team_add_member('Sara','','','rep') r");
    await db.exec(`RESET ROLE; INSERT INTO public.leads(business_id, referrer_id, status) VALUES ('${BIZ}','${mike.id}','closed_won'),('${BIZ}','${mike.id}','new'),('${BIZ}','${sara.id}','new')`);
    await as(db, null, "anon");
    const page = await one<any>(db, `SELECT public.fn_team_member_page('${mike.member_token}') r`);
    expect(page).toMatchObject({ first_name: "Mike", role: "tech", sent: 2, closed: 1, token: mike.token });
    expect(JSON.stringify(page)).not.toContain(sara.token);
    expect(await one(db, `SELECT public.fn_team_member_page('${"0".repeat(64)}') r`)).toBeNull();
  });
  it("another owner cannot list or add to this team", async () => {
    const db = await setup("pro");
    await as(db, OWNER);
    await one(db, "SELECT public.fn_team_add_member('Mike','','','tech') r");
    await as(db, OTHER);
    const board = await one<any>(db, "SELECT public.fn_team_board() r");
    expect(board.members).toEqual([]);
  });
  it("a closed job from a team member uses the team reward and is labelled team", async () => {
    const db = await setup("pro");
    await as(db, OWNER);
    const mike = await one<any>(db, "SELECT public.fn_team_add_member('Mike','','','tech') r");
    await one(db, "SELECT public.fn_team_set_reward(75) r");
    await db.exec(`RESET ROLE; INSERT INTO public.referrers(business_id,name,token) VALUES ('${BIZ}','Cust','ctok');
      INSERT INTO public.leads(business_id, referrer_id, status) VALUES ('${BIZ}','${mike.id}','new'),('${BIZ}',(SELECT id FROM public.referrers WHERE token='ctok'),'new');
      UPDATE public.leads SET status='closed_won';`);
    const rows = (await db.query<{ amount: string; is_team: boolean }>("SELECT amount::text, is_team FROM public.rewards ORDER BY is_team DESC")).rows;
    expect(rows).toEqual([{ amount: "75", is_team: true }, { amount: "250", is_team: false }]);
  });
});

describe("boost requests", () => {
  it("stores a request, emails info@revvin.co and the owner, and takes no payment", async () => {
    const db = await setup();
    await as(db, OWNER);
    await one(db, "SELECT public.fn_boost_request('Denver, CO','Roofing', current_date + 3, 'mornings') r");
    await db.exec("RESET ROLE");
    const sent = (await db.query<{ p: any }>("SELECT p FROM public.sent")).rows.map((r) => r.p);
    expect(sent.map((p) => p.to)).toEqual(["info@revvin.co", "owner@x.co"]);
    expect(sent[1].text).toContain("confirm timing and payment");
    expect(sent[1].text).toContain("Revvin does not guarantee jobs.");
    expect(sent.every((p) => !/\u2014/.test(p.text))).toBe(true);
  });
  it("refuses a profile that is not ready", async () => {
    const db = await setup();
    await as(db, OTHER);
    await expect(db.query("SELECT public.fn_boost_request('Boise','Plumbing', current_date + 3, '')")).rejects.toThrow(/not_ready:published,logo,reward_or_description/);
  });
  it("only an admin with two-step sign-in can change status and results; completed shows real window counts", async () => {
    const db = await setup();
    await as(db, OWNER);
    const id = await one<string>(db, "SELECT public.fn_boost_request('Denver','Roofing', current_date + 1, '') r");
    await expect(db.query(`SELECT public.fn_admin_boost_update('${id}','completed','{}')`)).rejects.toThrow(/not_authorized/);
    await db.exec(`RESET ROLE; INSERT INTO public.user_roles VALUES ('${OTHER}','admin');
      INSERT INTO public.business_daily_views VALUES ('${BIZ}', current_date, 'profile', 12);
      INSERT INTO public.quote_requests(business_id) VALUES ('${BIZ}');`);
    await as(db, OTHER, "authenticated", "aal1");
    await expect(db.query(`SELECT public.fn_admin_boost_update('${id}','running','{}')`)).rejects.toThrow(/not_authorized/);
    await as(db, OTHER, "authenticated", "aal2");
    await expect(db.query(`SELECT public.fn_admin_boost_update('${id}','completed','{"impressions":"900"}')`)).rejects.toThrow(/dates_required/);
    await one(db, `SELECT public.fn_admin_boost_update('${id}','completed', jsonb_build_object('impressions','900','clicks','40','started_at',(now()-interval '1 day')::text,'ended_at',(now()+interval '1 day')::text)) r`);
    await as(db, OWNER);
    const mine = await one<any>(db, "SELECT public.fn_my_boosts() r");
    expect(mine.boosts[0]).toMatchObject({ status: "completed", impressions: 900, clicks: 40, window: { profile_views: 12, quote_requests: 1, referrals: 0 } });
  });
  it("accepts the six new tracking events in the database list", async () => {
    const db = await setup();
    for (const e of ["boost_page_viewed", "boost_request_started", "boost_request_submitted", "team_member_added", "team_link_shared", "team_leaderboard_viewed", "me_viewed"])
      expect(await one(db, `SELECT public.fn_submit_public_capture('funnel_events', '{"event":"${e}"}') r`)).toBe(true);
  });
});
