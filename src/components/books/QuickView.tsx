"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BookCover } from "@/components/home/BookCover";
import { useCart } from "@/components/home/cart";
import { formatPrice } from "@/components/home/data";
import { HARDCOVER_EXTRA } from "@/lib/constants";
import type { Format, ShopBook } from "./catalog";
import { Stars } from "./ShopCard";

export function QuickView({ book, onClose }: { book: ShopBook | null; onClose: () => void }) {
  const { add } = useCart();
  const [qty, setQty] = useState(1);
  const [format, setFormat] = useState<Format>("paperback");
  useEffect(() => { if (book) { setQty(1); setFormat(book.formats[0] ?? "paperback"); } }, [book]);
  const soldOut = book?.availability === "out-of-stock";

  return (
    <Dialog open={!!book} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto bg-background sm:max-w-3xl">
        {book && (
          <div className="grid gap-6 sm:grid-cols-[220px_1fr]">
            <BookCover book={book} className="mx-auto w-44 sm:w-full" />
            <div className="flex flex-col">
              <DialogTitle className="font-display text-3xl font-medium leading-tight">{book.title}</DialogTitle>
              <DialogDescription>by {book.author}</DialogDescription>
              <div className="mt-2"><Stars rating={book.rating} /></div>
                <p className="mt-4 font-display text-3xl">{formatPrice(book.price + (format === "hardcover" ? HARDCOVER_EXTRA : 0))}</p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{book.blurb}</p>
              <fieldset className="mt-5">
                <legend className="eyebrow mb-2">Format</legend>
                <div className="flex gap-2">
                  {(["paperback", "hardcover"] as Format[]).map((f) => {
                    const ok = book.formats.includes(f);
                    return (
                      <button key={f} type="button" disabled={!ok} onClick={() => setFormat(f)} aria-pressed={format === f}
                        className={cn("h-11 rounded-md border px-4 text-sm capitalize disabled:opacity-40", format === f ? "border-foreground bg-foreground text-background" : "border-foreground/20 hover:bg-secondary")}>
                        {f}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <div className="flex items-center rounded-md border border-foreground/20">
                  <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid size-11 place-items-center" aria-label={`Decrease ${book.title} quantity`}><Minus className="size-4" /></button>
                  <span className="w-8 text-center" aria-live="polite" aria-label={`Quantity ${qty}`}>{qty}</span>
                  <button type="button" onClick={() => setQty((q) => Math.min(10, q + 1))} className="grid size-11 place-items-center" aria-label={`Increase ${book.title} quantity`}><Plus className="size-4" /></button>
                </div>
                <Button size="lg" className="h-11 flex-1" disabled={soldOut}
                  onClick={() => { add(book._id, format, qty); onClose(); }}>
                  {soldOut ? "Out of stock" : "Add to cart"}
                </Button>
              </div>
              <a href={`/shop/${book.slug}`} className="mt-4 text-sm underline underline-offset-4">View full details</a>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
