import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { track } from "@/lib/track";
import { TEAM_FEATURE } from "@/config/planFeatures";
import ShareActions from "@/components/earn/ShareActions";
import TeamQr from "@/components/team/TeamQr";
import { TEAM_CARD_ASSET } from "@/lib/printAssets";
import { canAddTeamMember, leaderboard, memberPageLink, memberRefLink, teamError, type Period, type TeamBoard, type TeamMember } from "@/lib/team";
import type { SheetBusiness } from "@/components/print/AssetSheet";
import type { DashTab } from "@/lib/dashboardHome";

const ORIGIN = "https://revvin.co";
const money = (n: number) => `$${Math.round(n).toLocaleString()}`;

export default function TeamTab({ biz, onGo }: { biz: SheetBusiness & { slug: string | null }; onGo: (t: DashTab) => void }) {
  const { toast } = useToast();
  const [board, setBoard] = useState<TeamBoard | null>(null);
  const [period, setPeriod] = useState<Period>("month");
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [phone, setPhone] = useState(""); const [role, setRole] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [reward, setReward] = useState(""); const [upsell, setUpsell] = useState(false);
  const viewed = useRef(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("fn_team_board");
    if (error) return toast({ title: "Could not load your team", variant: "destructive" });
    const b = data as unknown as TeamBoard;
    setBoard(b); setReward(b.team_reward_amount != null ? String(b.team_reward_amount) : "");
  }, [toast]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (board && board.members.length > 0 && !viewed.current) { viewed.current = true; track("team_leaderboard_viewed"); } }, [board]);

  if (!board) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading your team</p>;
  const slug = biz.slug ?? "";
  const mayAdd = canAddTeamMember(board.plan, board.members.length);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mayAdd) { setUpsell(true); track("upgrade_prompt_shown", { prompt: "team_limit" }); return; }
    if (!name.trim()) return setErr("Add the team member's name.");
    setBusy(true); setErr(null);
    const { error } = await supabase.rpc("fn_team_add_member", { p_name: name.trim(), p_email: email.trim(), p_phone: phone.trim(), p_role: role.trim() });
    setBusy(false);
    if (error) {
      if (error.message.includes("team_limit")) { setUpsell(true); track("upgrade_prompt_shown", { prompt: "team_limit" }); }
      return setErr(teamError(error.message));
    }
    track("team_member_added");
    setName(""); setEmail(""); setPhone(""); setRole("");
    await load();
  };
  const remove = async (m: TeamMember) => {
    if (!window.confirm(`Remove ${m.name} from your team? Referrals already credited to them stay in your inbox.`)) return;
    const { error } = await supabase.rpc("fn_team_remove_member", { p_id: m.id });
    if (error) toast({ title: "Not removed", variant: "destructive" }); else await load();
  };
  const saveReward = async () => {
    const v = reward.trim() === "" ? null : Number(reward.replace(/[^0-9.]/g, ""));
    const { error } = await supabase.rpc("fn_team_set_reward", { p_amount: v as number });
    toast(error ? { title: teamError(error.message), variant: "destructive" } : { title: v == null ? "Team reward cleared" : "Team reward saved" });
    if (!error) await load();
  };
  const card = async (m: TeamMember) => {
    const { renderTeamCardPdf } = await import("@/lib/printPdf");
    const bytes = await renderTeamCardPdf(biz, m, memberRefLink(ORIGIN, slug, m.token));
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
    const a = document.createElement("a"); a.href = url; a.download = `${slug}-ask-me-${m.name.trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, "") || "card"}.pdf`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    track("print_pdf_downloaded", { asset: TEAM_CARD_ASSET.id });
  };
  const rows = leaderboard(board.members, period);

  return (
    <div className="grid gap-6">
      <header>
        <h2 className="text-2xl font-bold text-forest">Team</h2>
        <p className="mt-1 text-sm text-muted-foreground">{TEAM_FEATURE.description}</p>
        {board.plan !== "pro" && <p className="mt-1 text-sm text-muted-foreground">Free includes 1 team member. Pro adds your whole team.</p>}
      </header>

      {upsell && (
        <aside className="relative rounded-[14px] border border-primary/30 bg-primary/5 p-5 pr-12" data-testid="upgrade-prompt" data-prompt="team_limit">
          <button type="button" onClick={() => setUpsell(false)} className="absolute right-3 top-3 rounded-full p-2 text-muted-foreground hover:bg-muted" aria-label="Dismiss"><X className="h-4 w-4" /></button>
          <p className="font-semibold text-foreground">Free includes 1 team member.</p>
          <p className="mt-1 text-sm text-muted-foreground">Pro: {TEAM_FEATURE.description}</p>
          <Button className="mt-3 h-11" onClick={() => { track("upgrade_prompt_clicked", { prompt: "team_limit" }); onGo("billing"); }}>See Revvin Pro</Button>
        </aside>
      )}

      <form onSubmit={add} className="grid gap-3 rounded-xl border border-line bg-card p-4 sm:grid-cols-2" noValidate>
        <h3 className="text-base font-bold sm:col-span-2">Add a team member</h3>
        <div><Label htmlFor="tm-name">Name</Label><Input id="tm-name" className="mt-1 h-11" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></div>
        <div><Label htmlFor="tm-role">Role (for example tech, rep, office)</Label><Input id="tm-role" className="mt-1 h-11" value={role} onChange={(e) => setRole(e.target.value)} maxLength={40} /></div>
        <div><Label htmlFor="tm-email">Email (optional)</Label><Input id="tm-email" type="email" className="mt-1 h-11" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><Label htmlFor="tm-phone">Phone (optional)</Label><Input id="tm-phone" type="tel" className="mt-1 h-11" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        {err && <p className="text-sm text-destructive sm:col-span-2" aria-live="polite">{err}</p>}
        <Button type="submit" className="h-11 sm:col-span-2 sm:justify-self-start" disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Add team member</Button>
      </form>

      {board.members.length > 0 && (
        <section className="rounded-xl border border-line bg-card p-4" aria-labelledby="lb-h">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="lb-h" className="text-base font-bold">Leaderboard</h3>
            <div className="flex gap-1" role="group" aria-label="Period">
              <Button size="sm" variant={period === "month" ? "default" : "outline"} onClick={() => setPeriod("month")}>This month</Button>
              <Button size="sm" variant={period === "all" ? "default" : "outline"} onClick={() => setPeriod("all")}>All time</Button>
            </div>
          </div>
          <table className="mt-3 w-full text-sm" data-testid="team-leaderboard">
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1">Member</th><th className="py-1 text-right">Referrals</th><th className="py-1 text-right">Jobs closed</th><th className="py-1 text-right">Rewards</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} className="border-t border-line"><td className="py-2">{r.name}{r.role && <span className="text-muted-foreground">, {r.role}</span>}</td><td className="py-2 text-right">{r.sent}</td><td className="py-2 text-right">{r.closed}</td><td className="py-2 text-right">{money(r.rewards)}</td></tr>
            ))}</tbody>
          </table>
        </section>
      )}

      <section className="grid gap-4">
        {board.members.map((m) => {
          const link = memberRefLink(ORIGIN, slug, m.token);
          const page = m.member_token ? memberPageLink(ORIGIN, m.member_token) : null;
          const first = m.name.trim().split(/\s+/)[0];
          return (
            <article key={m.id} className="rounded-xl border border-line bg-card p-4" data-testid="team-member">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{m.name}{m.role && <span className="font-normal text-muted-foreground">, {m.role}</span>}</p>
                  <p className="break-all text-xs text-muted-foreground">{link}</p>
                </div>
                <Button variant="ghost" size="icon" aria-label={`Remove ${m.name}`} onClick={() => void remove(m)}><Trash2 className="h-4 w-4" /></Button>
              </div>
              <div className="mt-3 flex flex-col gap-4 sm:flex-row">
                <TeamQr value={link} label={`QR code for ${m.name}`} />
                <div className="grid flex-1 gap-3">
                  {page && (
                    <div>
                      <p className="text-sm font-semibold">Send {first} their page</p>
                      <p className="text-xs text-muted-foreground">No account needed. It has their link, their QR and their own count.</p>
                      <div className="mt-2"><ShareActions text={`Here is your Revvin page for ${biz.name}. Share your own referral link from it: ${page}`} subject={`Your referral link for ${biz.name}`} copyValue={page} onShared={() => track("team_link_shared")} /></div>
                    </div>
                  )}
                  <Button variant="outline" className="h-11 justify-self-start" onClick={() => void card(m)}>Download "ask me" card (PDF)</Button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section className="rounded-xl border border-line bg-card p-4">
        <h3 className="text-base font-bold">Team reward (optional)</h3>
        <p className="mt-1 text-sm text-muted-foreground">Pay your team a different amount than customers for a closed job. It is tracked from owed to paid in Rewards, labelled as a team reward. You pay it directly. Leave it empty to use your customer reward.</p>
        <div className="mt-3 flex gap-2">
          <Label htmlFor="team-reward" className="sr-only">Team reward amount in dollars</Label>
          <Input id="team-reward" inputMode="decimal" placeholder="$ amount" className="h-11 max-w-[160px]" value={reward} onChange={(e) => setReward(e.target.value)} />
          <Button className="h-11" variant="outline" onClick={() => void saveReward()}>Save</Button>
        </div>
      </section>
    </div>
  );
}
