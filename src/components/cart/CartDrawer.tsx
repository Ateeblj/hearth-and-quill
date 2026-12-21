"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { CartLine } from "@/components/cart/CartLine";
import { useCart } from "@/components/home/cart";
import { BookCover } from "@/components/home/BookCover";
import { formatPrice, FREE_SHIPPING_OVER } from "@/components/home/data";
import { getCatalog } from "@/components/books/catalog";

export function CartDrawer() {
  const cart = useCart();
  const [mobile, setMobile] = useState(false);
  const suggestions = useMemo(
    () => getCatalog().filter((book) => !cart.lines.some((line) => line.bookId === book._id) && book.availability !== "out-of-stock").slice(0, 2),
    [cart.lines],
  );

  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const remaining = Math.max(0, FREE_SHIPPING_OVER - cart.subtotal);
  const progress = Math.min(100, (cart.subtotal / FREE_SHIPPING_OVER) * 100);
  const removeWithUndo = (line: Parameters<typeof cart.removeLine>[0]) => {
    const removed = cart.removeLine(line);
    if (removed) toast("Book removed from your cart", { action: { label: "Undo", onClick: () => cart.restoreLine(removed) } });
  };

  return (
    <Sheet open={cart.drawerOpen} onOpenChange={cart.setDrawerOpen}>
      <SheetContent side={mobile ? "bottom" : "right"} className={`flex w-full flex-col gap-0 p-0 sm:max-w-md ${mobile ? "h-[82svh] max-h-[82svh] rounded-t-md" : "h-full"}`}>
        <header className="border-b border-border px-5 pb-4 pt-6 pr-14">
          <SheetTitle className="font-display text-2xl">Your cart ({cart.count})</SheetTitle>
          <SheetDescription className="sr-only">Cart items, delivery progress, and checkout controls.</SheetDescription>
        </header>
        {cart.count > 0 && (
          <div className="border-b border-border px-5 py-4">
            <p className="flex items-center gap-2 text-sm"><Truck className="size-4 text-accent" aria-hidden />{remaining > 0 ? `Add ${formatPrice(remaining)} more for free delivery` : "Your standard delivery is free"}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Free delivery progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}><div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${progress}%` }} /></div>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-5">
          {cart.lines.length > 0 ? (
            <div className="divide-y divide-border">{cart.lines.map((line) => <CartLine key={`${line.bookId}:${line.format}`} line={line} compact availableStock={cart.availableStock(line)} onQuantity={cart.updateQuantity} onRemove={removeWithUndo} />)}</div>
          ) : (
            <div className="py-7 text-center">
              <BookOpen className="mx-auto size-9 text-muted-foreground" aria-hidden />
              <p className="mt-3 font-display text-2xl">Nothing on the shelf yet</p>
              <p className="mt-1 text-sm text-muted-foreground">A good story is never far away.</p>
              <h3 className="mt-7 text-left text-sm font-semibold">A few books to start with</h3>
              <ul className="mt-3 grid grid-cols-2 gap-4 text-left">
                {suggestions.map((book) => (
                  <li key={book._id}>
                    <Link href={`/shop/${book.slug}`} onClick={() => cart.setDrawerOpen(false)} className="block">
                      <BookCover book={book} size="sm" className="mx-auto w-24" />
                      <p className="mt-2 line-clamp-2 font-display text-base">{book.title}</p>
                      <p className="truncate text-xs text-muted-foreground">{book.author}</p>
                    </Link>
                    <Button type="button" variant="outline" className="mt-2 h-10 w-full" onClick={() => cart.add(book._id)}>Add to cart</Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {cart.lines.length > 0 ? (
          <footer className="border-t border-border bg-background px-5 pb-5 pt-4">
            <div className="flex justify-between text-base font-semibold"><span>Subtotal</span><span className="tabular-nums">{formatPrice(cart.subtotal)}</span></div>
            <p className="mt-1 text-xs text-muted-foreground">Delivery costs are confirmed at checkout.</p>
            <SheetClose asChild><Button asChild className="mt-4 h-12 w-full text-base"><Link href="/checkout">Checkout <ArrowRight /></Link></Button></SheetClose>
            <SheetClose asChild><Button asChild variant="link" className="mt-1 h-11 w-full"><Link href="/cart">View cart</Link></Button></SheetClose>
          </footer>
        ) : (
          <footer className="border-t border-border p-5"><SheetClose asChild><Button asChild className="h-12 w-full"><Link href="/shop">Browse the shelf</Link></Button></SheetClose></footer>
        )}
      </SheetContent>
    </Sheet>
  );
}