"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookCover } from "@/components/home/BookCover";
import { formatPrice } from "@/components/home/data";
import { getCartProductVariant, type CartLine as CartLineData } from "@/components/cart/cart-model";
import type { Format } from "@/components/books/catalog";
import { useCart } from "@/components/home/cart";

type CartLineProps = {
  line: CartLineData;
  availableStock?: number;
  compact?: boolean;
  saved?: boolean;
  onQuantity: (bookId: string, format: Format, quantity: number) => void;
  onRemove: (line: CartLineData) => void;
  onSave?: (line: CartLineData) => void;
  onRestore?: (line: CartLineData) => void;
  onUseCurrentPrice?: (line: CartLineData, price: number) => void;
};

export function CartLine({
  line,
  availableStock,
  compact = false,
  saved = false,
  onQuantity,
  onRemove,
  onSave,
  onRestore,
  onUseCurrentPrice,
}: CartLineProps) {
  const resolved = getCartProductVariant(line.bookId, line.format);
  const book = resolved?.book;
  const variant = resolved?.variant;
  // Live database values win over the books.json snapshot.
  const live = useCart().liveItems.find((item) => item.bookId === line.bookId && item.format === line.format);
  const title = live?.title ?? book?.title;
  const status = live?.status ?? variant?.status;
  const currentPrice = live?.currentPrice || (variant?.price ?? line.priceAtAdd);
  const priceChanged = currentPrice !== line.priceAtAdd;
  const inStock = status === "pre-order"
    ? 10
    : availableStock ?? variant?.stock ?? 0;
  const unavailable = !status || status === "out-of-stock" || (status !== "pre-order" && inStock === 0);
  const stockWarning = unavailable
    ? "No longer available"
    : status !== "pre-order" && (line.quantity > inStock || inStock <= 5)
      ? `Only ${inStock} left`
      : null;

  return (
    <article className={`grid gap-3 border-b border-border py-4 ${compact ? "grid-cols-[4.25rem_minmax(0,1fr)]" : "grid-cols-[5.5rem_minmax(0,1fr)] sm:grid-cols-[7rem_minmax(0,1fr)]"}`}>
      {book ? (
        <BookCover book={book} size="sm" className="w-full self-start" />
      ) : (
        <div className="grid aspect-[2/3] place-items-center rounded-sm bg-muted p-2 text-center text-xs text-muted-foreground">{title ?? "Book unavailable"}</div>
      )}
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2 pr-7">
          <div className="min-w-0">
            <h3 className={`break-words font-display leading-tight ${compact ? "text-lg" : "text-xl sm:text-2xl"}`}>{title ?? "Unavailable book"}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{live?.author ?? book?.author ?? ""}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-medium tabular-nums">{formatPrice(line.priceAtAdd)}</p>
            <p className="text-xs capitalize text-muted-foreground">{line.format}</p>
          </div>
        </div>

        {stockWarning && <p role="status" className="mt-2 text-sm font-medium text-destructive">{stockWarning}</p>}
        {priceChanged && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm" role="status">
            <p className="text-primary">Price changed to {formatPrice(currentPrice)}.</p>
            {onUseCurrentPrice && (
              <Button type="button" variant="link" className="h-8 px-0" onClick={() => onUseCurrentPrice(line, currentPrice)}>
                Use current price
              </Button>
            )}
          </div>
        )}

        <div className={`mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 ${compact ? "" : "sm:mt-5"}`}>
          {saved ? (
            <Button type="button" variant="outline" className="h-10" onClick={() => onRestore?.(line)}>Move to cart</Button>
          ) : (
            <div className="flex h-11 items-center rounded-md border" role="group" aria-label={`Quantity for ${title ?? "unavailable book"}`}>
              <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={`Decrease ${title ?? "book"} quantity`} disabled={line.quantity <= 1 || unavailable} onClick={() => onQuantity(line.bookId, line.format, line.quantity - 1)}>
                <Minus />
              </Button>
              <output aria-live="polite" className="w-9 text-center tabular-nums">{line.quantity}</output>
              <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={`Increase ${title ?? "book"} quantity`} disabled={unavailable || (status !== "pre-order" && line.quantity >= inStock) || line.quantity >= 99} onClick={() => onQuantity(line.bookId, line.format, line.quantity + 1)}>
                <Plus />
              </Button>
            </div>
          )}
          {!saved && onSave && (
            <Button type="button" variant="link" className="h-11 px-1" onClick={() => onSave(line)}>Save for later</Button>
          )}
          <Button type="button" variant="ghost" size="icon" className="ml-auto size-11" title={`Remove ${title ?? "book"}`} aria-label={`Remove ${title ?? "book"} from ${saved ? "saved items" : "cart"}`} onClick={() => onRemove(line)}>
            <Trash2 />
          </Button>
          {!compact && <p className="w-full text-right text-sm font-semibold tabular-nums">Line total {formatPrice(line.priceAtAdd * line.quantity)}</p>}
        </div>
      </div>
    </article>
  );
}