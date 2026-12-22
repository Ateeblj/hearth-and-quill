"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Banknote, Heart, Link2, Minus, Plus, RotateCcw, Share2, BadgeCheck, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCart } from "@/components/home/cart";
import { FREE_SHIPPING_OVER, formatPrice } from "@/components/home/data";
import { cn } from "@/lib/utils";
import { Stars } from "./ShopCard";
import { clampQty, type BookDetail, type BookFormat } from "./detail";

function StockLine({ f }: { f: BookFormat }) {
  const map = {
    "in-stock": ["In stock", "text-accent"], "low-stock": [`Low stock: only ${f.stock} left`, "text-primary"],
    "pre-order": ["Pre-order: ships on release", "text-accent"], "out-of-stock": ["Out of stock", "text-muted-foreground"],
  } as const;
  const [t, c] = map[f.status];
  return <p className={cn("flex items-center gap-2 text-sm font-medium", c)}><span className="size-2 rounded-full bg-current" aria-hidden />{t}</p>;
}

function NotifyMe({ title }: { title: string }) {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  if (done) return <p className="rounded-md bg-secondary p-3 text-sm">We'll email {email} when it's back.</p>;
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (/^\S+@\S+\.\S+$/.test(email)) setDone(true); else toast.error("Please enter a valid email"); }}>
      <label htmlFor="notify" className="sr-only">Email to be notified when {title} is back</label>
      <Input id="notify" type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" />
      <Button type="submit" variant="outline" className="h-11 shrink-0">Notify me</Button>
    </form>
  );
}

