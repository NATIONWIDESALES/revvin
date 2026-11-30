import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { DOMAIN_STATUS_LABEL, type DomainStatus } from "@/lib/site";

type Row = { id: string; domain: string; status: DomainStatus; notes: string | null; created_at: string; business_name: string; business_slug: string | null; owner_email: string | null };
const STATUSES = Object.keys(DOMAIN_STATUS_LABEL) as DomainStatus[];

/** Super admin list of own-domain requests. Setup is manual; status and notes only. */
export default function DomainRequestsPanel() {
  const { toast } = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [edit, setEdit] = useState<Record<string, { status?: DomainStatus; notes?: string }>>({});
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("fn_admin_domain_requests");
    if (error) return toast({ title: "Could not load domain requests", description: error.message, variant: "destructive" });
    setRows((data as unknown as Row[]) ?? []);
  }, [toast]);
  useEffect(() => { void load(); }, [load]);
  const save = async (r: Row) => {
    const e = edit[r.id] ?? {};
    const { error } = await supabase.rpc("fn_admin_domain_update", { p_id: r.id, p_status: e.status ?? r.status, p_notes: e.notes ?? r.notes ?? "" });
    toast(error ? { title: "Not saved", description: error.message, variant: "destructive" } : { title: "Domain request saved" });
    if (!error) { setEdit((x) => { const n = { ...x }; delete n[r.id]; return n; }); await load(); }
  };
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No domain requests yet.</p>;
  return (
    <div className="grid gap-3">
      {rows.map((r) => (
        <div key={r.id} className="rounded-xl border border-border p-4" data-testid="admin-domain">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-semibold">{r.domain} <span className="font-normal text-muted-foreground">for {r.business_name}</span> {r.business_slug && <a className="text-xs underline" href={`/site/${r.business_slug}`}>website</a>}</p>
            <p className="text-xs text-muted-foreground">Requested {new Date(r.created_at).toLocaleString()}</p>
          </div>
          <p className="text-sm text-muted-foreground">{r.owner_email ?? "email unknown"}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-[180px_1fr_auto]">
            <select aria-label="Status" className="h-10 rounded-md border border-input bg-background px-2 text-sm" value={edit[r.id]?.status ?? r.status} onChange={(e) => setEdit((x) => ({ ...x, [r.id]: { ...x[r.id], status: e.target.value as DomainStatus } }))}>
              {STATUSES.map((s) => <option key={s} value={s}>{DOMAIN_STATUS_LABEL[s]}</option>)}
            </select>
            <Input aria-label="Notes" placeholder="Notes" value={edit[r.id]?.notes ?? r.notes ?? ""} onChange={(e) => setEdit((x) => ({ ...x, [r.id]: { ...x[r.id], notes: e.target.value } }))} />
            <Button onClick={() => save(r)}>Save</Button>
          </div>
        </div>
      ))}
    </div>
  );
}
