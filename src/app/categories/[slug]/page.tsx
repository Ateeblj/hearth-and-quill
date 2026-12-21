"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight, LayoutGrid, List, SlidersHorizontal } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  CATEGORIES,
  PAGE_SIZE,
  getBooks,
  getCategoryBySlug,
} from "@/lib/bookstore-data";
import { BookCard } from "@/components/shared/BookCard";
import { CategoryTile } from "@/components/categories/CategoryTile";
import { DEFAULT_FILTERS, FilterControls, type FilterState } from "@/components/shared/FilterControls";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Sections";

type SortOption = "featured" | "newest" | "price-asc" | "price-desc" | "title-asc";

export default function CategoryLandingPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const category = getCategoryBySlug(slug);
  const [sub, setSub] = useState<string>("All");
  const [sort, setSort] = useState<SortOption>("featured");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);

  const allCategoryBooks = useMemo(
    () => (category ? getBooks().filter((b) => b.category === category.slug) : []),
    [category],
  );

  const editorsPicks = useMemo(() => {
    const picks = allCategoryBooks.filter((b) => b.isEditorPick);
    return (picks.length >= 4 ? picks : allCategoryBooks).slice(0, 4);
  }, [allCategoryBooks]);

  const filtered = useMemo(() => {
    let list = allCategoryBooks.filter((b) => {
      if (sub !== "All" && b.subcategory !== sub) return false;
      if (filters.formats.length && !b.formats.some((f) => filters.formats.includes(f))) return false;
      if (filters.languages.length && !filters.languages.includes(b.language)) return false;
      if (filters.availability.length && !filters.availability.includes(b.availability)) return false;
      if (filters.minRating > 0 && b.rating < filters.minRating) return false;
      if (b.price > filters.maxPrice) return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sort === "newest") return b.createdAt.localeCompare(a.createdAt);
      if (sort === "price-asc") return a.price - b.price;
      if (sort === "price-desc") return b.price - a.price;
      if (sort === "title-asc") return a.title.localeCompare(b.title);
      return Number(!!b.isEditorPick) - Number(!!a.isEditorPick) || b.rating - a.rating;
    });
    return list;
  }, [allCategoryBooks, sub, filters, sort]);

  if (!category) {
    return (
      <>
        <Navbar />
        <div className="container-page py-12">
          <div className="mx-auto max-w-xl text-center">
            <p className="eyebrow">Shelf not found</p>
            <h1 className="mt-2 font-display text-4xl text-foreground">We couldn&apos;t find that genre</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              The category &ldquo;{slug}&rdquo; doesn&apos;t exist on our shelves. Browse all our genres below.
            </p>
          </div>
          <div className="mt-10 grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-4">
            {CATEGORIES.map((c) => (
              <CategoryTile key={c.slug} category={c} />
            ))}
          </div>
        </div>
        <Footer />
      </>
    );
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const related = CATEGORIES.filter((c) => category.relatedSlugs.includes(c.slug));

  return (
    <>
      <Navbar />
      <div className="container-page py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <Link href="/categories" className="hover:text-foreground">Categories</Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <span className="text-foreground">{category.name}</span>
      </nav>

      <header className="max-w-2xl">
        <p className="eyebrow">{category.count.toLocaleString()} books on this shelf</p>
        <h1 className="mt-2 font-display text-4xl font-medium text-foreground sm:text-5xl">
          {category.name}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">{category.description}</p>
      </header>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Subcategories">
        {["All", ...category.subcategories].map((chip) => (
          <button
            key={chip}
            type="button"
            role="tab"
            aria-selected={sub === chip}
            onClick={() => {
              setSub(chip);
              setPage(1);
            }}
            className={`h-11 shrink-0 rounded-md border px-4 text-sm transition ${
              sub === chip
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-paper text-foreground hover:bg-secondary"
            }`}
          >
            {chip}
          </button>
        ))}
      </div>

      <section aria-labelledby="editors-picks-heading" className="mt-10 border-t border-border pt-8">
        <p className="eyebrow">Curated by our booksellers</p>
        <h2 id="editors-picks-heading" className="mt-1 font-display text-3xl text-foreground">
          Editor&apos;s picks
        </h2>
        <div className="mt-6 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {editorsPicks.map((book) => (
            <BookCard key={book._id} book={book} />
          ))}
        </div>
      </section>

      <section aria-label="All books in category" className="mt-14 border-t border-border pt-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Sheet>
              <SheetTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-11 items-center gap-2 rounded-md border border-border bg-paper px-3.5 text-sm lg:hidden"
                >
                  <SlidersHorizontal className="size-4" />
                  Filters
                </button>
              </SheetTrigger>
              <SheetContent side="left" className="overflow-y-auto bg-background">
                <SheetTitle className="font-display text-2xl">Filter {category.name}</SheetTitle>
                <div className="mt-6">
                  <FilterControls
                    value={filters}
                    onChange={(next) => {
                      setFilters(next);
                      setPage(1);
                    }}
                    onReset={() => setFilters(DEFAULT_FILTERS)}
                  />
                </div>
              </SheetContent>
            </Sheet>
            <p className="text-sm text-muted-foreground">
              Showing <strong className="font-medium text-foreground">{filtered.length}</strong>{" "}
              {filtered.length === 1 ? "title" : "titles"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="cat-sort">Sort books</label>
            <select
              id="cat-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOption)}
              className="h-11 rounded-md border border-border bg-paper px-3 text-sm text-foreground"
            >
              <option value="featured">Sort: Featured</option>
              <option value="newest">Sort: Newest</option>
              <option value="price-asc">Price: Low to high</option>
              <option value="price-desc">Price: High to low</option>
              <option value="title-asc">Title: A–Z</option>
            </select>
            <div className="inline-flex rounded-md border border-border bg-paper p-0.5">
              <button
                type="button"
                onClick={() => setView("grid")}
                aria-label="Grid view"
                aria-pressed={view === "grid"}
                className={`grid size-10 place-items-center rounded-sm ${view === "grid" ? "bg-secondary text-foreground" : "text-muted-foreground"}`}
              >
                <LayoutGrid className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setView("list")}
                aria-label="List view"
                aria-pressed={view === "list"}
                className={`grid size-10 place-items-center rounded-sm ${view === "list" ? "bg-secondary text-foreground" : "text-muted-foreground"}`}
              >
                <List className="size-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr]">
          <aside className="hidden lg:block">
            <FilterControls
              value={filters}
              onChange={(next) => {
                setFilters(next);
                setPage(1);
              }}
              onReset={() => setFilters(DEFAULT_FILTERS)}
            />
          </aside>

          <div>
            {pageItems.length > 0 ? (
              <div
                className={
                  view === "list"
                    ? "flex flex-col gap-4"
                    : "grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6"
                }
              >
                {pageItems.map((book) => (
                  <BookCard key={book._id} book={book} view={view} />
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-paper p-10 text-center">
                <p className="font-display text-2xl">No books match those filters</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try widening your price range or clearing a filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFilters(DEFAULT_FILTERS);
                    setSub("All");
                  }}
                  className="mt-4 inline-flex h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
                >
                  Reset filters
                </button>
              </div>
            )}

            {totalPages > 1 && (
              <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-2">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPage(p)}
                    aria-current={p === safePage ? "page" : undefined}
                    className={`grid size-11 place-items-center rounded-md border text-sm ${
                      p === safePage
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-paper hover:bg-secondary"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </nav>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="related-heading" className="mt-16 border-t border-border pt-10">
        <p className="eyebrow">Keep wandering</p>
        <h2 id="related-heading" className="mt-1 font-display text-3xl text-foreground">
          Related categories
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
          {related.map((cat) => (
            <Link
              key={cat.slug}
              href={`/categories/${cat.slug}`}
              className="rounded-lg border border-border bg-card p-5 transition-shadow hover:shadow-paper"
            >
              <p className="eyebrow">{cat.count} books</p>
              <h3 className="mt-1 font-display text-2xl text-foreground">{cat.name}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{cat.tagline}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-14 rounded-lg border border-border bg-paper p-6 sm:p-8">
        <h2 className="font-display text-2xl text-foreground">About our {category.name} shelf</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {category.seoIntro}
        </p>
      </section>
    </div>
    <Footer />
    </>
  );
}