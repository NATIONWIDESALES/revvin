import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import SEOHead from "@/components/SEOHead";
import ShareActions from "@/components/earn/ShareActions";
import TeamQr from "@/components/team/TeamQr";
import { loadMemberPage, memberRefLink, type MemberPage } from "@/lib/team";

/** A team member's own page, opened from a private link. No account; shows only their own link and count. */
export default function TeamMemberPage() {
  const { token = "" } = useParams();
  const [page, setPage] = useState<MemberPage | null | undefined>(undefined);
  useEffect(() => { let live = true; void loadMemberPage(token).then((p) => { if (live) setPage(p); }); return () => { live = false; }; }, [token]);
  return (
    <main className="min-h-[70vh] bg-paper">
      <SEOHead title="Your team referral link | Revvin" description="Your personal referral link and count." path="/team" noindex />
      <section className="mk-wrap max-w-xl py-8">
        {page === undefined ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading</p>
        : page === null ? (
          <div><h1 className="text-2xl font-bold text-forest">This link is not active</h1><p className="mt-2 text-sm text-muted-foreground">Ask the business owner to send you a new team link.</p></div>
        ) : (() => {
          const link = memberRefLink(window.location.origin, page.slug, page.token);
          return (
            <div className="grid gap-5">
              <div>
                <p className="text-sm text-muted-foreground">{page.business_name}</p>
                <h1 className="text-3xl font-bold text-forest">Hi {page.first_name}, here is your referral link</h1>
                <p className="mt-2 text-sm text-muted-foreground">Anyone who uses this link is credited to you in the {page.business_name} inbox.</p>
              </div>
              <ShareActions text={`If you need a hand, here is ${page.business_name}: ${link}`} subject={page.business_name} copyValue={link}/>
              <dl className="grid grid-cols-2 gap-3" data-testid="member-counts">
                <div className="rounded-xl border border-line bg-card p-4"><dt className="text-xs text-muted-foreground">Referrals sent</dt><dd className="text-2xl font-bold">{page.sent}</dd></div>
                <div className="rounded-xl border border-line bg-card p-4"><dt className="text-xs text-muted-foreground">Jobs closed</dt><dd className="text-2xl font-bold">{page.closed}</dd></div>
              </dl>
              <div className="flex flex-col items-center gap-2 rounded-xl border border-line bg-card p-4">
                <TeamQr value={link} size={200} label="Your referral QR code" />
                <p className="text-sm text-muted-foreground">Let a customer scan this from your phone.</p>
              </div>
              <p className="break-all text-xs text-muted-foreground">{link}</p>
            </div>
          );
        })()}
      </section>
    </main>
  );
}
