import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";
import { rewardAlerts, sendMeSignInLink } from "@/lib/myReferrals";
import MyReferralsList from "@/components/earn/MyReferralsList";
import InviteBusiness from "@/components/earn/InviteBusiness";
import { Switch } from "@/components/ui/switch";
import { track } from "@/lib/track";

function AlertSetting() {
  const [st, setSt] = useState<{ total: number; active: number } | null>(null);
  useEffect(() => { void rewardAlerts().then(setSt); }, []);
  if (!st || st.total === 0) return (
    <p className="mt-6 text-sm text-muted-foreground">Want an email when a business near you starts offering a reward? Turn on alerts from <Link to="/earn" className="font-medium text-primary underline underline-offset-4">Earn</Link>.</p>
  );
  return (
    <section className="mt-8 flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5">
      <div><h2 className="text-lg font-bold">Reward alerts</h2><p className="text-sm text-muted-foreground">Email me when a business near me starts offering a reward.</p></div>
      <Switch aria-label="Reward alerts" checked={st.active > 0} onCheckedChange={(on) => void rewardAlerts(on).then((r) => r && setSt(r))} />
    </section>
  );
}

/** Referrer home. Sign in by email link, then a read-only view of every business they refer for. */
const Me = () => {
  const { user, loading: authLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (user) track("me_viewed"); }, [user?.id]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError("Enter a valid email address."); return; }
    setSending(true); setError(null);
    const { error: err } = await sendMeSignInLink(email);
    setSending(false);
    if (err) setError("We could not send the link. Try again in a minute.");
    else setSent(true);
  };

  return (
    <main className="container max-w-3xl py-12">
      <SEOHead title="Your referrals | Revvin" description="Private referrer home." path="/me" noindex />
      <h1 className="font-display text-5xl font-extrabold text-forest dark:text-foreground">Your referrals</h1>

      {authLoading ? (
        <Loader2 className="mt-8 h-5 w-5 animate-spin text-muted-foreground" />
      ) : !user ? (
        <div className="mt-6 max-w-md rounded-2xl border border-border bg-card p-6">
          {sent ? (
            <p role="status" className="text-sm text-foreground">If this email is registered, a sign-in link will arrive shortly.</p>
          ) : (
            <form onSubmit={send} className="space-y-3" noValidate>
              <p className="text-sm text-muted-foreground">Enter the email you use when you refer. We'll send you a sign-in link.</p>
              <div><Label htmlFor="me-email">Email</Label><Input id="me-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5" /></div>
              {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
              <Button type="submit" disabled={sending}>{sending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Email me a sign-in link"}</Button>
            </form>
          )}
        </div>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted-foreground">Signed in as {user.email}. Only you can see this page.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button asChild className="h-11"><Link to="/earn">Refer someone else</Link></Button>
          </div>
          <div className="mt-8">
            <MyReferralsList emptyText="No referrals for this email yet. Referrals you send with this email show up here." />
          </div>
          <AlertSetting />
          <section className="mt-8 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-lg font-bold">Invite a business you trust</h2>
            <p className="mb-3 mt-1 text-sm text-muted-foreground">Send them their free profile link from your phone. If they join, you will see it here.</p>
            <InviteBusiness idPrefix="me-inv" />
          </section>
        </>
      )
}
    </main>
  );
};

export default Me;