export function PurchasePanel({ d }: { d: BookDetail }) {
  const { book } = d;
  const router = useRouter();
  const { add, setDrawerOpen, toggleWish, wishlist } = useCart();
  const [fi, setFi] = useState(0);
  const f = d.formats[fi] ?? d.formats[0] ?? { type: "paperback" as const, price: book.price, isbn: "", stock: 0, status: "out-of-stock" as const };
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [mainVisible, setMainVisible] = useState(true);
  const btnRef = useRef<HTMLButtonElement>(null);
  const wished = wishlist.has(book._id);
  const soldOut = f.status === "out-of-stock";

  useEffect(() => setQty((q) => clampQty(q, f)), [f]);
  useEffect(() => {
    const el = btnRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setMainVisible(!!e?.isIntersecting || (e?.boundingClientRect.top ?? 0) > 0));
    io.observe(el);
    return () => io.disconnect();
  }, [soldOut]);

  const addToCart = async () => {
    setBusy(true);
    try {
      await new Promise((r) => setTimeout(r, 250)); // UI only for now
      if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("offline");
      await add(book._id, f.type, qty);
    } catch {
      toast.error("Couldn't add to cart", { action: { label: "Retry", onClick: () => void addToCart() } });
    } finally { setBusy(false); }
  };
  const share = async (to: "copy" | "whatsapp" | "instagram") => {
    const url = window.location.href;
    if (to === "whatsapp") window.open(`https://wa.me/?text=${encodeURIComponent(`${book.title} ${url}`)}`, "_blank", "noopener");
    else { await navigator.clipboard?.writeText(url).catch(() => { }); toast.success(to === "instagram" ? "Link copied: paste it in your Instagram story" : "Link copied"); }
  };
  const total = f.price * qty;
  const left = FREE_SHIPPING_OVER - total;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <a href={`/shop?cat=${encodeURIComponent(book.category)}`} className="eyebrow hover:text-foreground">{d.categoryName}</a>
        <h1 className="mt-2 break-words font-display text-4xl leading-[1.05] md:text-5xl">{book.title}</h1>
        <p className="mt-2 text-lg">by <a href={`/shop?q=${encodeURIComponent(book.author)}`} className="underline decoration-border underline-offset-4 hover:decoration-primary">{book.author}</a></p>
        <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <Stars rating={book.rating} /> {d.reviews.length ? `${d.reviews.length} reviews` : "No reviews yet"}
        </a>
      </div>

      <div key={f.type} className="flex flex-wrap items-baseline gap-3 animate-in fade-in duration-200">
        <span className="font-display text-4xl">{formatPrice(f.price)}</span>
        {f.compareAtPrice && <>
          <s className="text-lg text-muted-foreground">{formatPrice(f.compareAtPrice)}</s>
          <span className="rounded-sm bg-primary px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-primary-foreground">Save {formatPrice(f.compareAtPrice - f.price)}</span>
        </>}
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Format</legend>
        <div role="radiogroup" className="grid grid-cols-2 gap-3">
          {d.formats.map((x, i) => (
            <label key={x.type} className={cn("flex min-h-16 cursor-pointer flex-col justify-center rounded-md border bg-card px-4 py-2 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring", i === fi ? "border-primary ring-1 ring-primary" : "hover:border-foreground/40")}>
              <input type="radio" name="format" className="sr-only" checked={i === fi} onChange={() => setFi(i)} />
              <span className="text-sm font-medium capitalize">{x.type}</span>
              <span className="text-xs text-muted-foreground">{formatPrice(x.price)} · {x.status === "out-of-stock" ? "Sold out" : x.status === "pre-order" ? "Pre-order" : `${x.stock} in stock`}</span>
            </label>
          ))}
        </div>
        {f.isbn && <p key={f.isbn} className="mt-2 text-xs text-muted-foreground animate-in fade-in">ISBN {f.isbn}</p>}
      </fieldset>

      <StockLine f={f} />

      {soldOut ? <NotifyMe title={book.title} /> : (
        <div className="flex flex-col gap-3">
          <div className="flex gap-3">
            <div className="flex h-12 items-center rounded-md border" role="group" aria-label="Quantity">
              <button className="grid size-12 place-items-center disabled:opacity-40" aria-label={`Decrease ${book.title} quantity`} disabled={qty <= 1} onClick={() => setQty((q) => clampQty(q - 1, f))}><Minus className="size-4" /></button>
              <output aria-live="polite" className="w-8 text-center tabular-nums">{qty}</output>
              <button className="grid size-12 place-items-center disabled:opacity-40" aria-label={`Increase ${book.title} quantity`} disabled={qty >= clampQty(999, f)} onClick={() => setQty((q) => clampQty(q + 1, f))}><Plus className="size-4" /></button>
            </div>
            <Button ref={btnRef} size="lg" className="h-12 flex-1 text-base active:scale-[0.98]" disabled={busy} onClick={() => void addToCart()}>
              {busy ? "Adding…" : f.status === "pre-order" ? "Pre-order now" : "Add to cart"}
            </Button>
          </div>
          <Button variant="outline" size="lg" className="h-12 active:scale-[0.98]" onClick={async () => { if (await add(book._id, f.type, qty, true)) { setDrawerOpen(false); router.push("/checkout"); } }}>Buy now</Button>
        </div>
      )}

      <div className="flex gap-2">
        <Button variant="ghost" className="h-11" aria-pressed={wished} onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const next = !wished;
          toggleWish(book._id);
          toast.success(next ? `"${book.title}" saved to wishlist` : `"${book.title}" removed from wishlist`);
        }}>
          <Heart className={cn("size-4", wished && "fill-primary text-primary")} /> {wished ? "Saved" : "Wishlist"}
        </Button>
        <Popover>
          <PopoverTrigger asChild><Button variant="ghost" className="h-11"><Share2 className="size-4" /> Share</Button></PopoverTrigger>
          <PopoverContent className="w-48 p-1">
            {([["copy", "Copy link"], ["whatsapp", "WhatsApp"], ["instagram", "Instagram"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => void share(k)} className="flex h-11 w-full items-center gap-2 rounded px-3 text-sm hover:bg-secondary"><Link2 className="size-4" />{l}</button>
            ))}
          </PopoverContent>
        </Popover>
      </div>

      <div className="rounded-md border bg-card p-4 text-sm">
        <p className="flex items-center gap-2"><Truck className="size-4 text-accent" /> {f.status === "pre-order" ? "Ships on release day" : "Order today, delivered in 3–5 working days"}</p>
        <p className="mt-2 text-muted-foreground">{left > 0 ? `Add ${formatPrice(left)} more for free shipping` : "This order ships free"}</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-accent transition-all" style={{ width: `${Math.min(100, (total / FREE_SHIPPING_OVER) * 100)}%` }} /></div>
      </div>

      <ul className="grid grid-cols-3 gap-2 text-center text-xs text-muted-foreground">
        <li className="flex flex-col items-center gap-1"><Banknote className="size-5 text-foreground" />Cash on delivery</li>
        <li className="flex flex-col items-center gap-1"><RotateCcw className="size-5 text-foreground" />Easy 30-day returns</li>
        <li className="flex flex-col items-center gap-1"><BadgeCheck className="size-5 text-foreground" />Authentic books</li>
      </ul>

      {!soldOut && <StickyBar show={!mainVisible} price={f.price} label={f.status === "pre-order" ? "Pre-order" : "Add to cart"} onAdd={() => void addToCart()} />}
    </div>
  );
}

export function StickyBar({ show, price, label, onAdd }: { show: boolean; price?: number; label?: string; onAdd?: () => void }) {
  if (price === undefined) return null;
  return (
    <div aria-hidden={!show} className={cn("fixed inset-x-0 bottom-0 z-30 border-t bg-background px-4 py-3 transition-transform duration-300 md:hidden", show ? "translate-y-0" : "translate-y-full")}>
      <div className="flex items-center gap-3">
        <span className="font-display text-2xl">{formatPrice(price)}</span>
        <Button className="h-12 flex-1" tabIndex={show ? 0 : -1} onClick={onAdd}>{label}</Button>
      </div>
    </div>
  );
}