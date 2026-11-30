import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface Held { id: string; kind: string; name: string; email: string; phone: string | null; message: string | null; created_at: string; listing_name: string }

/** Requests and recommendations visitors left on this business's listing before it was claimed. Shown only after a verified claim (enforced server-side). */
export default function HeldRequestsCard() {
  const [rows, setRows] = useState<Held[]>([]);
  useEffect(() => {
    let live = true;
    supabase.rpc("fn_owner_held_requests").then(({ data }) => { if (live && Array.isArray(data)) setRows(data as Held[]); });
    return () => { live = false; };
  }, []);
  if (rows.length === 0) return null;
  return (
    <section className="mb-6 rounded-xl border border-line bg-card p-4" aria-labelledby="held-h" data-testid="held-requests">
      <h2 id="held-h" className="text-lg font-bold text-forest">Held for you before you claimed</h2>
      <p className="mt-1 text-sm text-muted-foreground">People left these on your Revvin listing before you claimed it.</p>
      <ul className="mt-3 divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id} className="py-3 text-sm">
            <p className="font-semibold">{r.kind === "quote" ? "Quote request" : "Recommendation"} from {r.name}</p>
            <p className="text-muted-foreground">
              <a href={`mailto:${r.email}`} className="underline">{r.email}</a>
              {r.phone && <> · <a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`} className="underline">{r.phone}</a></>}
              {" · "}{new Date(r.created_at).toLocaleDateString("en-US")}
            </p>
            {r.message && <p className="mt-1 whitespace-pre-wrap">{r.message}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
