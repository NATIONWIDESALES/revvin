import { useEffect, useState } from "react";
import { Copy, ExternalLink, Globe, Share2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import TeamQr from "@/components/team/TeamQr";
import { copyText } from "@/lib/clipboard";
import { track } from "@/lib/track";
import { DOMAIN_HONEST_LINE, DOMAIN_STATUS_LABEL, SITE_HEADERS, SITE_STYLES, cleanDomain, sitePath, siteUrl, type DomainStatus, type SiteHeader, type SiteStyle } from "@/lib/site";
import { WEBSITE_FREE_LINE, WEBSITE_PRO_LINE } from "@/config/planFeatures";
import WebsitePreviewRequest from "./WebsitePreviewRequest";

type DomainRow = { id: string; domain: string; status: DomainStatus; created_at: string };

/** Dashboard "Your website": link, share, QR, style picker, preview and the Pro own-domain request. */
export default function WebsiteCard({ businessId, slug, businessName, isPro, onGo }: { businessId: string; slug: string; businessName: string; isPro: boolean; onGo?: (tab: "billing") => void }) {
  const { toast } = useToast();
  const url = siteUrl(slug);
  const [style, setStyle] = useState<SiteStyle>("classic");
  const [header, setHeader] = useState<SiteHeader>("light");
  const [domains, setDomains] = useState<DomainRow[]>([]);
  const [domain, setDomain] = useState("");
  const [sending, setSending] = useState(false);
  const [domainError, setDomainError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void supabase.from("businesses").select("site_style,site_header").eq("id", businessId).limit(1).then(({ data }) => {
      const r = data?.[0]; if (!live || !r) return;
      if (r.site_style === "bold" || r.site_style === "classic") setStyle(r.site_style);
      if (r.site_header === "dark" || r.site_header === "light") setHeader(r.site_header);
    });
    void supabase.from("domain_requests").select("id,domain,status,created_at").eq("business_id", businessId).order("created_at", { ascending: false }).limit(5)
      .then(({ data }) => { if (live) setDomains((data as DomainRow[]) ?? []); });
    return () => { live = false; };
  }, [businessId]);

  const opened = () => { void supabase.rpc("fn_site_mark_opened"); };
  const copy = async () => { if (await copyText(url)) { toast({ title: "Website link copied" }); track("site_share_clicked"); opened(); } };
  const share = async () => {
    track("site_share_clicked"); opened();
    if (typeof navigator !== "undefined" && navigator.share) { try { await navigator.share({ title: businessName, url }); } catch { /* cancelled */ } }
    else await copy();
  };
  const save = async (next: { style?: SiteStyle; header?: SiteHeader }) => {
    const prev = { style, header };
    if (next.style) setStyle(next.style); if (next.header) setHeader(next.header);
    const { error } = await supabase.rpc("fn_site_settings", { p_style: next.style ?? null, p_header: next.header ?? null });
    if (error) { setStyle(prev.style); setHeader(prev.header); toast({ title: "Not saved", description: "Try again in a moment.", variant: "destructive" }); return; }
    track("site_style_changed");
  };
  const requestDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    const d = cleanDomain(domain);
    if (!d) { setDomainError("Enter a domain like yourbusiness.com."); return; }
    setDomainError(null); setSending(true);
    const { error } = await supabase.rpc("fn_domain_request", { p_domain: d });
    setSending(false);
    if (error) {
      setDomainError(/rate_limited/.test(error.message) ? "You have sent several requests today. Try again tomorrow." : /pro_required/.test(error.message) ? "Using your own domain is part of Pro." : "That did not go through. Check the domain and try again.");
      return;
    }
    track("domain_request_submitted");
    setDomains((x) => [{ id: crypto.randomUUID(), domain: d, status: "requested", created_at: new Date().toISOString() }, ...x]);
    setDomain("");
    toast({ title: "Request sent", description: "The Revvin team will email you setup steps." });
  };

  const choice = (on: boolean) => `min-h-11 rounded-lg border px-3 py-2 text-left text-sm ${on ? "border-primary bg-primary/5 font-semibold" : "border-line"}`;
  return (
    <section id="your-website" className="scroll-mt-24 rounded-[14px] border border-line bg-card p-5" data-testid="website-card" aria-labelledby="site-h">
      <div className="flex items-start gap-3">
        <Globe className="mt-1 h-5 w-5 shrink-0 text-forest" aria-hidden />
        <div className="min-w-0">
          <h2 id="site-h" className="text-lg font-bold text-forest">Your website</h2>
          <p className="text-sm text-muted-foreground">A one-page website built from your profile. Edit your profile and it updates.</p>
        </div>
      </div>
      <p className="mt-3 break-all rounded-lg bg-muted px-3 py-2 font-mono text-sm">revvin.co{sitePath(slug)}</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Button asChild className="h-11 gap-1"><a href={sitePath(slug)} target="_blank" rel="noopener" onClick={opened}><ExternalLink className="h-4 w-4" aria-hidden />Preview</a></Button>
        <Button variant="outline" className="h-11 gap-1" onClick={copy}><Copy className="h-4 w-4" aria-hidden />Copy</Button>
        <Button variant="outline" className="h-11 gap-1" onClick={share}><Share2 className="h-4 w-4" aria-hidden />Share</Button>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <TeamQr value={url} size={112} label={`QR code for ${businessName} website`} />
        <p className="text-sm text-muted-foreground">Print this code on a card or truck sign. It opens your website.</p>
      </div>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">Layout</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">{SITE_STYLES.map((o) => (
          <button key={o.id} type="button" aria-pressed={style === o.id} className={choice(style === o.id)} onClick={() => style !== o.id && save({ style: o.id })} data-testid={`site-style-${o.id}`}>
            <span className="block">{o.label}</span><span className="block text-xs font-normal text-muted-foreground">{o.hint}</span>
          </button>))}</div>
        <div className="mt-2 grid grid-cols-2 gap-2">{SITE_HEADERS.map((o) => (
          <button key={o.id} type="button" aria-pressed={header === o.id} className={choice(header === o.id)} onClick={() => header !== o.id && save({ header: o.id })}>{o.label}</button>))}</div>
      </fieldset>
      <p className="mt-3 text-xs text-muted-foreground">{isPro ? WEBSITE_PRO_LINE : WEBSITE_FREE_LINE}</p>
      <WebsitePreviewRequest businessId={businessId} source="dashboard" />

      <div className="mt-5 border-t border-line pt-4">
        <h3 className="font-semibold">Use my own domain</h3>
        {isPro ? (
          <form className="mt-2 grid gap-2" onSubmit={requestDomain} noValidate>
            <Label htmlFor="own-domain">Domain you own or want</Label>
            <div className="flex gap-2">
              <Input id="own-domain" inputMode="url" autoComplete="off" placeholder="yourbusiness.com" value={domain} onChange={(e) => { setDomain(e.target.value); setDomainError(null); }} className="h-11" aria-invalid={!!domainError} aria-describedby="domain-help" />
              <Button type="submit" className="h-11" disabled={sending || !domain.trim()}>{sending ? "Sending" : "Request"}</Button>
            </div>
            {domainError && <p className="text-sm text-destructive" aria-live="polite">{domainError}</p>}
            <p id="domain-help" className="text-xs text-muted-foreground">{DOMAIN_HONEST_LINE}</p>
          </form>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">Pro lets you use your own domain and removes the Revvin link. {onGo && <button type="button" className="font-semibold text-primary underline-offset-4 hover:underline" onClick={() => onGo("billing")}>See Pro</button>}</p>
        )}
        {domains.length > 0 && <ul className="mt-3 grid gap-1 text-sm">{domains.map((d) => <li key={d.id} className="flex justify-between gap-2"><span className="truncate">{d.domain}</span><span className="text-muted-foreground">{DOMAIN_STATUS_LABEL[d.status] ?? d.status}</span></li>)}</ul>}
      </div>
    </section>
  );
}
