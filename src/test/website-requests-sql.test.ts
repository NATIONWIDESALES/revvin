// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const OWNER = "00000000-0000-4000-8000-000000000001", OTHER = "00000000-0000-4000-8000-000000000002";
const BIZ = "10000000-0000-4000-8000-000000000001", BIZ2 = "10000000-0000-4000-8000-000000000002";
let db: PGlite;
const as = async (uid: string, role = "authenticated", aal = "aal1") => db.exec(`RESET ROLE; SET test.uid='${uid}'; SET test.aal='${aal}'; SET ROLE ${role};`);
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT jsonb_build_object('aal',current_setting('test.aal',true)) $$;
    CREATE TABLE user_roles(user_id uuid,role text);
    CREATE FUNCTION has_role(uuid,text) RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$ SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=$1 AND role=$2) $$;
    CREATE TABLE profiles(user_id uuid, full_name text);
    CREATE TABLE businesses(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,name text,slug text,category text,industry text,city text,state text,phone text,website text,is_demo boolean DEFAULT false,is_internal boolean DEFAULT false,promo_emails_opt_out boolean DEFAULT false,is_published boolean DEFAULT false,ownership_status text DEFAULT 'pending');
    CREATE FUNCTION fn_site_eligible(businesses) RETURNS boolean LANGUAGE sql AS $$ SELECT $1.is_published AND $1.ownership_status='verified' $$;
    CREATE FUNCTION fn_rate_bucket_hit(text,interval,integer) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    CREATE TABLE suppressed_emails(email text); CREATE TABLE sent(payload jsonb);
    CREATE FUNCTION enqueue_email(text,jsonb) RETURNS void LANGUAGE sql AS $$ INSERT INTO sent VALUES($2) $$;
    CREATE FUNCTION fn_email_unsubscribe_token(text) RETURNS text LANGUAGE sql AS $$ SELECT 'fixture-token' $$;
    CREATE TABLE funnel_events(event text,meta jsonb);
    CREATE FUNCTION fn_submit_public_capture(p_kind text,p_data jsonb) RETURNS boolean LANGUAGE plpgsql AS $$ DECLARE allowed_events text[]:=ARRAY['domain_request_submitted']; BEGIN IF NOT(p_data->>'event'=ANY(allowed_events)) THEN RAISE EXCEPTION 'invalid_event'; END IF; INSERT INTO funnel_events VALUES(p_data->>'event',p_data->'meta'); RETURN true; END $$;
    INSERT INTO auth.users VALUES('${OWNER}','owner@example.test','{}'),('${OTHER}','other@example.test','{}');
    INSERT INTO profiles VALUES('${OWNER}','Owner'),('${OTHER}','Other');
    INSERT INTO businesses(id,user_id,name,slug,category,city,state,phone,website) VALUES('${BIZ}','${OWNER}','Roofing','roofing','Roofing','Dallas','TX','555','https://example.com/'),('${BIZ2}','${OTHER}','Plumbing','plumbing','Plumbing','Dallas','TX','555',NULL);
    GRANT USAGE ON SCHEMA public,auth TO anon,authenticated; GRANT SELECT ON businesses TO authenticated;`);
  await db.exec(readFileSync("drizzle/migrations/0089_website_capture_requests.sql", "utf8"));
}, 30000);
beforeEach(async () => { await db.exec("BEGIN"); await as(OWNER); });
afterEach(async () => { await db.exec("ROLLBACK; RESET ROLE"); });
afterAll(async () => { await db.close(); });
const request = async (source = "dashboard", note = "") => (await db.query<{ id: string }>(`SELECT fn_website_request('${BIZ}',$1,NULL,$2) id`, [source, note])).rows[0].id;

describe("website request storage and permissions", () => {
  it("keeps one open request and updates it without duplicate email", async () => {
    const first = await request(); const second = await request("profile");
    expect(second).toBe(first);
    expect((await db.query("SELECT source,status FROM website_requests")).rows).toEqual([{ source: "profile", status: "new" }]);
    await db.exec("RESET ROLE");
    expect((await db.query("SELECT payload->>'to' recipient FROM sent")).rows).toEqual([{ recipient: "info@revvin.co" }, { recipient: "owner@example.test" }]);
  });
  it("merges a second direct owner insert into the open request", async () => {
    const first = await request();
    await db.exec(`INSERT INTO website_requests(business_id,user_id,source,current_website) VALUES('${BIZ}','${OWNER}','claim','EXAMPLE.org')`);
    expect((await db.query("SELECT id,source,current_website FROM website_requests")).rows).toEqual([{ id: first, source: "claim", current_website: "https://example.org/" }]);
  });
  it.each(["contacted", "preview_sent"])("reuses an open %s request", async status => {
    const id = await request(); await db.exec(`RESET ROLE; INSERT INTO user_roles VALUES('${OTHER}','admin')`);
    await as(OTHER, "authenticated", "aal2");
    await db.query(`SELECT fn_admin_website_update('${id}',$1,NULL,'')`, [status]);
    await as(OWNER); expect(await request("profile")).toBe(id);
    expect((await db.query("SELECT status FROM website_requests")).rows).toEqual([{ status }]);
  });
  it("an owner cannot read another business's requests", async () => {
    await request(); await as(OTHER);
    expect((await db.query("SELECT id FROM website_requests")).rows).toEqual([]);
    await expect(db.query(`SELECT fn_website_request('${BIZ}','profile',NULL,NULL)`)).rejects.toThrow(/not_authorized/);
  });
  it("anon cannot insert", async () => {
    await as("", "anon");
    await expect(db.exec(`INSERT INTO website_requests(business_id,user_id,source) VALUES('${BIZ}','${OWNER}','signup')`)).rejects.toThrow(/permission denied/);
  });
  it("anon cannot call the request writer", async () => {
    await as("", "anon");
    await expect(db.query(`SELECT fn_website_request('${BIZ}','signup',NULL,NULL)`)).rejects.toThrow(/permission denied/);
  });
  it("an owner cannot insert for another business", async () => {
    await expect(db.exec(`INSERT INTO website_requests(business_id,user_id,source) VALUES('${BIZ2}','${OWNER}','profile')`)).rejects.toThrow(/not_authorized|row-level security/);
  });
  it("an owner cannot update status or quoted amount", async () => {
    const id = await request();
    expect((await db.query(`UPDATE website_requests SET status='won',quoted_amount=50 WHERE id='${id}' RETURNING id`)).rows).toEqual([]);
  });
  it("an owner cannot forge admin fields on insert", async () => {
    await expect(db.exec(`INSERT INTO website_requests(business_id,user_id,source,status) VALUES('${BIZ}','${OWNER}','dashboard','won')`)).rejects.toThrow(/invalid_request/);
  });
  it("admin reads and updates all only with two-step assurance, and closed requests allow a new request", async () => {
    const id = await request(); await db.exec(`RESET ROLE; INSERT INTO user_roles VALUES('${OTHER}','admin')`);
    await as(OTHER);
    await expect(db.query("SELECT fn_admin_website_requests()" )).rejects.toThrow(/not_authorized/);
  });
  it("two-step admin can quote and close, while new request keeps history", async () => {
    const id = await request(); await db.exec(`RESET ROLE; INSERT INTO user_roles VALUES('${OTHER}','admin')`); await as(OTHER,"authenticated","aal2");
    expect((await db.query<{ list: { id: string }[] }>("SELECT fn_admin_website_requests() list")).rows[0].list[0].id).toBe(id);
    expect((await db.query("SELECT id FROM website_requests")).rows).toEqual([{ id }]);
    expect((await db.query(`UPDATE website_requests SET admin_notes='reviewed' WHERE id='${id}' RETURNING admin_notes`)).rows).toEqual([{ admin_notes: "reviewed" }]);
    await db.query(`SELECT fn_admin_website_update('${id}','won',300,'approved')`);
    await as(OWNER); const next = await request(); expect(next).not.toBe(id);
    expect((await db.query("SELECT status,quoted_amount::text amount FROM website_requests ORDER BY status")).rows).toEqual([{ status: "new", amount: null }, { status: "won", amount: "300" }]);
  });
  it("dashboard notes are bounded to 500 characters", async () => {
    await request("dashboard", "a".repeat(500));
    await expect(request("dashboard", "a".repeat(501))).rejects.toThrow(/invalid_request/);
  });
  it("non-dashboard sources cannot send notes", async () => {
    await expect(request("profile", "note")).rejects.toThrow(/invalid_request/);
  });
  it("database accepts the new event and source in meta", async () => {
    await db.exec("RESET ROLE; SELECT fn_submit_public_capture('funnel_events','{\"event\":\"website_preview_requested\",\"meta\":{\"source\":\"signup\"}}')");
    expect((await db.query("SELECT event,meta FROM funnel_events")).rows).toEqual([{ event: "website_preview_requested", meta: { source: "signup" } }]);
  });
});
describe("signup and existing email gates", () => {
  it.each([
    ["  YourBusiness.COM  ", "https://yourbusiness.com/"],
    ["HTTP://Example.COM/Contact", "http://example.com/Contact"],
    ["example.com?x=1", "https://example.com/?x=1"],
    ["obvious junk", null], ["javascript:alert(1)", null], ["https://user:pass@example.com", null],
  ])("normalizes %s on the server too", async (input, output) => {
    expect((await db.query<{ website: string | null }>("SELECT fn_normalize_business_website($1) website", [input])).rows[0].website).toBe(output);
  });
  it("signup insertion saves a normalized website and requested lead without a client session", async () => {
    await db.exec(`RESET ROLE; UPDATE auth.users SET raw_user_meta_data='{ "business_website":"  EXAMPLE.COM/Work  ","website_preview_requested":true}' WHERE id='${OTHER}'; INSERT INTO businesses(user_id,name,category,city) VALUES('${OTHER}','New Roofs','Roofing','Dallas');`);
    expect((await db.query("SELECT website FROM businesses WHERE name='New Roofs'")).rows).toEqual([{ website: "https://example.com/Work" }]);
    expect((await db.query("SELECT source,current_website,user_id FROM website_requests")).rows).toEqual([{ source: "signup", current_website: "https://example.com/Work", user_id: OTHER }]);
  });
  it("invalid website stays optional and unticked signup creates no request", async () => {
    await db.exec(`RESET ROLE; UPDATE auth.users SET raw_user_meta_data='{ "business_website":"obvious junk"}' WHERE id='${OTHER}'; INSERT INTO businesses(user_id,name) VALUES('${OTHER}','New Business');`);
    expect((await db.query("SELECT website FROM businesses WHERE name='New Business'")).rows).toEqual([{ website: null }]);
    expect((await db.query("SELECT id FROM website_requests")).rows).toEqual([]);
  });
  it("does not link an unavailable mini-site in the owner email", async () => {
    await request(); await db.exec("RESET ROLE");
    const rows = (await db.query<{ payload: { text: string; unsubscribe_token: string } }>("SELECT payload FROM sent WHERE payload->>'label'='website_request_owner'")).rows;
    expect(rows).toHaveLength(1); expect(rows[0].payload.text).not.toContain("/site/"); expect(rows[0].payload.unsubscribe_token).toBe("fixture-token");
  });
  it("includes the mini-site link only for live eligible sites", async () => {
    await db.exec(`RESET ROLE; UPDATE businesses SET is_published=true,ownership_status='verified' WHERE id='${BIZ}'`); await as(OWNER); await request(); await db.exec("RESET ROLE");
    const rows = (await db.query<{ text: string }>("SELECT payload->>'text' text FROM sent WHERE payload->>'label'='website_request_owner'")).rows;
    expect(rows[0].text).toContain("https://revvin.co/site/roofing");
  });
  it.each(["is_demo", "is_internal"])("%s suppresses both emails", async column => {
    await db.exec(`RESET ROLE; UPDATE businesses SET ${column}=true WHERE id='${BIZ}'`); await as(OWNER); await request(); await db.exec("RESET ROLE");
    expect((await db.query("SELECT * FROM sent")).rows).toEqual([]);
  });
  it("suppressed owner is not emailed", async () => {
    await db.exec("RESET ROLE; INSERT INTO suppressed_emails VALUES('owner@example.test')"); await as(OWNER); await request(); await db.exec("RESET ROLE");
    expect((await db.query("SELECT payload->>'to' recipient FROM sent")).rows).toEqual([{ recipient: "info@revvin.co" }]);
  });
  it("owner opt-out is respected", async () => {
    await db.exec(`RESET ROLE; UPDATE businesses SET promo_emails_opt_out=true WHERE id='${BIZ}'`); await as(OWNER); await request(); await db.exec("RESET ROLE");
    expect((await db.query("SELECT payload->>'to' recipient FROM sent")).rows).toEqual([{ recipient: "info@revvin.co" }]);
  });
});