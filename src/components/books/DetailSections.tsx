"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheck, Star, ThumbsUp } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { BookCover } from "@/components/home/BookCover";
import { formatPrice, FREE_SHIPPING_OVER } from "@/components/home/data";
import { useReveal } from "@/components/home/motion";
import { cn } from "@/lib/utils";
import { getCatalog, type ShopBook } from "./catalog";
import { Stars } from "./ShopCard";
import type { BookDetail, Review } from "./detail";

function Synopsis({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="max-w-prose">
      <p className={cn("leading-relaxed", !open && "line-clamp-4")}>{text}</p>
      <button className="mt-2 h-11 text-sm font-medium underline underline-offset-4" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Read less" : "Read more"}</button>
    </div>
  );
}

function DetailsTable({ d, isbn }: { d: BookDetail; isbn: string }) {
  const rows = ([["ISBN", isbn], ["Publisher", d.details.publisher], ["Language", d.details.language],
    ["Pages", d.details.pages ? String(d.details.pages) : ""], ["First published", d.details.year ? String(d.details.year) : ""]] as [string, string][]).filter(([, v]) => v);
  return <dl className="grid max-w-lg grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm">{rows.map(([k, v]) => <Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></Fragment>)}</dl>;
}

const Shipping = () => (
  <div className="max-w-prose space-y-2 text-sm leading-relaxed">
    <p>Orders over {formatPrice(FREE_SHIPPING_OVER)} ship free. Everything is dispatched within 24 hours, wrapped in recycled paper.</p>
    <p>Changed your mind? Return any unread book within 30 days for a full refund.</p>
    <p>Delivery and return details are confirmed before you place an order.</p>
  </div>
);

export function InfoTabs({ d }: { d: BookDetail }) {
  const isbn = d.formats[0]?.isbn ?? "";
  const items = [
    { k: "description", t: "Description", c: <Synopsis text={d.synopsis} /> },
    { k: "details", t: "Details", c: <DetailsTable d={d} isbn={isbn} /> },
    { k: "shipping", t: "Shipping & returns", c: <Shipping /> },
  ];
  return (
    <section className="container-page py-12" aria-label="Book information">
      <Tabs defaultValue="description" className="hidden md:block">
        <TabsList className="h-12 bg-secondary">{items.map((i) => <TabsTrigger key={i.k} value={i.k} className="h-10 px-5">{i.t}</TabsTrigger>)}</TabsList>
        {items.map((i) => <TabsContent key={i.k} value={i.k} className="pt-6">{i.c}</TabsContent>)}
      </Tabs>
      <Accordion type="single" collapsible defaultValue="description" className="md:hidden">
        {items.map((i) => <AccordionItem key={i.k} value={i.k}><AccordionTrigger className="min-h-11 font-display text-xl">{i.t}</AccordionTrigger><AccordionContent>{i.c}</AccordionContent></AccordionItem>)}
      </Accordion>
    </section>
  );
}

export function AboutAuthor({ d }: { d: BookDetail }) {
  const ref = useRef<HTMLElement>(null);
  useReveal(ref);
  const initials = d.author.name.split(" ").map((w) => w[0]).slice(0, 2).join("");
  return (
    <section ref={ref} className="border-y bg-paper-deep/40 paper-grain">
      <div className="container-page flex flex-col gap-6 py-14 md:flex-row md:items-center">
        <div data-reveal className="grid size-24 shrink-0 place-items-center rounded-full bg-ink font-display text-3xl text-paper" aria-hidden>{initials}</div>
        <div data-reveal>
          <p className="eyebrow">About the author</p>
          <h2 className="mt-1 font-display text-3xl">{d.author.name}</h2>
          {d.author.bio && <p className="mt-2 max-w-prose text-muted-foreground">{d.author.bio}</p>}
          <a href={`/shop?q=${encodeURIComponent(d.author.name)}`} className="mt-3 inline-flex h-11 items-center text-sm font-medium underline underline-offset-4">More by this author</a>
        </div>
      </div>
    </section>
  );
}

