"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/home/cart";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { FREE_SHIPPING_OVER, formatPrice } from "@/lib/bookstore-data";
import { cn } from "@/lib/utils";
import { SearchOverlay } from "./SearchOverlay";

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const { count, setDrawerOpen } = useCart();

  const navLinks = [
    { href: "/", label: "Home", exact: true },
    { href: "/shop", label: "Shop", exact: false },
    { href: "/categories", label: "Categories", exact: false },
    { href: "/wishlist", label: "Wishlist", exact: false },
    { href: "/about", label: "About", exact: false },
    { href: "/account", label: "Account", exact: false },
  ];

  const isActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (!isTyping && e.key === "/") {
        e.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <CartDrawer />
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
      <div className="bg-ink py-2 text-center text-xs tracking-wide text-paper">
        Free delivery on orders over {formatPrice(FREE_SHIPPING_OVER)} · Dispatched within 24 hours
      </div>
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
        <nav aria-label="Main" className="container-page flex h-16 items-center justify-between gap-4 sm:h-20">
          <div className="flex items-center gap-2">
            <Sheet>
              <SheetTrigger asChild>
                <button
                  type="button"
                  aria-label="Open menu"
                  className="grid size-11 place-items-center rounded-md hover:bg-secondary lg:hidden"
                >
                  <Menu className="size-5" />
                </button>
              </SheetTrigger>
              <SheetContent side="left" className="bg-background">
                <SheetTitle className="font-display text-2xl">Hearth &amp; Quill</SheetTitle>
                <ul className="mt-6 flex flex-col">
                  <li>
                    <Link href="/" className="block border-b py-4 font-display text-2xl">
                      Home
                    </Link>
                  </li>
                  <li>
                    <Link href="/shop" className="block border-b py-4 font-display text-2xl">
                      Shop
                    </Link>
                  </li>
                  <li>
                    <Link href="/categories" className="block border-b py-4 font-display text-2xl">
                      Categories
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/categories/literary-fiction"
                      className="block border-b py-4 font-display text-2xl"
                    >
                      Literary Fiction
                    </Link>
                  </li>
                  <li>
                    <Link href="/search?q=orchard" className="block border-b py-4 font-display text-2xl">
                      Search Results
                    </Link>
                  </li>
                  <li>
                    <Link href="/wishlist" className="block border-b py-4 font-display text-2xl">
                      Wishlist
                    </Link>
                  </li>
                  <li>
                    <Link href="/about" className="block border-b py-4 font-display text-2xl">
                      About
                    </Link>
                  </li>
                  <li>
                    <Link href="/account" className="block border-b py-4 font-display text-2xl">
                      Account
                    </Link>
                  </li>
                  <li>
                    <Link href="/login" className="block border-b py-4 font-display text-2xl">
                      Sign In
                    </Link>
                  </li>
                  <li>
                    <Link href="/contact" className="block border-b py-4 font-display text-2xl">
                      Contact
                    </Link>
                  </li>
                  <li>
                    <Link href="/faq" className="block border-b py-4 font-display text-2xl">
                      FAQ
                    </Link>
                  </li>
                  <li>
                    <Link href="/policies/shipping" className="block border-b py-4 font-display text-2xl">
                      Policies
                    </Link>
                  </li>
                </ul>
              </SheetContent>
            </Sheet>
            <Link href="/" className="font-display text-2xl font-semibold sm:text-3xl">
              Hearth <span className="italic text-primary">&amp;</span> Quill
            </Link>
          </div>

          <ul className="hidden items-center gap-6 lg:flex">
            {navLinks.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "text-sm tracking-wide underline-offset-8 hover:underline",
                    isActive(item.href, item.exact) && "font-medium text-primary",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Open search overlay"
            className="inline-flex h-11 items-center gap-2.5 rounded-md border border-border bg-paper px-3 text-sm text-muted-foreground transition hover:border-primary hover:text-foreground"
          >
            <Search className="size-4 text-primary" />
            <span className="hidden sm:inline">Search books…</span>
            <kbd className="hidden rounded border border-border bg-secondary px-1.5 py-0.5 text-[0.68rem] font-sans text-muted-foreground sm:inline">
              /
            </kbd>
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={`Open cart, ${count} items`}
            className="relative grid size-11 place-items-center rounded-md transition hover:bg-secondary"
          >
            <ShoppingBag className="size-5" />
            <span className="absolute right-1 top-1 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[0.65rem] font-semibold text-primary-foreground">
              {count}
            </span>
          </button>
          </div>
        </nav>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-16 border-t border-border bg-paper py-10">
        <div className="container-page flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-2xl font-semibold">
              Hearth <span className="italic text-primary">&amp;</span> Quill
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Independent bookshop · Website prototype
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-sm text-muted-foreground">
            <Link href="/categories" className="hover:text-foreground">
              Browse Genres
            </Link>
            <Link href="/categories/mystery" className="hover:text-foreground">
              Mystery &amp; Crime
            </Link>
            <Link href="/search?q=lanterns" className="hover:text-foreground">
              Search Catalogue
            </Link>
            <Link href="/contact" className="hover:text-foreground">Contact</Link>
            <Link href="/faq" className="hover:text-foreground">FAQ</Link>
            <Link href="/policies/shipping" className="hover:text-foreground">Policies</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}