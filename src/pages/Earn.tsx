import { Suspense, lazy, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, LocateFixed } from "lucide-react";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EARN_COPY } from "@/content/earnPage";
import { TRADES, cityLocation, directoryRegulated, rewardAlert, type DirectoryEntry } from "@/lib/directory";
import { DIRECT_PAY_LINE, earnFind, paidWhen, trustBadges, type EarnFindRow } from "@/lib/earnFind";
import { track } from "@/lib/track";
import ReferDialog from "@/components/earn/ReferDialog";
import InviteBusiness from "@/components/earn/InviteBusiness";

const DirectoryMap = lazy(() => import("@/components/marketplace/DirectoryMap"));
const EARN_TRADES = TRADES.map((t) => t.name).filter((n) => !directoryRegulated(n));
const km = (d: number) => `${Math.max(1, Math.round(d * 0.621))} mi away`;

export function EarnFindCard({ row }: { row: EarnFindRow }) {
  const when = paidWhen(row.reward_trigger);
  const badges = trustBadges({ verified: row.is_verified, paid_rewards: row.paid_rewards });
  return (
    <li className="rounded-xl border-2 border-sign bg-card p-4" data-testid="earn-card" data-slug={row.slug}>
      <p className="font-display text-2xl leading-tight text-forest break-words">{row.reward_text}</p>
      {when && <p className="text-sm text-muted-foreground">{when}</p>}
      <p className="mt-2 font-semibold break-words">{row.name}</p>
      <p className="text-sm text-muted-foreground">{[row.category, row.city, km(row.distance_km)].filter(Boolean).join(" · ")}</p>
      {badges.length > 0 && <ul className="mt-2 flex flex-wrap gap-1.5">{badges.map((b) => <li key={b} className="rounded border border-line px-1.5 py-0.5 text-xs">{b}</li>)}</ul>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <ReferDialog biz={{ slug: row.slug, name: row.name, trade: row.category, city: row.city, reward: row.reward_text }} />
        <Link to={`/b/${row.slug}`} onClick={() => track("earn_card_clicked")} className="text-sm font-medium text-primary underline underline-offset-4">View profile</Link>
      </div>
    </li>
  );
}

function AlertSignup({ center, trade }: { center: { lat: number; lng: number }; trade: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setState("error"); return; }
    setState("busy");
    try { await rewardAlert(email, Math.round(center.lat * 100) / 100, Math.round(center.lng * 100) / 100, trade || null); setState("done"); track("earn_alert_signup"); }
    catch { setState("error"); }
  };
  if (state === "done") return <p role="status" className="text-sm font-medium">Done. We will email you when a business near you starts offering a reward.</p>;
  return (
    <form onSubmit={go} noValidate className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="flex-1"><Label htmlFor="earn-alert-email">Your email</Label><Input id="earn-alert-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5 h-11" /></div>
      <Button type="submit" className="h-11" disabled={state === "busy"}>Get an alert when one does</Button>
      {state === "error" && <p role="alert" className="text-sm text-destructive">Enter a valid email, then try again.</p>}
    </form>
  );
}

