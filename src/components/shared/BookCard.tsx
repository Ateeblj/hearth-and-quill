"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Heart, Plus, Star } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatPrice, type BookItem } from "@/lib/bookstore-data";
import { useCart } from "@/components/home/cart";
import { BookCover } from "./BookCover";

const badgeText = { sale: "Sale", new: "New", bestseller: "Bestseller" } as const;

export function HighlightText({ text, query }: { text: string; query?: string | undefined }) {
  const q = query?.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark key={i} className="rounded-xs bg-gold/35 px-0.5 text-foreground">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-gold" aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} className={cn("size-3.5", s <= Math.round(rating) && "fill-current")} aria-hidden />
      ))}
      <span className="ml-1 text-xs text-muted-foreground">{rating.toFixed(1)}</span>
    </span>
  );
}

function StockBadge({ book }: { book: BookItem }): ReactNode {
  if (book.availability === "out-of-stock") return <span className="text-xs font-medium text-muted-foreground">Out of stock</span>;
  if (book.availability === "pre-order") return <span className="text-xs font-medium text-accent">Pre-order</span>;
  if (book.stock < 5) return <span className="text-xs font-medium text-primary">Only {book.stock} left</span>;
  return <span className="text-xs text-muted-foreground">In stock</span>;
}

export function BookCard({
  book,
  view = "grid",
  highlight,
}: {
  book: BookItem;
  view?: "grid" | "list";
  highlight?: string;
}) {
  const { add, toggleWish, wishlist } = useCart();
  const wished = wishlist.has(book._id);
  const soldOut = book.availability === "out-of-stock";
  const badge = book.badge && (
    <span
      className={cn(
        "absolute left-2 top-2 z-10 rounded-sm px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider",
        book.badge === "sale"
          ? "bg-primary text-primary-foreground"
          : book.badge === "new"
            ? "bg-accent text-accent-foreground"
            : "bg-ink text-paper",
      )}
    >
      {badgeText[book.badge]}
    </span>
  );

  const addBtn = (
    <button
      type="button"
      disabled={soldOut}
      onClick={() => add(book._id)}
      aria-label={`Add ${book.title} to cart`}
      className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-md border border-foreground/20 px-3 text-sm transition hover:border-primary hover:bg-primary hover:text-primary-foreground disabled:pointer-events-none disabled:opacity-40"
    >
      <Plus className="size-4" />
      <span className={view === "grid" ? "sr-only" : ""}>
        {book.availability === "pre-order" ? "Pre-order" : "Add to cart"}
      </span>
    </button>
  );

  if (view === "list") {
    return (
      <article className="group flex gap-4 rounded-md border bg-card p-3 transition hover:shadow-paper sm:gap-6 sm:p-4">
        <Link href={`/shop/${book.slug}`} className="relative w-24 shrink-0 sm:w-28">
          {badge}
          <BookCover book={book} size="sm" />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="line-clamp-2 font-display text-xl leading-tight sm:text-2xl">
            <Link href={`/shop/${book.slug}`} className="hover:text-primary">
              <HighlightText text={book.title} query={highlight} />
            </Link>
          </h3>
          <p className="truncate text-sm text-muted-foreground">
            <HighlightText text={book.author} query={highlight} />
          </p>
          <div className="mt-1">
            <Stars rating={book.rating} />
          </div>
          <p className="mt-2 hidden text-sm leading-relaxed text-muted-foreground sm:line-clamp-2">
            {book.blurb}
          </p>
          <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
            <span className="font-medium">
              {formatPrice(book.price)}
              {book.compareAtPrice && (
                <s className="ml-2 text-sm text-muted-foreground">{formatPrice(book.compareAtPrice)}</s>
              )}
            </span>
            <StockBadge book={book} />
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                aria-pressed={wished}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  toggleWish(book._id);
                  toast.success(wished ? `Removed "${book.title}" from wishlist` : `Saved "${book.title}" to wishlist`);
                }}
                aria-label={wished ? `Remove ${book.title} from wishlist` : `Save ${book.title} to wishlist`}
                className="grid size-11 place-items-center rounded-md border border-transparent text-muted-foreground transition hover:border-border hover:bg-secondary hover:text-primary"
              >
                <Heart className={cn("size-4", wished && "fill-primary text-primary")} />
              </button>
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
        <Link href={`/shop/${book.slug}`} className="block rounded-sm transition-shadow group-hover:shadow-paper">
          <BookCover book={book} size="sm" className={cn(book.badge && "[&>span:nth-child(3)]:invisible")} />
        </Link>
        <button
          type="button"
          aria-pressed={wished}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWish(book._id);
            toast.success(wished ? `Removed "${book.title}" from wishlist` : `Saved "${book.title}" to wishlist`);
          }}
          aria-label={wished ? `Remove ${book.title} from wishlist` : `Save ${book.title} to wishlist`}
          className="absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-paper/90 text-foreground transition hover:scale-105 hover:text-primary"
        >
          <Heart className={cn("size-4", wished && "fill-primary text-primary")} />
        </button>
      </div>
      <h3 className="line-clamp-2 font-display text-lg leading-tight">
        <Link href={`/shop/${book.slug}`} className="hover:text-primary">
          <HighlightText text={book.title} query={highlight} />
        </Link>
      </h3>
      <p className="truncate text-sm text-muted-foreground">
        <HighlightText text={book.author} query={highlight} />
      </p>
      <Stars rating={book.rating} />
      <div className="mt-auto flex items-end justify-between gap-2 pt-1">
        <div>
          <p className="text-sm font-medium">
            {formatPrice(book.price)}
            {book.compareAtPrice && (
              <s className="ml-1.5 text-xs text-muted-foreground">{formatPrice(book.compareAtPrice)}</s>
            )}
          </p>
          <StockBadge book={book} />
        </div>
        {addBtn}
      </div>
    </article>
  );
}

export function BookCardSkeleton({ view = "grid" }: { view?: "grid" | "list" }) {
  if (view === "list") return <div className="h-44 animate-pulse rounded-md bg-muted" aria-hidden />;
  return (
    <div className="flex animate-pulse flex-col gap-2" aria-hidden>
      <div className="aspect-[2/3] rounded-sm bg-muted" />
      <div className="h-5 w-4/5 rounded bg-muted" />
      <div className="h-4 w-1/2 rounded bg-muted" />
      <div className="h-9 rounded bg-muted" />
    </div>
  );
}