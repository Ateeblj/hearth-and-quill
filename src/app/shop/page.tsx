"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, List, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Sections";
import { PRICE_MAX, SORTS, type ShopBook, type ShopFilters, type SortKey } from "@/components/books/catalog";
import { FilterPanel } from "@/components/books/Filters";
import { QuickView } from "@/components/books/QuickView";
import { ShopCard, ShopCardSkeleton } from "@/components/books/ShopCard";
import { getShopBooks } from "@/components/books/shop.functions";

function ShopInner() {
  const router = useRouter();
  const sp = useSearchParams();

  const filters: ShopFilters = useMemo(
    () => ({
      q: sp.get("q") || "",
      sort: ((sp.get("sort") || "featured") as SortKey),
      page: Number(sp.get("page") || 1) || 1,
      cat: sp.getAll("cat"),
      lang: sp.getAll("lang"),
      avail: sp.getAll("avail"),
      format: sp.getAll("format"),
      rating: Number(sp.get("rating") || 0) || 0,
      min: Number(sp.get("min") || 0) || 0,
      max: Number(sp.get("max") || PRICE_MAX) || PRICE_MAX,
    }),
    [sp],
  );

  const [loading, setLoading] = useState(true);
  const [books, setBooks] = useState<ShopBook[]>([]);
  const [total, setTotal] = useState(0);
  const [countsMap, setCountsMap] = useState<Map<string, number>>(new Map());
  const [query, setQuery] = useState(filters.q);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [quick, setQuick] = useState<ShopBook | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getShopBooks({ data: filters });
      setBooks((res as any).books || (res as any).items || []);
      setTotal((res as any).total ?? 0);
      const c = (res as any).counts || {};
      setCountsMap(new Map(Object.entries(c).map(([k, v]) => [k, Number(v)])));
    } catch (e) {
      console.error(e);
      setBooks([]);
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(filters)]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => setQuery(filters.q), [filters.q]);

  function patch(p: Partial<ShopFilters>) {
    const next = { ...filters, ...p };
    const params = new URLSearchParams();
    if (next.q) params.set("q", next.q);
    if (next.sort && next.sort !== "featured") params.set("sort", next.sort);
    if (next.page > 1) params.set("page", String(next.page));
    next.cat.forEach((c) => params.append("cat", c));
    next.lang.forEach((c) => params.append("lang", c));
    next.avail.forEach((c) => params.append("avail", c));
    next.format.forEach((c) => params.append("format", c));
    if (next.rating) params.set("rating", String(next.rating));
    if (next.min) params.set("min", String(next.min));
    if (next.max !== PRICE_MAX) params.set("max", String(next.max));
    router.push(`/shop?${params.toString()}`);
  }

  const totalPages = Math.max(1, Math.ceil(total / 24));

  return (
    <>
      <Navbar />
      <main className="container-page py-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-display text-4xl font-semibold">Shop</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {loading ? "Loading…" : `${total} titles`}
            </p>
          </div>
          <form
            className="flex w-full max-w-md gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              patch({ q: query, page: 1 });
            }}
          >
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title or author"
                className="pl-9"
              />
            </div>
            <Button type="submit">Search</Button>
          </form>
        </div>

        <div className="mt-8 flex gap-8">
          <aside className="hidden w-60 shrink-0 lg:block">
            <FilterPanel f={filters} patch={patch} counts={countsMap} onClear={() => patch({ cat: [], lang: [], avail: [], format: [], rating: 0, min: 0, max: PRICE_MAX, page: 1 })} />
          </aside>

          <div className="min-w-0 flex-1">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 lg:hidden">
                <Drawer>
                  <DrawerTrigger asChild>
                    <Button variant="outline" size="sm">
                      <SlidersHorizontal className="mr-2 size-4" /> Filters
                    </Button>
                  </DrawerTrigger>
                  <DrawerContent className="max-h-[85vh] p-4">
                    <DrawerTitle>Filters</DrawerTitle>
                    <div className="mt-4 overflow-y-auto pb-8">
                      <FilterPanel f={filters} patch={patch} counts={countsMap} onClear={() => patch({ cat: [], lang: [], avail: [], format: [], rating: 0, min: 0, max: PRICE_MAX, page: 1 })} />
                    </div>
                  </DrawerContent>
                </Drawer>
              </div>
              <div className="flex items-center gap-2 lg:ml-auto">
                <Select value={filters.sort} onValueChange={(v) => patch({ sort: v as SortKey, page: 1 })}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Sort" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(SORTS).map(([k, label]) => (
                      <SelectItem key={k} value={k}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="hidden items-center rounded-md border sm:flex">
                  <Button type="button" variant={view === "grid" ? "secondary" : "ghost"} size="icon" onClick={() => setView("grid")} aria-label="Grid view">
                    <LayoutGrid className="size-4" />
                  </Button>
                  <Button type="button" variant={view === "list" ? "secondary" : "ghost"} size="icon" onClick={() => setView("list")} aria-label="List view">
                    <List className="size-4" />
                  </Button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <ShopCardSkeleton key={i} view="grid" />
                ))}
              </div>
            ) : books.length === 0 ? (
              <div className="rounded-xl border border-dashed py-16 text-center text-muted-foreground">
                No books match your filters.
              </div>
            ) : (
              <ul className={cn("grid gap-4", view === "grid" ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-4" : "grid-cols-1")}>
                {books.map((b) => (
                  <li key={b._id || b.slug}>
                    <ShopCard book={b} view={view} onQuickView={setQuick} />
                  </li>
                ))}
              </ul>
            )}

            {totalPages > 1 && (
              <div className="mt-10 flex justify-center gap-2">
                <Button variant="outline" disabled={filters.page <= 1} onClick={() => patch({ page: filters.page - 1 })}>
                  Previous
                </Button>
                <span className="flex items-center px-3 text-sm text-muted-foreground">
                  Page {filters.page} of {totalPages}
                </span>
                <Button variant="outline" disabled={filters.page >= totalPages} onClick={() => patch({ page: filters.page + 1 })}>
                  Next
                </Button>
              </div>
            )}
          </div>
        </div>
      </main>
      <Footer />
      <QuickView book={quick} onClose={() => setQuick(null)} />
    </>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center">Loading shop…</div>}>
      <ShopInner />
    </Suspense>
  );
}
