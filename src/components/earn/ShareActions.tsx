import { useState } from "react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";

/** Share sheet, text, email and copy. Everything is sent from the visitor's own phone. */
export default function ShareActions({ text, subject, copyValue, onShared }: { text: string; subject: string; copyValue: string; onShared?: (how: string) => void }) {
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      {canShare && <Button className="col-span-2 h-11" onClick={async () => { try { await navigator.share({ text }); onShared?.("share"); } catch { /* closed */ } }}>Share</Button>}
      <Button asChild variant="outline" className="h-11"><a href={`sms:?&body=${encodeURIComponent(text)}`} onClick={() => onShared?.("sms")}>Text</a></Button>
      <Button asChild variant="outline" className="h-11"><a href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`} onClick={() => onShared?.("email")}>Email</a></Button>
      <Button variant="outline" className="col-span-2 h-11 sm:col-span-1" onClick={async () => { const ok = await copyText(copyValue); setCopied(ok); if (ok) onShared?.("copy"); }}>{copied ? "Copied" : "Copy link"}</Button>
    </div>
  );
}
