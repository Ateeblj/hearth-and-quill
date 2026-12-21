"use client";

import { useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { BookCover } from "@/components/home/BookCover";
import { cn } from "@/lib/utils";
import type { BookDetail, GalleryImage } from "./detail";

function Face({ img, d, big }: { img: GalleryImage; d: BookDetail; big?: boolean }) {
  const b = d.book;
  if (img.kind === "front")
    return <BookCover book={b} size={big ? "lg" : "sm"} className={cn("w-full", !b.hasCover && "bg-paper-deep text-foreground")} />;
  const base = cn(`bg-cover-${b.tone}`, "relative aspect-[2/3] w-full overflow-hidden rounded-sm text-cover-ink shadow-book");
  if (img.kind === "back")
    return (
      <div role="img" aria-label={img.alt} className={cn(base, "flex flex-col justify-between", big ? "p-8" : "p-2")}>
        <p className={cn("font-display leading-snug", big ? "text-xl" : "text-[0.45rem]")}>“{b.blurb}”</p>
        {d.formats[0]?.isbn && <span className={cn("self-end bg-paper font-mono text-ink", big ? "px-3 py-2 text-xs" : "px-1 text-[0.35rem]")}>ISBN {d.formats[0].isbn}</span>}
      </div>
    );
  if (img.kind === "spine")
    return (
      <div role="img" aria-label={img.alt} className="grid aspect-[2/3] w-full place-items-center rounded-sm bg-paper-deep">
        <div className={cn(`bg-cover-${b.tone}`, "flex h-[92%] w-[18%] items-center justify-center rounded-[2px] text-cover-ink shadow-book")}>
          <span className={cn("font-display [writing-mode:vertical-rl]", big ? "text-2xl" : "text-[0.5rem]")}>{b.title.split(":")[0]}</span>
        </div>
      </div>
    );
  return (
    <div role="img" aria-label={img.alt} className="grid aspect-[2/3] w-full grid-cols-2 gap-px overflow-hidden rounded-sm bg-border shadow-book">
      {[0, 1].map((p) => (
        <div key={p} className={cn("bg-paper ledger-lines", big ? "p-6" : "p-1")}>
          {p === 0 && <p className={cn("font-display", big ? "text-2xl" : "text-[0.4rem]")}>Chapter One</p>}
        </div>
      ))}
    </div>
  );
}

export function Gallery({ d }: { d: BookDetail }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const touch = useRef(0);
  const n = d.gallery.length;
  const img = d.gallery[active];
  if (!img) return null;
  const go = (dir: number) => setActive((a) => (a + dir + n) % n);
  const onKey = (e: KeyboardEvent) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); };
  const onTouchEnd = (e: TouchEvent) => { const dx = (e.changedTouches[0]?.clientX ?? 0) - touch.current; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); };

  return (
    <div className="flex flex-col-reverse gap-4 md:flex-row md:items-start">
      <div role="tablist" aria-label="Book images" onKeyDown={onKey} className="flex gap-3 md:flex-col">
        {d.gallery.map((g, i) => (
          <button key={g.kind} role="tab" aria-selected={i === active} aria-label={g.alt} tabIndex={i === active ? 0 : -1} onClick={() => setActive(i)}
            className={cn("w-14 rounded-sm p-0.5 transition md:w-16", i === active ? "ring-2 ring-primary" : "opacity-70 hover:opacity-100")}>
            <Face img={g} d={d} />
          </button>
        ))}
      </div>
      <div className="group relative mx-auto w-full max-w-sm [perspective:1200px] md:max-w-md">
        <button type="button" onClick={() => setOpen(true)} aria-label={`Zoom: ${img.alt}`} onTouchStart={(e) => (touch.current = e.touches[0]?.clientX ?? 0)} onTouchEnd={onTouchEnd}
          className="block w-full transition-transform duration-500 ease-out motion-safe:md:group-hover:[transform:rotateY(-14deg)_rotateX(3deg)]">
          <div key={active} className="animate-in fade-in duration-300"><Face img={img} d={d} big /></div>
          <span className="absolute bottom-3 right-3 grid size-11 place-items-center rounded-full bg-paper/90 text-foreground"><ZoomIn className="size-4" /></span>
        </button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg bg-background p-6" onKeyDown={onKey}>
          <DialogTitle className="sr-only">{img.alt}</DialogTitle>
          <div onTouchStart={(e) => (touch.current = e.touches[0]?.clientX ?? 0)} onTouchEnd={onTouchEnd}>
            <div key={active} className="mx-auto max-w-sm animate-in fade-in duration-200"><Face img={img} d={d} big /></div>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <button className="grid size-11 place-items-center rounded-md border" onClick={() => go(-1)} aria-label="Previous image"><ChevronLeft className="size-4" /></button>
            <span className="text-sm text-muted-foreground">{active + 1} / {n}</span>
            <button className="grid size-11 place-items-center rounded-md border" onClick={() => go(1)} aria-label="Next image"><ChevronRight className="size-4" /></button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
