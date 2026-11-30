import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { loadSupabase } from "@/lib/supabaseLazy";
import { track } from "@/lib/track";
import { boostError, boostMissingLabels, earliestStart, validateBoost, BOOST_PRICE_LINE } from "@/lib/boost";

interface Biz { service_area: string | null; city: string | null; category: string | null; industry: string | null }

/** Signed-in owner form. Stores the request and emails the team; no payment is taken. */
export default function BoostRequestForm({ userId }: { userId: string }) {
  const [biz, setBiz] = useState<Biz | null | undefined>(undefined);
  const [missing, setMissing] = useState<string[]>([]);
  const [area, setArea] = useState(""); const [trade, setTrade] = useState("");
  const [start, setStart] = useState(earliestStart()); const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false); const [started, setStarted] = useState(false);

  useEffect(() => {
    let live = true;
    void (async () => {
      const supabase = await loadSupabase();
      const [{ data: rows }, { data: mine }] = await Promise.all([
        supabase.from("businesses").select("service_area, city, category, industry").eq("user_id", userId).order("created_at").limit(1),
        supabase.rpc("fn_my_boosts"),
      ]);
      if (!live) return;
      const b = (rows?.[0] as Biz | undefined) ?? null;
      setBiz(b);
      setMissing(((mine as { missing?: string[] } | null)?.missing) ?? []);
      if (b) { setArea(b.service_area || b.city || ""); setTrade(b.category || b.industry || ""); }
    })();
    return () => { live = false; };
  }, [userId]);

  const begin = () => { if (!started) { setStarted(true); track("boost_request_started"); } };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateBoost({ area, trade, start, note });
    if (v) return setErr(v);
    setBusy(true); setErr(null);
    const supabase = await loadSupabase();
    const { error } = await supabase.rpc("fn_boost_request", { p_service_area: area.trim(), p_trade: trade.trim(), p_start_date: start, p_note: note.trim() });
    setBusy(false);
    if (error) return setErr(boostError(error.message));
    track("boost_request_submitted");
    setDone(true);
  };

  if (biz === undefined) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading your business</p>;
  if (biz === null) return <p className="text-sm">Boost is for claimed businesses. <Link className="font-semibold underline" to="/claim">Claim your business free</Link> first.</p>;
  if (missing.length > 0) return (
    <div data-testid="boost-not-ready">
      <p className="font-semibold text-foreground">Your profile needs a few things first:</p>
      <ul className="mt-2 list-disc pl-5 text-sm">{boostMissingLabels(missing).map((m) => <li key={m}>{m}</li>)}</ul>
      <Button asChild className="mt-4 h-11"><Link to="/dashboard?tab=profile">Open profile strength</Link></Button>
    </div>
  );
  if (done) return (
    <div role="status" data-testid="boost-sent">
      <p className="text-lg font-semibold text-forest">Request sent</p>
      <p className="mt-1 text-sm text-muted-foreground">The Revvin team will email you to confirm timing and payment. No payment is taken in the app.</p>
    </div>
  );
  return (
    <form onSubmit={submit} onFocus={begin} className="grid gap-4" noValidate>
      <div><Label htmlFor="boost-area">Service area</Label><Input id="boost-area" className="mt-1 h-11" value={area} onChange={(e) => setArea(e.target.value)} maxLength={200} /></div>
      <div><Label htmlFor="boost-trade">Trade</Label><Input id="boost-trade" className="mt-1 h-11" value={trade} onChange={(e) => setTrade(e.target.value)} maxLength={80} /></div>
      <div><Label htmlFor="boost-start">Start date</Label><Input id="boost-start" type="date" className="mt-1 h-11" min={earliestStart()} value={start} onChange={(e) => setStart(e.target.value)} /></div>
      <div><Label htmlFor="boost-note">Note (optional)</Label><Textarea id="boost-note" className="mt-1" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} /></div>
      {err && <p className="text-sm text-destructive" aria-live="polite">{err}</p>}
      <Button type="submit" className="h-12" disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Request a Boost</Button>
      <p className="text-xs text-muted-foreground">{BOOST_PRICE_LINE}. The team confirms timing and payment by email. Nothing is charged here.</p>
    </form>
  );
}
