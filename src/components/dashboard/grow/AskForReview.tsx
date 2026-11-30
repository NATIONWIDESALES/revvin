import { useState } from "react";
import { Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";
import { SITE_URL } from "@/config/brand";

export const reviewAskMessage = (business: string, link: string) =>
  `Thanks for choosing ${business}! Would you leave us a quick review? It takes a minute: ${link}`;

const ERRORS: Record<string, string> = {
  monthly_limit: "You have used this month's 50 Free review asks. Pro has no monthly limit.",
  demo_account: "Review links are not created in the demo.",
  rate_limited: "That is a lot of links in an hour. Try again shortly.",
};

/** One tap: a fresh one-use link on the existing review page, sent from the owner's own phone. */
export default function AskForReview({ businessName }: { businessName: string }) {
  const [link, setLink] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    setErr(null); setCopied(false); setBusy(true);
    const { data, error } = await supabase.rpc("fn_review_share_link");
    setBusy(false);
    if (error || !data) { setErr(ERRORS[Object.keys(ERRORS).find((k) => error?.message?.includes(k)) ?? ""] ?? "We could not make a review link. Try again."); return; }
    const url = `${SITE_URL}/review/${data}`;
    setLink(url);
    const text = reviewAskMessage(businessName, url);
    if (typeof navigator.share === "function") {
      try { await navigator.share({ text }); return; } catch { /* dismissed: the options below stay */ }
    }
  };
  const text = link ? reviewAskMessage(businessName, link) : "";
  return (
    <div id="ask-review" className="scroll-mt-20" data-testid="ask-for-review">
      <Button className="h-12 w-full sm:w-auto" onClick={ask} disabled={busy}><Star className="mr-1.5 h-4 w-4" aria-hidden />Ask for a review</Button>
      {err && <p role="alert" className="mt-2 text-sm text-destructive">{err}</p>}
      {link && (
        <div className="mt-3 grid gap-2 sm:flex sm:flex-wrap">
          <Button asChild variant="outline" className="h-11"><a href={`sms:?&body=${encodeURIComponent(text)}`}>Text it</a></Button>
          <Button asChild variant="outline" className="h-11"><a href={`mailto:?subject=${encodeURIComponent(`How did ${businessName} do?`)}&body=${encodeURIComponent(text)}`}>Email it</a></Button>
          <Button variant="outline" className="h-11" onClick={async () => setCopied(await copyText(link))}>{copied ? "Link copied" : "Copy link"}</Button>
          <p className="text-xs text-muted-foreground sm:basis-full">Each link works once, for one customer. Tap again for the next customer.</p>
        </div>
      )}
    </div>
  );
}
