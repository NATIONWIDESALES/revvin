import { useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { getEarnLink, type EarnBusiness } from "@/lib/earn";
import { personalLink, referrerShareText } from "@/lib/referrerLink";
import { DIRECT_PAY_LINE } from "@/lib/earnFind";
import { track } from "@/lib/track";
import ShareActions from "@/components/earn/ShareActions";

/** Refer in one step, no account: name, email, optional phone, then the personal link for one business. */
const GetMyLink = ({ biz, onDone }: { biz: EarnBusiness; onDone: () => void }) => {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);

  const go = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true); setError(null);
    const res = await getEarnLink(biz.slug, name, user?.email ?? email, phone);
    setBusy(false);
    if (res.token) { setLink(personalLink(window.location.origin, biz.slug, res.token)); track("earn_link_created"); }
    else if (!res.error) { setEmailSent(true); track("earn_link_created"); }
    else setError(res.error);
  };

  if (emailSent) return (
    <div className="space-y-2" role="status">
      <p className="font-semibold">Check your email.</p>
      <p className="text-sm text-muted-foreground">You already have a link for {biz.name}, so we sent it to your inbox with a private link to follow your referrals.</p>
      <p className="text-xs text-muted-foreground">{DIRECT_PAY_LINE}</p>
    </div>
  );
  if (link) {
    const text = referrerShareText(biz.name, biz.trade, link);
    return (
      <div className="space-y-3" data-testid="earn-link">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Your personal link</p>
        <input readOnly aria-label={`Your link for ${biz.name}`} value={link} className="w-full rounded-md border border-border bg-background px-2 py-2 text-xs" />
        <ShareActions text={text} subject={`${biz.name} is who I recommend`} copyValue={link} />
        <p className="text-sm">Know the person already? <Link to={`/r/${biz.slug}${new URL(link).search}`} className="font-semibold text-primary underline underline-offset-4">Send their details to {biz.name}</Link></p>
        <p className="text-xs text-muted-foreground">We emailed you this link and a private link to follow your referrals. {DIRECT_PAY_LINE}</p>
        <Button size="sm" variant="ghost" onClick={onDone}>Done</Button>
      </div>
    );
  }

  return (
    <form onSubmit={go} noValidate className="space-y-3">
      {user ? (
        <p className="text-sm text-muted-foreground">Signed in as {user.email}.</p>
      ) : (
        <>
          <div><Label htmlFor={`gl-name-${biz.slug}`}>Your name</Label><Input id={`gl-name-${biz.slug}`} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5 h-11" /></div>
          <div><Label htmlFor={`gl-email-${biz.slug}`}>Your email</Label><Input id={`gl-email-${biz.slug}`} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5 h-11" /></div>
          <div><Label htmlFor={`gl-phone-${biz.slug}`}>Your phone (optional)</Label><Input id={`gl-phone-${biz.slug}`} type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1.5 h-11" /></div>
        </>
      )}
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">{DIRECT_PAY_LINE}</p>
      <div className="flex gap-2">
        <Button type="submit" className="h-11" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Get my link"}</Button>
        <Button type="button" variant="ghost" className="h-11" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
};
export default GetMyLink;
