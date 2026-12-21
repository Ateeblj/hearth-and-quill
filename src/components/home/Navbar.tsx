"use client";

import { useEffect, useRef, useState } from "react";
import { Menu, Search, ShoppingBag } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useCart } from "./cart";
import { FREE_SHIPPING_OVER, formatPrice } from "./data";
import { Button } from "@/components/ui/button";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { SearchOverlay } from "@/components/shared/SearchOverlay";
import { getPublicStoreSettings } from "@/lib/storefront.functions";

const links = [
  { label: "Home", href: "/" },
  { label: "Shop", href: "/shop" },
  { label: "Categories", href: "/categories" },
  { label: "Wishlist", href: "/wishlist" },
  { label: "About", href: "/about" },
  { label: "Support", href: "/contact" },
  { label: "Account", href: "/account" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [announcement, setAnnouncement] = useState(
    `Free delivery on orders over ${formatPrice(FREE_SHIPPING_OVER)} · Dispatched within 24 hours`,
  );
  const { count, setDrawerOpen } = useCart();
  const badge = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let cancelled = false;
    getPublicStoreSettings()
      .then((s) => {
        if (!cancelled && s.announcement) setAnnouncement(s.announcement);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    if (!count || !badge.current) return;
    badge.current.animate([{ transform: "scale(1)" }, { transform: "scale(1.5)" }, { transform: "scale(1)" }], { duration: 380, easing: "ease-out" });
  }, [count]);

  const icon = "grid size-11 place-items-center rounded-md transition hover:bg-secondary";
  return (
    <>
      <CartDrawer />
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
      <div className="bg-ink py-2 text-center text-xs tracking-wide text-paper">
        {announcement}
      </div>
      <header className={cn("sticky top-0 z-40 border-b transition-all duration-300", scrolled ? "border-border bg-background/95 backdrop-blur-sm" : "border-transparent bg-background")}>
        <nav aria-label="Main" className={cn("container-page flex items-center justify-between transition-all duration-300", scrolled ? "h-14" : "h-20")}>
          <div className="flex items-center gap-2">
            <Sheet>
              <SheetTrigger asChild><Button variant="ghost" size="icon" className={cn(icon, "md:hidden")} aria-label="Open menu"><Menu className="size-5" /></Button></SheetTrigger>
              <SheetContent side="left" className="bg-background">
                <SheetTitle className="font-display text-2xl">Hearth & Quill</SheetTitle>
                <ul className="mt-8 flex flex-col">
                  {[...links, { label: "Search", href: "/search" }, { label: "Contact", href: "/contact" }, { label: "FAQ", href: "/faq" }, { label: "Sign in", href: "/login" }].map((l) => (
                    <li key={l.href}><a href={l.href} className="block border-b py-4 font-display text-2xl">{l.label}</a></li>
                  ))}
                </ul>
              </SheetContent>
            </Sheet>
            <a href="/" className={cn("font-display font-semibold transition-all", scrolled ? "text-2xl" : "text-3xl")}>
              Hearth <span className="italic text-primary">&</span> Quill
            </a>
          </div>
          <ul className="hidden items-center gap-8 md:flex">
            {links.map((l) => (
              <li key={l.href}><a href={l.href} className="text-sm tracking-wide underline-offset-8 hover:underline">{l.label}</a></li>
            ))}
          </ul>
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="icon" className={icon} aria-label="Search books" onClick={() => setSearchOpen(true)}>
              <Search className="size-5" />
            </Button>
            <Button type="button" variant="ghost" size="icon" className={cn(icon, "relative")} aria-label={`Open cart, ${count} items`} onClick={() => setDrawerOpen(true)}>
              <ShoppingBag className="size-5" />
              <span ref={badge} className="absolute right-1 top-1 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[0.65rem] font-semibold text-primary-foreground">{count}</span>
            </Button>
          </div>
        </nav>
      </header>
    </>
  );
}
