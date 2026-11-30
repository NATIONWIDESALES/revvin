import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { personalLink, referrerShareText } from "@/lib/referrerLink";
import { loadJoinedInvites, loadMyReferrals, type JoinedInvite, type MyBusiness } from "@/lib/myReferrals";
import { DIRECT_PAY_LINE, STAGE_LABEL, referralStage } from "@/lib/earnFind";
import ShareActions from "@/components/earn/ShareActions";
import ReferDialog from "@/components/earn/ReferDialog";

const usd = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const day = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";

/** Every link and referral for the signed-in email. First names only, never contact details. */
export default function MyReferralsList({ emptyText }: { emptyText: string }) {
  const [rows, setRows] = useState<MyBusiness[] | null>(null);
  const [joined, setJoined] = useState<JoinedInvite[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void loadMyReferrals().then((r) => { setRows(r.data); setError(r.error); });
    void loadJoinedInvites().then(setJoined);
  }, []);
  if (rows === null) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />;
  return (
    <div className="space-y-6" data-testid="my-referrals">
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      {joined.map((j) => (
        <section key={j.slug} className="rounded-2xl border-2 border-sign bg-card p-5" data-testid="invite-joined">
          <p className="font-semibold">The business you invited has joined: {j.business_name}</p>
          <p className="mt-1 text-sm text-muted-foreground">Joined {day(j.joined_at)}.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            {j.has_reward ? <ReferDialog biz={{ slug: j.slug, name: j.business_name, trade: null, city: null, reward: null }} label="Get my link" /> : <p className="text-sm text-muted-foreground">They have not set a referral reward yet.</p>}
            <Link to={`/b/${j.slug}`} className="self-center text-sm font-semibold text-primary underline underline-offset-4">View profile</Link>
          </div>
        </section>
      ))}
      {rows.length === 0 && !error && <p className="text-sm text-muted-foreground">{emptyText}</p>}
      {rows.map((b) => {
        const link = personalLink(window.location.origin, b.slug, b.token);
        return (
          <section key={b.token} className="rounded-2xl border border-border bg-card p-5" data-testid="me-business">
            <h2 className="text-lg font-bold text-foreground">{b.business_name}</h2>
            {b.reward && <p className="mt-1 text-sm text-muted-foreground">Reward: {b.reward}, set by {b.business_name}</p>}
            <input readOnly aria-label={`Your link for ${b.business_name}`} value={link} className="mt-3 w-full rounded-md border border-border bg-background px-2 py-2 text-xs" />
            <div className="mt-2"><ShareActions text={referrerShareText(b.business_name, null, link)} subject={`${b.business_name} is who I recommend`} copyValue={link} /></div>
            {(() => {
              const sum = (k: "owed" | "paid") => b.referrals.filter((r) => r.reward_status === k).reduce((t, r) => t + Number(r.reward_amount ?? 0), 0);
              const owed = sum("owed"), paid = sum("paid");
              return owed > 0 || paid > 0 ? <p className="mt-3 text-sm">{[owed > 0 && `Owed ${usd(owed)}`, paid > 0 && `Paid ${usd(paid)}`].filter(Boolean).join(" · ")}</p> : null;
            })()}
            {b.referrals.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No referrals sent with this link yet.</p> : (
              <ul className="mt-4 divide-y divide-border text-sm">
                {b.referrals.map((r, i) => {
                  const stage = referralStage(r);
                  return (
                    <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2" data-testid="me-referral" data-stage={stage}>
                      <span className="font-medium">{r.lead_first_name || "Referral"}</span>
                      <span className="text-right">
                        <span className="font-semibold">{STAGE_LABEL[stage]}</span>
                        {r.reward_status && r.reward_amount != null && <span> · {usd(Number(r.reward_amount))}</span>}
                        <span className="block text-xs text-muted-foreground">Updated {day(r.updated_at ?? r.created_at)}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
      <p className="text-xs text-muted-foreground">{DIRECT_PAY_LINE}</p>
    </div>
  );
}
