"use client";
import Link from "next/link";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Sections";
import { useCart } from "@/components/home/cart";
import { CartLine } from "@/components/cart/CartLine";
import { OrderSummary } from "@/components/cart/OrderSummary";
import { getCartProductVariant } from "@/components/cart/cart-model";
import { formatPrice } from "@/lib/constants";
import { Button } from "@/components/ui/button";

export default function CartPage() {
  const {
    lines,
    savedLines,
    availableStock,
    count,
    updateQuantity,
    removeLine,
    saveForLater,
    restoreLine,
    restoreSaved,
    removeSaved,
    updatePrice,
  } = useCart();

  return (
    <>
      <Navbar />
      <main className="container-page py-10">
        <h1 className="font-display text-4xl font-semibold">Your cart</h1>
        {!count ? (
          <div className="mt-12 text-center">
            <p className="text-muted-foreground">Your cart is empty.</p>
            <Button asChild className="mt-6">
              <Link href="/shop">Browse the shop</Link>
            </Button>
          </div>
        ) : (
          <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_320px]">
            <ul className="space-y-4">
              {lines.map((line) => (
                  <CartLine
                    key={`${line.bookId}-${line.format}`}
                    line={line}
                    availableStock={availableStock(line)}
                    onQuantity={updateQuantity}
                    onRemove={removeLine}
                    onSave={saveForLater}
                    onRestore={restoreLine}
                    onUseCurrentPrice={updatePrice}
                  />
              ))}
            </ul>
            <div>
              <OrderSummary />
              <Button asChild className="mt-4 w-full">
                <Link href="/checkout">Checkout</Link>
              </Button>
            </div>
          </div>
        )}

        {savedLines.length > 0 && (
          <section className="mt-14 border-t border-border pt-8" aria-labelledby="saved-heading">
            <h2 id="saved-heading" className="font-display text-2xl font-medium">Saved for later ({savedLines.length})</h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {savedLines.map((line) => {
                const resolved = getCartProductVariant(line.bookId, line.format);
                return (
                  <li key={`${line.bookId}-${line.format}`} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{resolved?.book.title ?? line.bookId}</p>
                      <p className="text-xs text-muted-foreground capitalize">
                        {line.format} · {formatPrice(line.priceAtAdd)}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => restoreSaved(line)}>
                        Move to cart
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => removeSaved(line)}>
                        Remove
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
