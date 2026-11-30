import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import GetMyLink from "@/components/earn/GetMyLink";
import { track } from "@/lib/track";
import type { EarnBusiness } from "@/lib/earn";

export default function ReferDialog({ biz, label = "Refer someone", className = "h-11", variant }: { biz: EarnBusiness; label?: string; className?: string; variant?: "default" | "sign" | "outline" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} className={className} onClick={() => { setOpen(true); track("earn_refer_started"); }}>{label}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Refer someone to {biz.name}</DialogTitle>
            <DialogDescription>{biz.reward ? `Reward: ${biz.reward}, as set by ${biz.name}.` : `Get your personal link for ${biz.name}.`}</DialogDescription>
          </DialogHeader>
          <GetMyLink biz={biz} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