const PER_PAGE = 4;
export function Reviews({ d }: { d: BookDetail }) {
  const [sort, setSort] = useState<"newest" | "highest" | "lowest">("newest");
  const [page, setPage] = useState(1);
  const [helped, setHelped] = useState<Set<string>>(() => new Set());
  const r = d.reviews;
  const avg = r.length ? r.reduce((s, x) => s + x.rating, 0) / r.length : 0;
  const sorted = useMemo(() => [...r].sort((a, b) => sort === "newest" ? b.date.localeCompare(a.date) : sort === "highest" ? b.rating - a.rating : a.rating - b.rating), [r, sort]);
  const pages = Math.max(1, Math.ceil(r.length / PER_PAGE));
  const shown = sorted.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <section id="reviews" className="container-page scroll-mt-24 py-14" aria-labelledby="reviews-h">
      <h2 id="reviews-h" className="font-display text-4xl">Reader reviews</h2>
      <div className="mt-8 grid gap-10 md:grid-cols-[18rem_1fr]">
        <div>
          {r.length ? <>
            <p className="font-display text-6xl">{avg.toFixed(1)}</p>
            <Stars rating={avg} />
            <p className="mt-1 text-sm text-muted-foreground">Based on {r.length} reviews</p>
            <ul className="mt-5 space-y-2">
              {[5, 4, 3, 2, 1].map((s) => {
                const c = r.filter((x) => x.rating === s).length;
                return (
                  <li key={s} className="flex items-center gap-3 text-sm">
                    <span className="w-8">{s}<Star className="ml-0.5 inline size-3 fill-gold text-gold" aria-hidden /></span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${c} ${s}-star reviews`}><div className="h-full bg-gold" style={{ width: `${(c / r.length) * 100}%` }} /></div>
                    <span className="w-6 text-right text-muted-foreground">{c}</span>
                  </li>
                );
              })}
            </ul>
          </> : <p className="text-muted-foreground">No reviews yet. Be the first to share what you thought.</p>}
          <div className="mt-6 rounded-md border bg-card p-4 text-sm">
            <p className="font-medium">Write a review</p>
            <p className="mt-1 text-muted-foreground">Reviews are open to verified buyers. Sign in with the account you ordered with.</p>
            <Button variant="outline" className="mt-3 h-11 w-full" disabled>Sign in to review</Button>
          </div>
        </div>
        {r.length > 0 && (
          <div>
            <div className="flex items-center justify-end gap-2">
              <label htmlFor="rsort" className="text-sm text-muted-foreground">Sort</label>
              <Select value={sort} onValueChange={(v) => { setSort(v as typeof sort); setPage(1); }}>
                <SelectTrigger id="rsort" className="h-11 w-40"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="newest">Newest</SelectItem><SelectItem value="highest">Highest rated</SelectItem><SelectItem value="lowest">Lowest rated</SelectItem></SelectContent>
              </Select>
            </div>
            <ul className="mt-4 divide-y">
              {shown.map((x: Review) => (
                <li key={x.id} className="py-5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-medium">{x.name}</span>
                    {x.verified && <span className="inline-flex items-center gap-1 text-xs text-accent"><BadgeCheck className="size-3.5" />Verified buyer</span>}
                    <time className="text-xs text-muted-foreground" dateTime={x.date}>{new Date(x.date).toLocaleDateString("en-GB", { dateStyle: "medium" })}</time>
                  </div>
                  <div className="mt-1"><Stars rating={x.rating} /></div>
                  <p className="mt-2 max-w-prose leading-relaxed">{x.text}</p>
                  <button className="mt-2 inline-flex h-11 items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground" aria-pressed={helped.has(x.id)}
                    onClick={() => setHelped((h) => { const n = new Set(h); if (n.has(x.id)) n.delete(x.id); else n.add(x.id); return n; })}>
                    <ThumbsUp className={cn("size-3.5", helped.has(x.id) && "fill-current")} /> Helpful ({x.helpful + (helped.has(x.id) ? 1 : 0)})
                  </button>
                </li>
              ))}
            </ul>
            {pages > 1 && (
              <nav aria-label="Review pages" className="mt-4 flex gap-2">
                {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                  <button key={p} aria-current={p === page ? "page" : undefined} onClick={() => setPage(p)}
                    className={cn("size-11 rounded-md border text-sm", p === page && "border-primary bg-primary text-primary-foreground")}>{p}</button>
                ))}
              </nav>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function MiniCard({ b }: { b: ShopBook }) {
  return (
    <a href={`/shop/${b.slug}`} className="group block w-[calc(50%-0.5rem)] shrink-0 snap-start md:w-[calc(25%-0.75rem)]">
      <BookCover book={b} size="sm" className="transition-transform duration-300 group-hover:-translate-y-1 group-hover:shadow-paper" />
      <h3 className="mt-3 line-clamp-2 font-display text-lg leading-tight">{b.title}</h3>
      <p className="truncate text-sm text-muted-foreground">{b.author}</p>
      <p className="text-sm font-medium">{formatPrice(b.price)}</p>
    </a>
  );
}

function Strip({ title, items, moreHref }: { title: string; items: ShopBook[]; moreHref?: string }) {
  return (
    <section className="container-page py-12" aria-label={title}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-3xl">{title}</h2>
        {moreHref && (
          <a href={moreHref} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
            See more →
          </a>
        )}
      </div>
      <div className="mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 [scrollbar-width:thin]">{items.map((b) => <MiniCard key={b._id} b={b} />)}</div>
    </section>
  );
}

export const Related = ({ d }: { d: BookDetail }) =>
  d.related.length ? <Strip title="More like this" items={d.related} moreHref={`/shop?cat=${encodeURIComponent(d.book.category)}`} /> : null;

const KEY = "hq-recently-viewed";
export function RecentlyViewed({ current }: { current: string }) {
  const [items, setItems] = useState<ShopBook[]>([]);
  useEffect(() => {
    let ids: string[] = [];
    try { ids = JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { /* ignore */ }
    const all = getCatalog();
    setItems(ids.filter((s) => s !== current).map((s) => all.find((b) => b.slug === s)).filter((b): b is ShopBook => !!b).slice(0, 8));
    localStorage.setItem(KEY, JSON.stringify([current, ...ids.filter((s) => s !== current)].slice(0, 12)));
  }, [current]);
  return items.length ? <Strip title="Recently viewed" items={items} /> : null;
}
