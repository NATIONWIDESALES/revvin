import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { findBusinesses } from "@/components/marketing/BusinessFinder";
import type { FindRow } from "@/lib/findBusiness";
import { tradePlace } from "@/lib/directory";
import { createInvite, inviteClaimLink, inviteMessage } from "@/lib/earnFind";
import { track } from "@/lib/track";
import ShareActions from "@/components/earn/ShareActions";

/**
 * "Invite a business you trust". Finds it in the directory or takes a typed
 * name and city, then gives a ready message with its /claim link. Revvin sends
 * nothing to the business; the visitor sends it from their own phone.
 */
export default function InviteBusiness({ listing, idPrefix = "inv" }: { listing?: { slug: string; name: string; city: string | null }; idPrefix?: string }) {
  const { user } = useAuth();
  const [name, setName] = useState(listing?.name ?? "");
  const [city, setCity] = useState(listing?.city ?? "");
  const [email, setEmail] = useState("");
  const [rows, setRows] = useState<FindRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState<{ name: string; link: string } | null>(null);
  const [started, setStarted] = useState(false);
  const start = () => { if (!started) { setStarted(true); track("earn_invite_started"); } };

  const make = async (pick: { slug?: string; name: string; city: string | null }) => {
    setBusy(true); setError(null);
    const r = await createInvite({ listingSlug: pick.slug, name: pick.name, city: pick.city ?? "", email: user ? "" : email });
    setBusy(false);
    if (r.error || !r.data) { setError(r.error); return; }
    setReady({ name: r.data.name, link: inviteClaimLink(window.location.origin, r.data.name, r.data.city, r.data.code) });
  };
  const search = async (e: React.FormEvent) => {
    e.preventDefault(); start();
    if (name.trim().length < 2) { setError("Enter the business name."); return; }
    setBusy(true); setError(null);
    try { setRows(await findBusinesses(name.trim(), city.trim())); } catch { setRows([]); }
    setBusy(false);
  };

  if (ready) {
    const text = inviteMessage(ready.name, ready.link);
    return (
      <div className="space-y-3" data-testid="invite-ready">
        <p className="font-semibold">Send this to {ready.name}</p>
        <p className="rounded-lg bg-muted p-3 text-sm">{text}</p>
        <ShareActions text={text} subject={`Your free Revvin profile`} copyValue={ready.link} onShared={() => track("earn_invite_shared")} />
        <p className="text-xs text-muted-foreground">Revvin does not contact the business. {user ? "If they join through this link, you will see it on your referrals page." : email ? "If they join through this link, you will see it when you sign in to your referrals page with that email." : ""}</p>
      </div>
    );
  }

  if (listing) {
    return (
      <div className="space-y-3">
        {!user && <div><Label htmlFor={`${idPrefix}-email`}>Your email (optional, to see when they join)</Label><Input id={`${idPrefix}-email`} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5 h-11" /></div>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button className="h-11 w-full sm:w-auto" disabled={busy} onClick={() => { start(); void make({ slug: listing.slug, name: listing.name, city: listing.city }); }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : `Invite ${listing.name}`}</Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <form onSubmit={search} noValidate className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div><Label htmlFor={`${idPrefix}-name`}>Business name</Label><Input id={`${idPrefix}-name`} value={name} onFocus={start} onChange={(e) => setName(e.target.value)} className="mt-1.5 h-11" /></div>
        <div><Label htmlFor={`${idPrefix}-city`}>City</Label><Input id={`${idPrefix}-city`} autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} className="mt-1.5 h-11" /></div>
        <Button type="submit" className="h-11" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Find it"}</Button>
      </form>
      {!user && <div><Label htmlFor={`${idPrefix}-email`}>Your email (optional, to see when they join)</Label><Input id={`${idPrefix}-email`} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5 h-11" /></div>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {rows && (
        <ul className="divide-y divide-line rounded-xl border border-line" aria-live="polite">
          {rows.filter((r) => !r.claimed).map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{r.name}</span><span className="block truncate text-sm text-muted-foreground">{tradePlace(r)}</span></span>
              <Button size="sm" variant="line" disabled={busy} onClick={() => void make({ slug: r.slug, name: r.name, city: r.city })}>Invite</Button>
            </li>
          ))}
          <li className="px-3 py-2">
            <button type="button" className="text-left text-sm font-semibold text-primary underline underline-offset-4" disabled={busy} onClick={() => void make({ name: name.trim(), city: city.trim() || null })}>
              {rows.some((r) => !r.claimed) ? `Not listed? Invite ${name.trim()} anyway` : `Invite ${name.trim()}`}
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
