import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { track, type FunnelEvent } from "@/lib/track";
import { loadSupabase } from "@/lib/supabaseLazy";
import { capturePreview, previewSignupUrl, storePreview, suggestedReward } from "@/lib/instantPreview";
import { listingClaimPreview, loadListing, tradePlace } from "@/lib/directory";
import { FIND_MIN_CHARS, type FindRow } from "@/lib/findBusiness";

export interface FinderEvents { search: FunnelEvent; result: FunnelEvent; add: FunnelEvent }
export const HOME_FINDER_EVENTS: FinderEvents = { search: "home_find_business_search", result: "home_find_business_claim_click", add: "home_find_business_add_click" };
export const CLAIM_FINDER_EVENTS: FinderEvents = { search: "claim_search", result: "claim_result_clicked", add: "claim_add_clicked" };

export async function findBusinesses(name: string, city: string): Promise<FindRow[]> {
  const db = await loadSupabase();
  const { data, error } = await db.rpc("fn_directory_find" as never, { p_name: name, p_city: city || null, p_limit: 6 } as never);
  if (error) throw new Error(error.message);
  return (data ?? []) as FindRow[];
}

/** Find-your-business search shared by the homepage and /claim. Typed text is never sent to analytics. */
export default function BusinessFinder({ events, initialName = "", initialCity = "", idPrefix = "find", buttonLabel = "Find my business" }: {
  events: FinderEvents; initialName?: string; initialCity?: string; idPrefix?: string; buttonLabel?: string;
}) {
  const navigate = useNavigate();
  const [name, setName] = useState(initialName);
  const [city, setCity] = useState(initialCity);
  const [rows, setRows] = useState<FindRow[] | null>(null);
  const searched = useRef(false);
  const seq = useRef(0);

  const typed = name.trim();
  useEffect(() => {
    if (typed.length < FIND_MIN_CHARS) { setRows(null); return; }
    const id = ++seq.current;
    const t = window.setTimeout(() => {
      if (!searched.current) { searched.current = true; track(events.search); }
      findBusinesses(typed, city.trim()).then((r) => { if (id === seq.current) setRows(r); }).catch(() => { if (id === seq.current) setRows([]); });
    }, 300);
    return () => window.clearTimeout(t);
  }, [typed, city, events.search]);

  const claim = async (slug: string) => {
    track(events.result);
    const listing = await loadListing(slug).catch(() => null);
    if (!listing) { navigate(`/b/${slug}`); return; }
    const data = listingClaimPreview(listing);
    storePreview(data);
    navigate(previewSignupUrl(data));
  };
  const add = () => {
    track(events.add);
    const data = capturePreview(typed, "other", suggestedReward("other"), window.location.href);
    const c = city.trim().slice(0, 120);
    if (c) data.city = c;
    storePreview(data);
    navigate(previewSignupUrl(data));
  };

  return (
    <div className="min-w-0">
      <form className="flex flex-col gap-3 sm:flex-row" role="search" onSubmit={(e) => { e.preventDefault(); if (typed.length >= FIND_MIN_CHARS && rows?.length === 0) add(); }}>
        <label className="sr-only" htmlFor={`${idPrefix}-name`}>Business name</label>
        <Input id={`${idPrefix}-name`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Business name" maxLength={80} autoComplete="organization" className="h-12 bg-background sm:flex-[1.4]" />
        <label className="sr-only" htmlFor={`${idPrefix}-city`}>City (optional)</label>
        <Input id={`${idPrefix}-city`} value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" maxLength={60} autoComplete="address-level2" className="h-12 bg-background sm:flex-1" />
        <Button type="submit" className="h-12 shrink-0 px-5"><Search className="mr-1.5 h-4 w-4" aria-hidden />{buttonLabel}</Button>
      </form>
      {rows && (
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-background" aria-live="polite" data-testid="find-results">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-foreground">{r.name}</span>
                <span className="block truncate text-sm text-muted-foreground">{tradePlace(r)}</span>
              </span>
              {r.claimed ? (
                <span className="flex shrink-0 items-center gap-3">
                  <span className="rounded border border-line px-1.5 py-0.5 text-xs text-muted-foreground">Claimed</span>
                  <Link to={`/b/${r.slug}`} className="text-sm font-semibold text-primary underline underline-offset-4">View profile</Link>
                </span>
              ) : (
                <Button size="sm" variant="line" className="shrink-0" onClick={() => claim(r.slug)}>Claim it free</Button>
              )}
            </li>
          ))}
          <li className="px-4 py-3">
            <button type="button" onClick={add} className="text-left text-sm font-semibold text-primary underline underline-offset-4" data-testid="find-add">
              {rows.length ? `Can't find it? Add ${typed} free` : `We don't have it yet. Add ${typed} free.`}
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
