"use client";

import { Eye, Heart, Plus, Star } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { BookCover } from "@/components/home/BookCover";
import { useCart } from "@/components/home/cart";
import { formatPrice } from "@/components/home/data";
import { getDefaultCartFormat } from "@/components/cart/cart-model";
import { HARDCOVER_EXTRA } from "@/lib/constants";
import type { ShopBook } from "./catalog";

const badgeText = { sale: "Sale", new: "New", bestseller: "Bestseller" } as const;

function Cover({ book }: { book: ShopBook }) {
  // Real cover images would render here; placeholder typography cover when missing.
  return <BookCover book={book} size="sm" className={cn("sm:[&>span:nth-child(4)]:text-xl sm:p-4", book.badge && "[&>span:nth-child(3)]:invisible", !book.hasCover && "bg-paper-deep text-foreground")} />;
}

export function Stars({ rating }: { rating: number }) {
  if (!rating) return null;
  return (
    <span className="inline-flex items-center gap-0.5 text-gold" aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((s) => <Star key={s} className={cn("size-3.5", s <= Math.round(rating) && "fill-current")} aria-hidden />)}
      <span className="ml-1 text-xs text-muted-foreground">{rating.toFixed(1)}</span>
    </span>
  );
}

function StockBadge({ book }: { book: ShopBook }) {
  if (book.availability === "out-of-stock") return <span className="text-xs font-medium text-muted-foreground">Out of stock</span>;
  if (book.availability === "pre-order") return <span className="text-xs font-medium text-accent">Pre-order</span>;
  if (book.stock < 5) return <span className="text-xs font-medium text-primary">Only {book.stock} left</span>;
  return <span className="text-xs text-muted-foreground">In stock</span>;
}

export function ShopCard({ book, view, onQuickView }: { book: ShopBook; view: "grid" | "list"; onQuickView: (b: ShopBook) => void }) {
  const { add, toggleWish, wishlist } = useCart();
  const wished = wishlist.has(book._id);
  const soldOut = book.availability === "out-of-stock";
  const defaultFormat = getDefaultCartFormat(book._id) ?? book.formats[0] ?? "paperback";
  const extra = defaultFormat === "hardcover" ? HARDCOVER_EXTRA : 0;
  const cardPrice = book.price + extra;
  const addToCart = () => add(book._id);

  const heart = (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const next = !wished;
        toggleWish(book._id);
        toast.success(next ? `"${book.title}" saved to wishlist` : `"${book.title}" removed from wishlist`);
      }}
      aria-pressed={wished}
      aria-label={wished ? `Remove ${book.title} from wishlist` : `Add ${book.title} to wishlist`}
      className="grid size-11 place-items-center rounded-full bg-paper/90 text-foreground transition hover:scale-105"
    >
      <Heart className={cn("size-4", wished && "fill-primary text-primary")} />
    </button>
  );
  const addBtn = (
    <button type="button" disabled={soldOut} onClick={addToCart} aria-label={`Add ${book.title} to cart`}
      className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-md border border-foreground/20 px-3 text-sm transition hover:border-primary hover:bg-primary hover:text-primary-foreground disabled:pointer-events-none disabled:opacity-40">
      <Plus className="size-4" /><span className={view === "grid" ? "sr-only" : ""}>{book.availability === "pre-order" ? "Pre-order" : "Add to cart"}</span>
    </button>
  );
  const badge = book.badge && (
    <span className={cn("absolute left-2 top-2 z-10 rounded-sm px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider",
      book.badge === "sale" ? "bg-primary text-primary-foreground" : book.badge === "new" ? "bg-accent text-accent-foreground" : "bg-ink text-paper")}>
      {badgeText[book.badge]}
    </span>
  );

  if (view === "list") {
    return (
      <article className="group flex gap-4 rounded-md border bg-card p-3 transition hover:shadow-paper sm:gap-6 sm:p-4">
        <a href={`/shop/${book.slug}`} className="relative w-24 shrink-0 sm:w-32">{badge}<Cover book={book} /></a>
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="line-clamp-2 font-display text-xl leading-tight sm:text-2xl"><a href={`/shop/${book.slug}`}>{book.title}</a></h3>
          <p className="truncate text-sm text-muted-foreground">{book.author}</p>
          <div className="mt-1"><Stars rating={book.rating} /></div>
          <p className="mt-2 hidden text-sm leading-relaxed text-muted-foreground sm:line-clamp-2">{book.blurb}</p>
          <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
            <span className="font-medium">{formatPrice(cardPrice)}{book.compareAtPrice && <s className="ml-2 text-sm text-muted-foreground">{formatPrice(book.compareAtPrice + extra)}</s>}</span>
            <StockBadge book={book} />
            <div className="ml-auto flex items-center gap-1">
              {heart}
              <button type="button" onClick={() => onQuickView(book)} className="hidden h-11 rounded-md px-3 text-sm hover:bg-secondary sm:inline-flex sm:items-center">Quick view</button>
              {addBtn}
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group relative flex h-full flex-col gap-2">
      <div className="relative transition-transform duration-300 group-hover:-translate-y-1">
        {badge}
        <a href={`/shop/${book.slug}`} className="block rounded-sm transition-shadow group-hover:shadow-paper"><Cover book={book} /></a>
        <div className="absolute right-2 top-2">{heart}</div>
        <button type="button" onClick={() => onQuickView(book)}
          className="absolute inset-x-2 bottom-2 inline-flex h-10 items-center justify-center gap-2 rounded-md bg-paper/95 text-sm opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100">
          <Eye className="size-4" /> Quick view
        </button>
      </div>
      <h3 className="line-clamp-2 font-display text-lg leading-tight"><a href={`/shop/${book.slug}`}>{book.title}</a></h3>
      <p className="truncate text-sm text-muted-foreground">{book.author}</p>
      <Stars rating={book.rating} />
      <div className="mt-auto flex items-end justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{formatPrice(cardPrice)}{book.compareAtPrice && <s className="ml-1.5 text-xs text-muted-foreground">{formatPrice(book.compareAtPrice + extra)}</s>}</p>
          <StockBadge book={book} />
        </div>
        {addBtn}
      </div>
    </article>
  );
}

export function ShopCardSkeleton({ view }: { view: "grid" | "list" }) {
  if (view === "list") return <div className="h-48 animate-pulse rounded-md bg-muted" aria-hidden />;
  return (
    <div className="flex animate-pulse flex-col gap-2" aria-hidden>
      <div className="aspect-[2/3] rounded-sm bg-muted" />
      <div className="h-11 rounded bg-muted" />
      <div className="h-4 w-2/3 rounded bg-muted" />
      <div className="h-11 rounded bg-muted" />
    </div>
  );
}
