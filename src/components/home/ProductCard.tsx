"use client";

import { Heart, Plus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { BookCover } from "./BookCover";
import { useCart } from "./cart";
import { formatPrice, type Book } from "./data";
import { getDefaultCartFormat } from "@/components/cart/cart-model";
import { HARDCOVER_EXTRA } from "@/lib/constants";

export function ProductCard({ book, className }: { book: Book; className?: string }) {
  const { add, toggleWish, wishlist } = useCart();
  const wished = wishlist.has(book._id);
  const price = book.price + (getDefaultCartFormat(book._id) === "hardcover" ? HARDCOVER_EXTRA : 0);
  return (
    <article className={cn("group relative flex flex-col gap-3", className)}>
      <a href={`/shop/${book.slug}`} className="transition duration-300 hover:-translate-y-2 hover:drop-shadow-xl motion-reduce:transform-none block rounded-sm transition-transform duration-300 group-hover:-translate-y-1.5">
        <BookCover book={book} className="transition-shadow duration-300 group-hover:shadow-paper" />
      </a>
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
        className="absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-paper/90 text-foreground transition hover:scale-105"
      >
        <Heart className={cn("size-4", wished && "fill-primary text-primary")} />
      </button>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-display text-xl leading-tight">{book.title}</h3>
          <p className="truncate text-sm text-muted-foreground">{book.author}</p>
          {book.stock < 5 && <p className="text-xs font-medium text-primary">{book.stock <= 0 ? "Out of stock" : `Only ${book.stock} left`}</p>}
          <p className="mt-1 text-sm font-medium">
            {formatPrice(price)}
            {book.compareAtPrice && <s className="ml-2 text-muted-foreground">{formatPrice(book.compareAtPrice + (price !== book.price ? HARDCOVER_EXTRA : 0))}</s>}
          </p>
        </div>
        <button
          type="button"
          onClick={() => add(book._id)}
          aria-label={`Add ${book.title} to cart`}
          className="grid size-11 shrink-0 place-items-center rounded-md border border-foreground/20 transition hover:border-primary hover:bg-primary hover:text-primary-foreground"
        >
          <Plus className="size-4" />
        </button>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-3" aria-hidden>
      <div className="aspect-[2/3] rounded-sm bg-muted" />
      <div className="h-5 w-3/4 rounded bg-muted" />
      <div className="h-4 w-1/2 rounded bg-muted" />
    </div>
  );
}
