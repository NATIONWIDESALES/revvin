import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { normalizeBusinessWebsite, WEBSITE_REQUEST_STATUSES, type WebsiteRequestStatus } from "@/lib/businessWebsite";

type Row = { id: string; business_name: string; business_slug: string | null; trade: string | null; city: string | null; region: string | null; owner_name: string | null; owner_email: string | null; phone: string | null; current_website: string | null; source: string; note: string | null; status: WebsiteRequestStatus; quoted_amount: number | null; admin_notes: string | null; created_at: string };
type Edit = { status: WebsiteRequestStatus; amount: string; notes: string };
export default function WebsiteRequestsPanel({ onCount }: { onCount: (count: number) => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState<Record<string, Edit>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const { toast } = useToast();
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("fn_admin_website_requests");
    if (error) { toast({ title: "Could not load website requests", variant: "destructive" }); return; }
    const result = (data as unknown as Row[]) ?? [];
    setRows(result); onCount(result.filter(r => r.status === "new").length);
  }, [toast, onCount]);
  useEffect(() => { void load(); }, [load]);
  const defaults = (r: Row): Edit => ({ status: r.status, amount: r.quoted_amount == null ? "" : String(r.quoted_amount), notes: r.admin_notes ?? "" });
  const patch = (r: Row, p: Partial<Edit>) => setEditing(e => ({ ...e, [r.id]: { ...defaults(r), ...e[r.id], ...p } }));
  const save = async (r: Row) => {
    const e = editing[r.id] ?? defaults(r);
    const amount = e.amount.trim() ? Number(e.amount) : null;
    if (amount !== null && (!Number.isFinite(amount) || amount < 0 || amount > 999999999)) { toast({ title: "Enter a valid quoted amount", variant: "destructive" }); return; }
    setBusy(r.id);
    const { error } = await supabase.rpc("fn_admin_website_update", { p_id: r.id, p_status: e.status, p_quoted_amount: amount, p_admin_notes: e.notes });
    setBusy(null);
    toast(error ? { title: "Not saved", description: "Check the values and any existing open request.", variant: "destructive" } : { title: "Website request saved" });
    if (!error) { setEditing(x => { const next = { ...x }; delete next[r.id]; return next; }); await load(); }
  };
  return <div className="grid gap-4">
    <Select value={filter} onValueChange={setFilter}><SelectTrigger className="w-48" aria-label="Filter website requests"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{WEBSITE_REQUEST_STATUSES.map(s => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}</SelectContent></Select>
    {rows.filter(r => filter === "all" || r.status === filter).length === 0 && <p className="text-sm text-muted-foreground">No website requests in this view.</p>}
    {rows.filter(r => filter === "all" || r.status === filter).map(r => {
      const e = editing[r.id] ?? defaults(r); const website = normalizeBusinessWebsite(r.current_website ?? "");
      return <article key={r.id} className="rounded-lg border border-border p-4" data-testid="website-request">
        <h2 className="font-semibold">{r.business_name}</h2><p className="text-sm text-muted-foreground">{[r.trade, r.city, r.region].filter(Boolean).join(" · ")}</p>
        <p className="mt-2 text-sm">{r.owner_name} {r.owner_email && <a className="underline" href={`mailto:${encodeURIComponent(r.owner_email)}`}>{r.owner_email}</a>} {r.phone}</p>
        <p className="break-all text-sm">Current website: {website ? <a href={website} className="underline" target="_blank" rel="noopener noreferrer">{website}</a> : "none"}</p>
        <p className="text-xs text-muted-foreground">{r.source} · {Math.max(0, Math.floor((Date.now() - Date.parse(r.created_at)) / 86400000))} days old · {new Date(r.created_at).toLocaleDateString()}</p>
        {r.note && <p className="mt-2 whitespace-pre-wrap text-sm">{r.note}</p>}
        {r.business_slug && <div className="mt-2 flex gap-3 text-sm"><a className="underline" href={`/b/${r.business_slug}`} target="_blank" rel="noopener">Profile</a><a className="underline" href={`/site/${r.business_slug}`} target="_blank" rel="noopener">Mini-site</a></div>}
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Select value={e.status} onValueChange={s => patch(r, { status: s as WebsiteRequestStatus })}><SelectTrigger aria-label={`Status for ${r.business_name}`}><SelectValue /></SelectTrigger><SelectContent>{WEBSITE_REQUEST_STATUSES.map(s => <SelectItem value={s} key={s}>{s.replace(/_/g, " ")}</SelectItem>)}</SelectContent></Select>
          <Input type="number" min="0" max="999999999" step="0.01" aria-label={`Quoted amount for ${r.business_name}`} placeholder="Quoted amount (USD)" value={e.amount} onChange={ev => patch(r, { amount: ev.target.value })} />
          <Textarea className="sm:col-span-2" rows={2} maxLength={5000} aria-label={`Admin notes for ${r.business_name}`} placeholder="Admin notes" value={e.notes} onChange={ev => patch(r, { notes: ev.target.value })} />
        </div>
        <Button className="mt-2" disabled={busy === r.id} onClick={() => void save(r)}>{busy === r.id ? "Saving" : "Save"}</Button>
      </article>;
    })}
  </div>;
}