import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Photo as PhotoData } from "../data/types";
import { Button } from "./Button";
import { Photo } from "./primitives";

export function Gallery({ photos, title }: { photos: PhotoData[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const current = open === null ? null : photos[open];
  const step = (by: number) => setOpen((i) => (i === null ? i : (i + by + photos.length) % photos.length));
  return (
    <>
      <ul className="r2-gallery">
        {photos.map((p, i) => (
          <li key={p.src + i}>
            <button type="button" onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1} of ${photos.length}: ${p.alt}`}>
              <Photo src={p.src} alt={p.alt} ratio="4/3" sample={!p.own} />
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={current !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="r2-dialog block max-h-[100dvh] w-full max-w-[1040px] gap-0 overflow-y-auto rounded-none border-[hsl(var(--r2-line))] bg-white p-4 sm:rounded-[6px] sm:p-6"
          onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}>
          <DialogTitle className="r2-sr">{title}: photos</DialogTitle>
          {current && (
            <div className="grid gap-3 pt-10">
              <Photo src={current.src} alt={current.alt} ratio="4/3" eager sample={!current.own} />
              <div className="r2-lightbox-bar">
                <DialogDescription className="text-[15px] leading-[22px] text-[hsl(var(--r2-ink))]">{current.alt}. Photo {open! + 1} of {photos.length}.</DialogDescription>
                {photos.length > 1 && (
                  <div className="flex shrink-0 gap-2">
                    <Button variant="secondary" size="sm" onClick={() => step(-1)}>Previous</Button>
                    <Button variant="secondary" size="sm" onClick={() => step(1)}>Next</Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
