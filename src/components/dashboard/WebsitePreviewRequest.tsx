import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { track } from "@/lib/track";
import { normalizeBusinessWebsite, type WebsiteRequestSource, type WebsiteRequestStatus } from "@/lib/businessWebsite";

type Request = { id: string; status: WebsiteRequestStatus; created_at: string };
export default function WebsitePreviewRequest({ businessId, source, website, compact = false }: {
  businessId: string; source: WebsiteRequestSource; website?: string | null; compact?: boolean;
}) {
  const [request, setRequest] = useState<Request | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setLoading(true);
    void supabase.from("website_requests").select("id,status,created_at").eq("business_id", businessId)
      .order("created_at", { ascending: false }).limit(1).then(({ data, error }) => {
        if (!live) return;
        setRequest((data?.[0] as Request) ?? null);
        setError(error ? "Could not check your request. Try again." : "");
        setLoading(false);
      });
    return () => { live = false; };
  }, [businessId]);
  const send = async () => {
    setBusy(true); setError("");
    const { data: id, error: failed } = await supabase.rpc("fn_website_request", {
      p_business_id: businessId, p_source: source, p_current_website: website === undefined ? undefined : normalizeBusinessWebsite(website ?? ""),
      p_note: source === "dashboard" ? note.trim() || null : null,
    });
    if (failed || !id) { setError("Your request was not saved. Please try again."); setBusy(false); return; }
    track("website_preview_requested", { source });
    const { data, error: readError } = await supabase.from("website_requests").select("id,status,created_at").eq("id", id).limit(1);
    setRequest((data?.[0] as Request) ?? null);
    if (readError) setError("Your request is saved. Refresh to see its status.");
    setBusy(false);
  };
  const status = request?.status.replace(/_/g, " ");
  return (
    <div className={compact ? "text-xs" : "mt-5 border-t border-line pt-4"}>
      {request ? <p className="text-muted-foreground" aria-live="polite">Requested on {new Date(request.created_at).toLocaleDateString()}. {request.status === "new" ? "We'll be in touch." : `Status: ${status}.`}</p> : <>
        {!compact && <h3 className="font-semibold">Want a custom website built for you?</h3>}
        {!compact && source === "dashboard" && <div className="mt-2 grid gap-1.5"><Label htmlFor={`website-note-${businessId}`}>Anything you want us to know? (optional)</Label><Textarea id={`website-note-${businessId}`} rows={2} maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></div>}
        <Button type="button" variant={compact ? "link" : "outline"} size="sm" className={compact ? "h-auto justify-start whitespace-normal px-0 py-1 text-left text-xs" : "mt-2"} disabled={loading || busy} onClick={() => void send()}>
          {busy ? "Requesting" : compact ? "No website? Get a free preview" : "Get a free preview"}
        </Button>
      </>}
      {error && <p className="mt-1 text-sm text-destructive" role="alert">{error}</p>}
    </div>
  );
}