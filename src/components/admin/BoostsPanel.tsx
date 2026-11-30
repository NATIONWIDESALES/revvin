import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { BOOST_STATUSES, BOOST_STATUS_LABEL, type BoostStatus, type BoostWindow } from "@/lib/boost";

type Row = {
  id: string; business_name: string; business_slug: string | null; owner_email: string | null; service_area: string; trade: string;
  start_date: string; note: string | null; status: BoostStatus; created_at: string;
  impressions: number | null; clicks: number | null; spend: number | null; profile_views: number | null; quote_requests: number | null; referrals: number | null;
  started_at: string | null; ended_at: string | null; window: BoostWindow | null;
};
const FIELDS = ["impressions", "clicks", "spend", "profile_views", "quote_requests", "referrals"] as const;
const toLocal = (iso: string | null) => (iso ? iso.slice(0, 16) : "");

export default function BoostsPanel() {
  const { toast } = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [edit, setEdit] = useState<Record<string, Record<string, string>>>({});
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("fn_admin_boosts");
    if (error) return toast({ title: "Could not load Boost requests", description: error.message, variant: "destructive" });
    setRows((data as unknown as Row[]) ?? []);
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  const val = (r: Row, k: string) => edit[r.id]?.[k] ?? (k === "started_at" || k === "ended_at" ? toLocal(r[k]) : k === "status" ? r.status : r[k as keyof Row] == null ? "" : String(r[k as keyof Row]));
  const set = (id: string, k: string, v: string) => setEdit((e) => ({ ...e, [id]: { ...e[id], [k]: v } }));
  const save = async (r: Row) => {
    const results: Record<string, string> = {};
    for (const k of [...FIELDS, "started_at", "ended_at"]) {
      const v = val(r, k);
      results[k] = (k === "started_at" || k === "ended_at") && v ? new Date(v).toISOString() : v;
    }
    const { error } = await supabase.rpc("fn_admin_boost_update", { p_id: r.id, p_status: val(r, "status"), p_results: results });
    toast(error ? { title: "Not saved", description: error.message.includes("dates_required") ? "Completed needs a start and end time." : error.message, variant: "destructive" } : { title: "Boost saved" });
    if (!error) { setEdit((e) => { const n = { ...e }; delete n[r.id]; return n; }); await load(); }
  };

  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No Boost requests yet.</p>;
  return (
    <div className="grid gap-4">
      {rows.map((r) => (
        <div key={r.id} className="rounded-xl border border-border p-4" data-testid="admin-boost">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-semibold">{r.business_name} {r.business_slug && <a className="text-xs underline" href={`/b/${r.business_slug}`}>profile</a>}</p>
            <p className="text-xs text-muted-foreground">Requested {new Date(r.created_at).toLocaleString()}</p>
          </div>
          <p className="text-sm text-muted-foreground">{r.owner_email ?? "email unknown"} · {r.trade} · {r.service_area} · start {r.start_date}</p>
          {r.note && <p className="mt-1 text-sm">Note: {r.note}</p>}
          {r.window && <p className="mt-1 text-xs text-muted-foreground">Revvin counts for the window: {r.window.profile_views} profile views, {r.window.quote_requests} quote requests, {r.window.referrals} referrals.</p>}
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            <label className="text-xs">Status
              <select className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={val(r, "status")} onChange={(e) => set(r.id, "status", e.target.value)}>
                {BOOST_STATUSES.map((s) => <option key={s} value={s}>{BOOST_STATUS_LABEL[s]}</option>)}
              </select>
            </label>
            <label className="text-xs">Started<Input type="datetime-local" className="mt-1 h-9" value={val(r, "started_at")} onChange={(e) => set(r.id, "started_at", e.target.value)} /></label>
            <label className="text-xs">Ended<Input type="datetime-local" className="mt-1 h-9" value={val(r, "ended_at")} onChange={(e) => set(r.id, "ended_at", e.target.value)} /></label>
            {FIELDS.map((k) => (
              <label key={k} className="text-xs capitalize">{k.replace("_", " ")}<Input inputMode="decimal" className="mt-1 h-9" value={val(r, k)} onChange={(e) => set(r.id, k, e.target.value.replace(/[^0-9.]/g, ""))} /></label>
            ))}
          </div>
          <Button size="sm" className="mt-3" onClick={() => void save(r)}>Save</Button>
        </div>
      ))}
    </div>
  );
}
