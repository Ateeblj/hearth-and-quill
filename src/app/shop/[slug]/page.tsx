"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Sections";
import { ProductCard } from "@/components/home/ProductCard";
import { books } from "@/components/home/data";
import { ReviewForm } from "@/components/books/Reviewing";
import { Gallery } from "@/components/books/Gallery";
import { PurchasePanel } from "@/components/books/PurchasePanel";
import {
  AboutAuthor,
  InfoTabs,
  RecentlyViewed,
  Related,
  Reviews,
} from "@/components/books/DetailSections";
import { getBookDetail } from "@/components/books/detail.functions";
import { buildDetail } from "@/components/books/detail";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <main id="main">{children}</main>
      <Footer />
    </>
  );
}

export default function BookPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [d, setD] = useState<Awaited<ReturnType<typeof getBookDetail>> | null | undefined>(
    undefined,
  );

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    let cancelled = false;
    // Instant client-side detail from local catalogue (no network wait).
    const local = buildDetail(String(slug));
    setD(local ?? undefined);

    // Optionally refresh with live Mongo stock/price in the background.
    (async () => {
      try {
        const res = await getBookDetail({ data: { slug: String(slug) } });
        if (!cancelled) setD(res ?? local ?? null);
      } catch {
        if (!cancelled) { if (local) setD(local); else setFailed(true); }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (failed) {
    return (
      <Shell>
        <div className="container-page py-16 text-center">
          <p>We couldn&apos;t load this book. Check your connection.</p>
          <Button className="mt-4" onClick={() => window.location.reload()}>Retry</Button>
        </div>
      </Shell>
    );
  }

  if (d === undefined) {
    return (
      <Shell>
        <div className="container-page grid animate-pulse gap-10 py-12 md:grid-cols-2" aria-label="Loading book">
          <div className="mx-auto aspect-[2/3] w-full max-w-md rounded-sm bg-muted" />
          <div className="space-y-4">
            <div className="h-4 w-24 rounded bg-muted" />
            <div className="h-12 w-3/4 rounded bg-muted" />
            <div className="h-5 w-1/3 rounded bg-muted" />
            <div className="h-10 w-28 rounded bg-muted" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-16 rounded bg-muted" />
              <div className="h-16 rounded bg-muted" />
            </div>
            <div className="h-12 rounded bg-muted" />
          </div>
        </div>
      </Shell>
    );
  }

  if (!d) {
    return (
      <Shell>
        <div className="container-page py-16 text-center">
          <p className="eyebrow">404</p>
          <h1 className="mt-2 font-display text-5xl">We couldn&apos;t find that book</h1>
          <p className="mt-3 text-muted-foreground">
            It may have gone out of print, or the link has a typo. Try a search instead.
          </p>
          <form action="/shop" className="mx-auto mt-6 flex max-w-md gap-2">
            <label htmlFor="nf-q" className="sr-only">
              Search books
            </label>
            <Input id="nf-q" name="q" placeholder="Title or author" className="h-11" />
            <Button type="submit" className="h-11">
              <Search className="size-4" /> Search
            </Button>
          </form>
          <h2 className="mt-14 font-display text-3xl">You might like</h2>
          <div className="mt-6 grid grid-cols-2 gap-6 text-left md:grid-cols-4">
            {books.slice(0, 4).map((b) => (
              <ProductCard key={b._id} book={b} />
            ))}
          </div>
        </div>
      </Shell>
    );
  }

  const catHref = `/shop?cat=${encodeURIComponent(d.book.category)}`;

  return (
    <Shell>
      <nav aria-label="Breadcrumb" className="container-page pt-6 text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <a href="/" className="hover:text-foreground">
              Home
            </a>
          </li>
          <li aria-hidden>/</li>
          <li>
            <a href="/shop" className="hover:text-foreground">
              Shop
            </a>
          </li>
          <li aria-hidden>/</li>
          <li>
            <a href={catHref} className="hover:text-foreground">
              {d.categoryName}
            </a>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="max-w-[16rem] truncate text-foreground">
            {d.book.title}
          </li>
        </ol>
      </nav>
      <section className="container-page grid gap-10 py-8 md:grid-cols-2 md:gap-14 md:py-12">
        <Gallery d={d} />
        <PurchasePanel key={d.book._id} d={d} />
      </section>
      <InfoTabs d={d} />
      <AboutAuthor d={d} />
      <Reviews d={d} />
      <ReviewForm key={d.book.slug} slug={d.book.slug} title={d.book.title} />
      <Related d={d} />
      <RecentlyViewed current={d.book.slug} />
    </Shell>
  );
}
