"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, BadgeCheck, Banknote, Check, ChevronLeft, ChevronRight, RotateCcw, Star, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { BookCover } from "./BookCover";
import { useCart } from "./cart";
import { books, categories, formatPrice, FREE_SHIPPING_OVER, testimonials } from "./data";
import { prefersReducedMotion, useReveal } from "./motion";
import { ProductCard, ProductCardSkeleton } from "./ProductCard";
import { getDefaultCartFormat } from "@/components/cart/cart-model";
import { HARDCOVER_EXTRA } from "@/lib/constants";

function SectionHead({ eyebrow, title, action }: { eyebrow: string; title: string; action?: { label: string; href: string } }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4 md:mb-14">
      <div>
        <p className="eyebrow mb-3" data-reveal>{eyebrow}</p>
        <h2 data-split className="text-4xl font-medium leading-tight md:text-5xl">{title}</h2>
      </div>
      {action && (
        <a href={action.href} className="inline-flex min-h-11 items-center gap-2 text-sm underline-offset-8 hover:underline" data-reveal>
          {action.label} <ArrowRight className="size-4" />
        </a>
      )}
    </div>
  );
}

export function TrustStrip() {
  const items = [
    { icon: Truck, title: `Free delivery over ${formatPrice(FREE_SHIPPING_OVER)}`, text: "Tracked, plastic-free packaging" },
    { icon: Banknote, title: "Cash on delivery", text: "Pay when your books arrive" },
    { icon: RotateCcw, title: "Easy returns", text: "30 days, no questions" },
    { icon: BadgeCheck, title: "Authentic books", text: "New & verified first editions" },
  ];
  return (
    <section aria-label="Our promises" className="border-b bg-paper">
      <ul className="container-page grid grid-cols-2 gap-6 py-8 md:grid-cols-4">
        {items.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-start gap-3">
            <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <div><p className="text-sm font-semibold">{title}</p><p className="text-xs text-muted-foreground">{text}</p></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FeaturedBooks() {
  const [featured, setFeatured] = useState(() => books.filter((b) => b.isFeatured));
  const [active, setActive] = useState(() => Math.min(2, Math.max(0, books.filter((b) => b.isFeatured).length - 1)));
  const [loading, setLoading] = useState(true);
  const ref = useRef<HTMLElement>(null);
  useReveal(ref);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/books/home")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.featured?.length) {
          setFeatured(d.featured);
          setActive((a) => Math.min(a, d.featured.length - 1));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const go = (d: number) => {
    if (featured.length === 0) return;
    setActive((a) => (a + d + featured.length) % featured.length);
  };

  return (
    <section ref={ref} aria-labelledby="featured-title" className="section-y overflow-hidden">
      <div className="container-page">
        <SectionHead eyebrow="Staff favourites" title="Featured this season" action={{ label: "Shop all books", href: "/shop" }} />
        {loading ? (
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <ProductCardSkeleton key={i} />)}</div>
        ) : (
          <>
            <div className="relative mx-auto h-[500px] max-w-4xl sm:h-[540px]" data-reveal>
              <div
                className="absolute inset-0 transition-transform duration-200 ease-out motion-reduce:!transform-none"
                onPointerMove={(e) => {
                  if (e.pointerType !== "mouse") return;
                  const r = e.currentTarget.getBoundingClientRect();
                  const x = (e.clientX - r.left) / r.width - 0.5;
                  const y = (e.clientY - r.top) / r.height - 0.5;
                  e.currentTarget.style.transform = `perspective(1000px) translate(${x * 40}px, ${y * 24}px) rotateY(${x * 12}deg) rotateX(${-y * 8}deg)`;
                }}
                onPointerLeave={(e) => { e.currentTarget.style.transform = ""; }}
              >
              {featured.map((b, i) => {
                const off = i - active;
                const abs = Math.abs(off);
                return (
                  <div
                    key={b._id}
                    className="absolute left-1/2 top-0 w-[220px] transition-all duration-500 ease-out sm:w-[260px]"
                    style={{
                      transform: `translateX(calc(-50% + ${off * 62}%)) translateY(${abs * 22}px) rotate(${off * 6}deg) scale(${1 - abs * 0.08})`,
                      zIndex: 10 - abs,
                      opacity: abs > 2 ? 0 : 1,
                      pointerEvents: abs > 2 ? "none" : "auto",
                    }}
                    onClick={() => off !== 0 && setActive(i)}
                    aria-hidden={off !== 0}
                  >
                    <div className={cn("rounded-md bg-card p-3 transition-shadow", off === 0 && "shadow-paper")}>
                      {off === 0 ? <ProductCard book={b} /> : <BookCover book={b} className="cursor-pointer" />}
                    </div>
                  </div>
                );
              })}
            </div>
              </div>
            <div className="mt-4 flex items-center justify-center gap-3">
              <button onClick={() => go(-1)} className="grid size-11 place-items-center rounded-md border border-foreground/20 hover:bg-secondary" aria-label="Previous book"><ChevronLeft className="size-5" /></button>
              <p className="eyebrow w-20 text-center" aria-live="polite">{active + 1} / {featured.length}</p>
              <button onClick={() => go(1)} className="grid size-11 place-items-center rounded-md border border-foreground/20 hover:bg-secondary" aria-label="Next book"><ChevronRight className="size-5" /></button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export function Categories() {
  const ref = useRef<HTMLElement>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  useReveal(ref);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/books/home")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.categoryCounts) setCounts(d.categoryCounts);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return (
    <section ref={ref} aria-labelledby="cat-title" className="section-y border-y bg-paper">
      <div className="container-page">
        <SectionHead eyebrow="Browse by genre" title="Find your next shelf" action={{ label: "Browse all books", href: "/shop" }} />
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
          {categories.map((c, i) => (
            <li key={c.slug} data-reveal className={cn(i === 0 && "md:col-span-2 md:row-span-2")}>
              <a href={`/shop?cat=${encodeURIComponent(c.slug)}`} className="group relative flex h-full min-h-56 flex-col justify-between overflow-hidden rounded-md border bg-background p-5 transition hover:-translate-y-1 hover:shadow-paper">
                <div className={cn("relative mx-auto flex w-full items-end justify-center", i === 0 ? "h-60 md:h-80" : "h-32")} aria-hidden>
                  {(c.covers.length ? c.covers : c.tones.map((t) => ({ title: c.name, author: "", tone: t, coverImage: "" }))).slice(0, 3).map((cover, j) => (
                    <div key={j} className={cn("absolute transition-transform duration-500", i === 0 ? "w-28 md:w-36" : "w-16")}
                      style={{ transform: `translateX(${(j - 1) * 55}%) rotate(${(j - 1) * 8}deg)`, zIndex: j === 1 ? 2 : 1 }}>
                      <div className="transition-transform duration-500 group-hover:-translate-y-4 group-hover:scale-110 group-hover:drop-shadow-xl motion-reduce:!transform-none">
                        <BookCover book={cover} size="sm" className="[&>span:nth-child(n+2)]:hidden" />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-4">
                  <h3 className={cn("font-display leading-tight", i === 0 ? "text-3xl md:text-4xl" : "text-xl")}>{c.name}</h3>
                  <p className="text-xs text-muted-foreground">{counts[c.slug] ?? c.count} titles</p>
                  <p className="max-h-0 overflow-hidden text-sm italic text-primary opacity-0 transition-all duration-300 group-hover:max-h-10 group-hover:opacity-100 group-focus-visible:max-h-10 group-focus-visible:opacity-100">{c.note}</p>
                </div>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Bestsellers() {
  const [list, setList] = useState(() => books.filter((b) => b.isBestseller));
  const [sel, setSel] = useState(0);
  const { add } = useCart();
  const ref = useRef<HTMLElement>(null);
  useReveal(ref);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/books/home")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.bestsellers?.length) setList(d.bestsellers);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  const book = list[sel] ?? list[0];
  if (!book) return null;
  return (
    <section ref={ref} aria-labelledby="best-title" className="section-y">
      <div className="container-page">
        <SectionHead eyebrow="This month's top five" title="Pick a bestseller" />
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
          <ol className="divide-y border-y" data-reveal>
            {list.map((b, i) => (
              <li key={b._id}>
                <button onClick={() => setSel(i)} aria-pressed={sel === i}
                  className={cn("flex min-h-16 w-full items-baseline gap-5 py-4 text-left transition-colors", sel === i ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
                  <span className="font-display text-xl italic text-primary">0{i + 1}</span>
                  <span className="flex-1">
                    <span className="block font-display text-2xl md:text-3xl">{b.title}</span>
                    <span className="text-sm">{b.author}</span>
                  </span>
                  <span className="text-sm">{formatPrice(b.price + (getDefaultCartFormat(b._id) === "hardcover" ? HARDCOVER_EXTRA : 0))}</span>
                </button>
              </li>
            ))}
          </ol>
          <div key={book._id} className="grid items-center gap-8 rounded-md bg-paper-deep/60 p-6 animate-in fade-in slide-in-from-bottom-2 duration-500 sm:grid-cols-[220px_1fr] md:p-10">
            <BookCover book={book} size="lg" className="mx-auto w-48 sm:w-full" />
            <div>
              {book.rating > 0 && (
                <div className="flex items-center gap-1 text-gold" aria-label={`Rated ${book.rating} out of 5`}>
                  {[1, 2, 3, 4, 5].map((s) => <Star key={s} className={cn("size-4", s <= Math.round(book.rating) && "fill-current")} />)}
                  <span className="ml-2 text-xs text-muted-foreground">{book.rating}</span>
                </div>
              )}
              <h3 className="mt-3 font-display text-4xl leading-tight">{book.title}</h3>
              <p className="text-muted-foreground">by {book.author}</p>
              <p className="mt-5 leading-relaxed">{book.blurb}</p>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <span className="font-display text-3xl">{formatPrice(book.price + (getDefaultCartFormat(book._id) === "hardcover" ? HARDCOVER_EXTRA : 0))}</span>
                <Button size="lg" className="h-12" onClick={() => add(book._id)}>Add to cart</Button>
              </div>
              {book.stock < 6 && <p className="mt-3 text-sm text-primary">Only {book.stock} left in stock</p>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function NewArrivals() {
  const [list, setList] = useState(() => books.filter((b) => b.isNew));
  const grid = useRef<HTMLUListElement>(null);
  const ref = useRef<HTMLElement>(null);
  useReveal(ref);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/books/home")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.newArrivals?.length) setList(d.newArrivals);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    const g = grid.current;
    if (!g || prefersReducedMotion() || !window.matchMedia("(pointer: fine)").matches) return;
    const cards = Array.from(g.querySelectorAll<HTMLElement>("[data-prox]"));
    const move = (e: PointerEvent) => {
      cards.forEach((c) => {
        const r = c.getBoundingClientRect();
        const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        const s = 1 + Math.max(0, 1 - d / 380) * 0.06;
        c.style.transform = `scale(${s.toFixed(3)})`;
      });
    };
    const leave = () => cards.forEach((c) => (c.style.transform = ""));
    g.addEventListener("pointermove", move);
    g.addEventListener("pointerleave", leave);
    return () => { g.removeEventListener("pointermove", move); g.removeEventListener("pointerleave", leave); };
  }, []);
  return (
    <section ref={ref} id="new-arrivals" aria-labelledby="new-title" className="section-y border-t bg-paper">
      <div className="container-page">
        <SectionHead eyebrow="Fresh off the press" title="New arrivals" action={{ label: "See everything new", href: "/shop?sort=newest" }} />
        <ul ref={grid} className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-4">
          {list.map((b) => (
            <li key={b._id} data-reveal>
              <div data-prox className="transition-transform duration-300 ease-out"><ProductCard book={b} /></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Editorial() {
  const ref = useRef<HTMLElement>(null);
  useReveal(ref);
  return (
    <section ref={ref} aria-labelledby="story-title" className="section-y">
      <div className="container-page grid items-center gap-10 md:grid-cols-2 md:gap-16">
        <img src="/images/editorial-shop.jpg" alt="Warm lamplit interior of the bookshop with wooden shelves" loading="lazy" width={1280} height={960} className="aspect-[4/3] w-full rounded-md object-cover" data-reveal />
        <div>
          <p className="eyebrow mb-3" data-reveal>Our story</p>
          <h2 id="story-title" data-split className="text-4xl font-medium leading-tight md:text-5xl">A small shop with a long memory.</h2>
          <p className="mt-6 text-lg leading-relaxed text-muted-foreground" data-reveal>
            We opened with three hundred second-hand books and a borrowed till. Nearly four decades later we still read everything we sell, still write the shelf notes by hand, and still believe the right book can change an ordinary week.
          </p>
          <Button asChild variant="outline" size="lg" className="mt-8 h-12 border-foreground/30 bg-transparent" data-reveal>
            <a href="/shop">Find your next read <ArrowRight className="size-4" /></a>
          </Button>
        </div>
      </div>
    </section>
  );
}

export function Testimonials() {
  const ref = useRef<HTMLElement>(null);
  useReveal(ref);
  return (
    <section ref={ref} aria-labelledby="rev-title" className="section-y border-t bg-paper-deep/50">
      <div className="container-page">
        <SectionHead eyebrow="From the guestbook" title="Kind words from readers" />
        <ul className="grid gap-6 md:grid-cols-3">
          {testimonials.map((t, i) => (
            <li key={t.name} data-reveal>
              <figure className="ledger-lines relative h-full rounded-sm border bg-paper p-7 pt-8 shadow-paper">
                <span className="absolute left-10 top-0 h-full w-px bg-primary/25" aria-hidden />
                <p className="eyebrow pl-6">Entry Nº {String(118 + i * 7).padStart(4, "0")}</p>
                <div className="mt-3 flex gap-0.5 pl-6 text-gold" aria-label={`${t.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((s) => <Star key={s} className={cn("size-4", s <= t.rating && "fill-current")} />)}
                </div>
                <blockquote className="mt-4 pl-6 font-display text-xl italic leading-8">“{t.text}”</blockquote>
                <figcaption className="mt-5 pl-6 text-sm">— {t.name}, <span className="text-muted-foreground">{t.place}</span></figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Newsletter() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setErr("Please enter a valid email address."); return; }
    setErr(""); setDone(true);
  };
  return (
    <section aria-labelledby="news-title" className="section-y">
      <div className="container-page max-w-2xl text-center">
        <p className="eyebrow mb-3">The Sunday Letter</p>
        <h2 id="news-title" className="text-4xl font-medium md:text-5xl">One good book, every week.</h2>
        <p className="mt-4 text-muted-foreground">Staff picks, early access to signed editions, and nothing else. Unsubscribe anytime.</p>
        {done ? (
          <p role="status" className="mx-auto mt-8 inline-flex items-center gap-2 rounded-md bg-accent px-5 py-3 text-accent-foreground animate-in fade-in zoom-in-95">
            <Check className="size-4" /> You're on the list. Your first letter arrives Sunday.
          </p>
        ) : (
          <form onSubmit={submit} noValidate className="mx-auto mt-8 flex max-w-md flex-col gap-3 sm:flex-row">
            <label htmlFor="nl-email" className="sr-only">Email address</label>
            <Input id="nl-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" aria-invalid={!!err} aria-describedby={err ? "nl-err" : undefined} className="h-12 bg-paper" />
            <Button type="submit" size="lg" className="h-12">Subscribe</Button>
          </form>
        )}
        {err && <p id="nl-err" className="mt-2 text-sm text-destructive">{err}</p>}
      </div>
    </section>
  );
}

export function Footer() {
  const cols = [
    { title: "Shop", links: [["All books", "/shop"], ["New arrivals", "/shop?sort=newest"], ["Bestsellers", "/shop?sort=bestselling"]] },
    { title: "Your order", links: [["Your cart", "/cart"], ["Checkout", "/checkout"]] },
  ];
  return (
    <footer className="relative mt-6">
      <div className="torn-edge h-6 w-full bg-ink" aria-hidden />
      <div className="bg-ink text-paper">
        <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(2,1fr)]">
          <div>
            <p className="font-display text-3xl">Hearth <em className="text-gold">&</em> Quill</p>
            <address className="mt-4 text-sm not-italic leading-relaxed text-paper/70">
              14 Lantern Row, Old Town<br />hello@hearthandquill.com<br />+1 (555) 014-1987
            </address>
          </div>
          {cols.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <p className="eyebrow mb-4 text-paper/60">{c.title}</p>
              <ul className="space-y-1">
                {c.links.map(([l, h]) => <li key={h}><a href={h} className="inline-block py-1.5 text-sm text-paper/85 hover:text-paper hover:underline">{l}</a></li>)}
              </ul>
            </nav>
          ))}
        </div>
        <div className="container-page flex flex-col items-center justify-between gap-4 border-t border-paper/15 py-6 text-xs text-paper/60 sm:flex-row">
          <p>© {new Date().getFullYear()} Hearth & Quill Booksellers</p>
          <ul className="flex flex-wrap gap-2" aria-label="Accepted payments">
            {["Cash on Delivery"].map((p) => (
              <li key={p} className="rounded-sm border border-paper/25 px-2 py-1 font-semibold tracking-wide text-paper/80">{p}</li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
