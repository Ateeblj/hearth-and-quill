"use client";

import Link from "next/link";
import { ChevronRight, Mail } from "lucide-react";
import { toast } from "sonner";
import { CATEGORIES, getBooks } from "@/lib/bookstore-data";
import { CategoryTile } from "./CategoryTile";
import { BookCard } from "@/components/shared/BookCard";

export function CategoriesIndexView() {
  const popularBooks = getBooks()
    .filter((b) => b.isPopular)
    .slice(0, 4);

  const orderedCategories = [...CATEGORIES].sort((a, b) => a.order - b.order);

  return (
    <div className="container-page py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Home
        </Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <span className="text-foreground">Categories</span>
      </nav>

      <header className="max-w-2xl">
        <p className="eyebrow">The Reading Room</p>
        <h1 className="mt-2 font-display text-4xl font-medium tracking-tight text-foreground sm:text-5xl">
          Browse by Genre
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Eight curated shelves arranged the way our booksellers actually shelve them — by mood, craft and curiosity.
        </p>
      </header>

      <section aria-label="All categories" className="mt-10 grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-4">
        {orderedCategories.map((category) => (
          <CategoryTile key={category.slug} category={category} />
        ))}
      </section>

      <section aria-labelledby="popular-heading" className="mt-16 border-t border-border pt-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">On the front table</p>
            <h2 id="popular-heading" className="mt-1 font-display text-3xl text-foreground">
              Popular right now
            </h2>
          </div>
          <Link
            href="/search"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Search all titles
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {popularBooks.map((book) => (
            <BookCard key={book._id} book={book} />
          ))}
        </div>
      </section>

      <section className="mt-16 flex flex-col items-start justify-between gap-4 rounded-lg border border-border bg-paper p-6 sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="font-display text-2xl text-foreground sm:text-3xl">
            Can&apos;t find your genre?
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Tell our booksellers what you&apos;re looking for — we source out-of-print and small-press editions weekly.
          </p>
        </div>
        <Link
          href="/contact"
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
        >
          <Mail className="size-4" />
          Contact us
        </Link>
      </section>
    </div>
  );
}