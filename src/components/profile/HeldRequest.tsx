import { useState } from "react";
import { Link } from "react-router-dom";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { holdRequest } from "@/lib/directory";
import { track } from "@/lib/track";

export const HELD_NOTE = "This business has not claimed its profile yet. We will hold your request for them, and you can also send it to claimed businesses nearby that can reply now.";

type Kind = "quote" | "recommend";
export interface HeldContact { name: string; email: string; phone: string; message: string }

/** Visitor actions on an unclaimed listing. Requests are held for the owner and emailed to the Revvin team. */
export function HeldRequest({ slug, name, canBroadcast, onBroadcast }: { slug: string; name: string; canBroadcast: boolean; onBroadcast: (c: HeldContact) => void }) {
  const [kind, setKind] = useState<Kind | null>(null);
  const [f, setF] = useState({ name: "", email: "", phone: "", message: "", website: "" });
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error" | "limited">("idle");
  const open = (k: Kind) => { setKind(k); setState("idle"); if (k === "recommend") track("listing_recommend_clicked"); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kind || !consent) return;
    setState("sending");
    try {
      await holdRequest(slug, kind, f);
      if (kind === "quote") track("listing_quote_held");
      setState("done");
    } catch (err) {
      setState(String((err as Error).message).includes("rate_limited") ? "limited" : "error");
    }
  };
  return (
    <div className="rounded-xl border border-line bg-card p-4" data-testid="held-request">
      <p className="font-semibold text-forest">Need this kind of work, or know {name}?</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Button className="h-11" variant={kind === "quote" ? "default" : "outline"} onClick={() => open("quote")} aria-expanded={kind === "quote"}>Request a quote</Button>
        <Button className="h-11" variant={kind === "recommend" ? "default" : "outline"} onClick={() => open("recommend")} aria-expanded={kind === "recommend"}>I'd recommend this business</Button>
      </div>
      {kind && state === "done" ? (
        <div role="status" className="mt-4 grid gap-3">
          <p className="text-sm">{kind === "quote" ? `Saved. We will hold your request for ${name} and let them know.` : `Thanks. We will pass your recommendation to ${name}.`}</p>
          {kind === "quote" && canBroadcast && (
            <Button className="h-11" onClick={() => onBroadcast({ name: f.name, email: f.email, phone: f.phone, message: f.message })} data-testid="held-broadcast">Also send to claimed businesses nearby</Button>
          )}
        </div>
      ) : kind && (
        <form className="mt-4 grid gap-3" onSubmit={submit}>
          <p className="rounded-lg bg-secondary px-3 py-2 text-sm">{kind === "quote" ? HELD_NOTE : "This business has not claimed its profile yet. We will hold your recommendation and pass it on when they do."}</p>
          <div className="grid gap-1.5"><Label htmlFor="hr-name">Your name</Label><Input id="hr-name" required maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="h-11" autoComplete="name" /></div>
          <div className="grid gap-1.5"><Label htmlFor="hr-email">Your email</Label><Input id="hr-email" type="email" required maxLength={254} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className="h-11" autoComplete="email" /></div>
          <div className="grid gap-1.5"><Label htmlFor="hr-phone">Phone (optional)</Label><Input id="hr-phone" type="tel" maxLength={32} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} className="h-11" autoComplete="tel" /></div>
          <div className="grid gap-1.5"><Label htmlFor="hr-msg">{kind === "quote" ? "What do you need done?" : "Why would you recommend them? (optional)"}</Label><Textarea id="hr-msg" maxLength={1000} required={kind === "quote"} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></div>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} />
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} aria-label="Consent to share my details" className="mt-0.5" />
            <span>Revvin may share my name and contact details with this business once it claims its profile. See our <Link to="/privacy" className="underline">Privacy policy</Link>.</span>
          </label>
          {state === "error" && <p role="alert" className="text-sm text-destructive">That did not go through. Check your details and try again.</p>}
          {state === "limited" && <p role="alert" className="text-sm text-destructive">Too many requests from here. Try again in an hour.</p>}
          <Button type="submit" className="h-11" disabled={state === "sending" || !consent}>{state === "sending" ? "Sending" : kind === "quote" ? "Send request" : "Send recommendation"}</Button>
        </form>
      )}
    </div>
  );
}

/** Native share sheet, copy-link fallback. */
export function ShareToOwner({ url, name }: { url: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    track("cta_clicked", { cta: "listing_share_owner" });
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title: name, text: `${name} is on Revvin. Claim the profile free.`, url }); return; } catch { /* dismissed or blocked: fall back */ }
    }
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); }
  };
  return (
    <div className="rounded-xl border border-line bg-card p-4">
      <p className="font-semibold text-forest">Know the owner?</p>
      <Button variant="outline" className="mt-3 h-11" onClick={share}><Share2 className="mr-1.5 h-4 w-4" aria-hidden />Send them this page</Button>
      {copied && <p role="status" className="mt-2 text-sm">Link copied.</p>}
    </div>
  );
}
