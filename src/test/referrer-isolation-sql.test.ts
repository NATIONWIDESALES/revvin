// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

const file = (re = /_referrer_home_and_business_invites\.sql$/) => `drizzle/migrations/${readdirSync("drizzle/migrations").find((n) => re.test(n))}`;
const A = "00000000-0000-0000-0000-00000000000a", B = "00000000-0000-0000-0000-00000000000b";

async function setup() {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email text);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE FUNCTION public.fn_email_owned() RETURNS boolean LANGUAGE sql AS $$ SELECT auth.uid() IS NOT NULL $$;
    CREATE FUNCTION public.fn_rate_bucket_hit(k text, w interval, m int) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    CREATE FUNCTION public.fn_request_bucket() RETURNS text LANGUAGE sql AS $$ SELECT 'ip' $$;
    CREATE FUNCTION public.fn_bot_reason(ua text, r text) RETURNS text LANGUAGE sql AS $$ SELECT NULL::text $$;
    CREATE TABLE public.businesses(id uuid PRIMARY KEY, name text, slug text, offer_amount text, is_demo boolean, user_id uuid, created_at timestamptz DEFAULT now());
    CREATE FUNCTION public.fn_directory_business_rows() RETURNS TABLE(slug text, has_reward boolean) LANGUAGE sql AS $$ SELECT slug, offer_amount IS NOT NULL FROM public.businesses $$;
    CREATE TABLE public.directory_listings(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text, name text, city text);
    CREATE TABLE public.referrers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid, name text, email text, token text);
    CREATE TABLE public.leads(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), referrer_id uuid, lead_name text, lead_email text, lead_phone text, status text, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
    CREATE TABLE public.rewards(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), lead_id uuid, amount numeric, status text, created_at timestamptz DEFAULT now(), marked_paid_at timestamptz);
    CREATE TABLE public.marketplace_reward_alerts(email text, unsubscribed_at timestamptz);
    INSERT INTO auth.users VALUES ('${A}', 'alice@x.co'), ('${B}', 'bob@x.co');
    INSERT INTO public.businesses(id, name, slug, offer_amount) VALUES ('10000000-0000-0000-0000-000000000001', 'Roofs', 'roofs', '$250');
    INSERT INTO public.referrers(id, business_id, name, email, token) VALUES
      ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'Alice', 'Alice@x.co', 'tok-alice'),
      ('20000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000001', 'Bob', 'bob@x.co', 'tok-bob');
    INSERT INTO public.leads(id, referrer_id, lead_name, lead_email, lead_phone, status) VALUES
      ('30000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', 'Carol Smith', 'carol@private.co', '5550001111', 'closed_won'),
      ('30000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-00000000000b', 'Dave Jones', 'dave@private.co', '5550002222', 'new');
    INSERT INTO public.rewards(lead_id, amount, status, marked_paid_at) VALUES ('30000000-0000-0000-0000-00000000000a', 250, 'paid', now());
    INSERT INTO public.marketplace_reward_alerts VALUES ('alice@x.co', NULL), ('bob@x.co', NULL);`);
  await db.exec(readFileSync(file(), "utf8").replace(/--> statement-breakpoint/g, ""));
  await db.exec(readFileSync(file(/_fix_business_invite_typed_name\.sql$/), "utf8"));
  await db.exec("GRANT USAGE ON SCHEMA public, auth TO anon, authenticated");
  return db;
}
const as = async (db: PGlite, uid: string | null, role = "authenticated") => { await db.exec(`RESET ROLE; SET test.uid = '${uid ?? ""}'; SET ROLE ${role}`); };
const one = async <T,>(db: PGlite, sql: string, p: unknown[] = []) => (await db.query<{ r: T }>(sql, p)).rows[0].r;

describe("referrer data isolation", () => {
  it("each referrer sees only their own referrals, with first names only and no contact details", async () => {
    const db = await setup();
    try {
      await as(db, A);
      const mine = await one<any[]>(db, "SELECT public.fn_my_referrals() r");
      expect(mine).toHaveLength(1);
      expect(mine[0].token).toBe("tok-alice");
      expect(mine[0].referrals.map((r: any) => r.lead_first_name)).toEqual(["Carol"]);
      expect(mine[0].referrals[0]).toMatchObject({ status: "closed", reward_status: "paid", reward_amount: 250 });
      const text = JSON.stringify(mine);
      for (const leak of ["Dave", "tok-bob", "carol@private.co", "5550001111", "Smith"]) expect(text).not.toContain(leak);

      await as(db, B);
      const bob = await one<any[]>(db, "SELECT public.fn_my_referrals() r");
      expect(bob.map((x: any) => x.token)).toEqual(["tok-bob"]);
      expect(JSON.stringify(bob)).not.toContain("Carol");

      await as(db, null, "anon");
      expect(await one(db, "SELECT public.fn_my_referrals() r")).toEqual([]);
    } finally { await db.close(); }
  }, 30000);

  it("invites and joined businesses are private to the inviter, and the table is not readable directly", async () => {
    const db = await setup();
    try {
      await as(db, A);
      const inv = await one<{ code: string }>(db, "SELECT public.fn_create_business_invite(NULL, 'Gutter Pros', 'Denver', NULL) r");
      expect(inv.code).toMatch(/^[a-f0-9]{12}$/);
      await expect(db.query("SELECT * FROM public.business_invites")).rejects.toThrow();
      await db.exec("RESET ROLE");
      await db.exec(`INSERT INTO public.businesses(id, name, slug, offer_amount, user_id, created_at) VALUES ('10000000-0000-0000-0000-000000000002', 'Gutter Pros', 'gutter-pros', '$100', '${B}', now())`);
      await as(db, B);
      expect(await one(db, "SELECT public.fn_invite_mark_joined($1) r", [inv.code])).toBe(true);
      expect(await one(db, "SELECT public.fn_invite_mark_joined($1) r", [inv.code])).toBe(false);
      expect(await one(db, "SELECT public.fn_my_joined_invites() r")).toEqual([]);
      await as(db, A);
      const joined = await one<any[]>(db, "SELECT public.fn_my_joined_invites() r");
      expect(joined.map((j) => j.slug)).toEqual(["gutter-pros"]);
    } finally { await db.close(); }
  }, 30000);

  it("reward alert setting changes only the signed-in email", async () => {
    const db = await setup();
    try {
      await as(db, A);
      expect(await one(db, "SELECT public.fn_my_reward_alerts(false) r")).toEqual({ total: 1, active: 0 });
      await as(db, B);
      expect(await one(db, "SELECT public.fn_my_reward_alerts() r")).toEqual({ total: 1, active: 1 });
      await as(db, null, "anon");
      await expect(db.query("SELECT public.fn_my_reward_alerts() r")).rejects.toThrow();
    } finally { await db.close(); }
  }, 30000);
});