const Earn = () => {
  const [place, setPlace] = useState("");
  const [trade, setTrade] = useState("");
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [rows, setRows] = useState<EarnFindRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);

  const run = async (c: { lat: number; lng: number }, t = trade) => {
    setCenter(c); setBusy(true); setError(null);
    track("earn_search");
    try { setRows(await earnFind(c.lat, c.lng, t || null)); } catch { setError("Search is not available right now. Try again in a moment."); }
    setBusy(false);
  };
  const searchPlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (place.trim().length < 3) { setError("Enter a city or ZIP code."); return; }
    setBusy(true); setError(null);
    const c = await cityLocation(place).catch(() => null);
    if (!c) { setBusy(false); setError("We could not find that place. Try the city name."); return; }
    await run(c);
  };
  const useMine = () => {
    if (!navigator.geolocation) { setError("Your browser cannot share your location. Enter a city instead."); return; }
    setBusy(true); setError(null);
    navigator.geolocation.getCurrentPosition((p) => void run({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => { setBusy(false); setError("Location is off. Enter a city or ZIP code instead."); }, { timeout: 10000, maximumAge: 600000 });
  };
  const pins: DirectoryEntry[] = (rows ?? []).map((r) => ({ kind: "business", slug: r.slug, name: r.name, category: r.category, city: r.city, region: r.region, country: null, lat: r.lat, lng: r.lng, is_pro: false, is_verified: r.is_verified, has_reward: true, reward_text: r.reward_text, logo_url: null }));

  return (
    <>
      <SEOHead title={EARN_COPY.title} description={EARN_COPY.sub} path="/earn" />
      <section className="surface-forest">
        <div className="container max-w-5xl pb-10 pt-10 md:pb-14 md:pt-16">
          <h1 className="max-w-3xl text-[2.2rem] leading-[1.02] sm:text-5xl">{EARN_COPY.h1}</h1>
          <form onSubmit={searchPlace} noValidate className="mt-6 grid gap-3 rounded-[18px] bg-card p-4 text-foreground shadow-soft sm:grid-cols-[1.3fr_1fr_auto] sm:items-end" data-testid="earn-search">
            <div>
              <Label htmlFor="earn-place">City or ZIP</Label>
              <Input id="earn-place" autoComplete="postal-code" value={place} onChange={(e) => setPlace(e.target.value)} className="mt-1.5 h-12" placeholder="Denver or 80202" />
            </div>
            <div>
              <Label htmlFor="earn-trade">Trade</Label>
              <select id="earn-trade" value={trade} onChange={(e) => { setTrade(e.target.value); if (center) void run(center, e.target.value); }} className="mt-1.5 h-12 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="">All trades</option>
                {EARN_TRADES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <Button type="submit" className="h-12" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}</Button>
            <Button type="button" variant="outline" className="h-11 text-foreground sm:col-span-3 sm:justify-self-start" onClick={useMine}><LocateFixed className="mr-1.5 h-4 w-4" aria-hidden />Use my location</Button>
          </form>
          {error && <p role="alert" className="mt-3 rounded-md bg-card px-3 py-2 text-sm text-destructive">{error}</p>}
        </div>
      </section>

      <section className="container max-w-5xl py-8" aria-live="polite">
        {rows && rows.length > 0 && (
          <>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-2xl">{rows.length === 1 ? "1 business near you pays for referrals" : `${rows.length} businesses near you pay for referrals`}</h2>
              <Button variant="outline" size="sm" onClick={() => setShowMap((v) => !v)}>{showMap ? "Hide map" : "Show map"}</Button>
            </div>
            {showMap && center && (
              <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-muted" />}>
                <DirectoryMap className="mb-4 h-72 overflow-hidden rounded-xl" clusters={[]} pins={pins} selected={null} onMove={() => {}} onSelect={() => {}} onFail={() => setShowMap(false)} initialView={{ lat: center.lat, lng: center.lng, z: 10 }} />
              </Suspense>
            )}
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map((r) => <EarnFindCard key={r.slug} row={r} />)}</ul>
            <p className="mt-4 text-sm text-muted-foreground">{DIRECT_PAY_LINE}</p>
          </>
        )}
        {rows && rows.length === 0 && center && (
          <div className="rounded-[18px] border border-line bg-card p-5" data-testid="earn-empty">
            <h2 className="text-2xl">No businesses near you are offering rewards yet.</h2>
            <div className="mt-4"><AlertSignup center={center} trade={trade} /></div>
            <Button variant="line" className="mt-4 h-11" onClick={() => document.getElementById("invite")?.scrollIntoView({ behavior: "smooth", block: "start" })}>Invite a business you trust</Button>
          </div>
        )}

        <div className="mt-10 grid gap-8 md:grid-cols-2">
          <div>
            <h2 className="text-2xl">How it works</h2>
            <ol className="mt-3 space-y-3">
              {EARN_COPY.how.map((r, i) => (
                <li key={r} className="flex items-start gap-3">
                  <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-forest text-sm font-bold text-primary-foreground">{i + 1}</span>
                  <span className="pt-0.5">{r}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm"><Link to="/me" className="font-medium text-primary underline underline-offset-4">Already referring? See your referrals</Link></p>
          </div>
          <div id="invite" className="rounded-[14px] border border-line p-5">
            <h2 className="text-2xl">Invite a business you trust</h2>
            <p className="mb-3 mt-1 text-sm text-muted-foreground">Get a ready message with their free profile link to send from your phone. Revvin does not contact them.</p>
            <InviteBusiness idPrefix="earn-inv" />
          </div>
        </div>
      </section>
    </>
  );
};

export default Earn;
