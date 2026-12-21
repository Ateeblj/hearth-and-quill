"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Heart, Share2, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { formatPrice, getBooks } from "@/lib/bookstore-data";
import { BookCard } from "@/components/shared/BookCard";
import { BookCover } from "@/components/shared/BookCover";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Sections";
import { useCart } from "@/components/home/cart";
import { Button } from "@/components/ui/button";

type WishlistSort = "recent" | "price-asc" | "title";

export default function WishlistPage() {
  const allBooks = useMemo(() => getBooks(), []);
  const [sort, setSort] = useState<WishlistSort>("recent");
  const [isPublic, setIsPublic] = useState(false);
  const cart = useCart();

  const items = useMemo(() => {
    const ids = Array.from(cart.wishlist);
    const joined = ids
      .map((bookId) => {
        const book = allBooks.find((b) => b._id === bookId || b.slug === bookId);
        return book ? { entry: { bookId, savedAt: new Date().toISOString() }, book } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return [...joined].sort((a, b) => {
      if (sort === "price-asc") return a.book.price - b.book.price;
      if (sort === "title") return a.book.title.localeCompare(b.book.title);
      return 0;
    });
  }, [cart.wishlist, allBooks, sort]);

  const suggestions = useMemo(() => {
    return allBooks.filter((b) => !cart.wishlist.has(b._id)).slice(0, 4);
  }, [allBooks, cart.wishlist]);

  function removeItem(entry: { bookId: string }, title: string) {
    cart.toggleWish(entry.bookId);
    toast.success(`Removed "${title}" from wishlist`, {
      action: {
        label: "Undo",
        onClick: () => cart.toggleWish(entry.bookId),
      },
    });
  }

  function shareList() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    toast(isPublic ? "Public reading list link copied" : "Link copied (switch to Public to share with others)");
  }

  return (
    <>
      <Navbar />
      <main className="container-page py-8 sm:py-12">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link href="/" className="hover:text-foreground">
            Home
          </Link>
          <ChevronRight className="size-3.5" aria-hidden />
          <span className="text-foreground">Reading List</span>
        </nav>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow flex items-center gap-2">
              <Heart className="size-3.5" /> Reading list
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">Your wishlist</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {items.length === 0
                ? "No books saved yet."
                : `${items.length} book${items.length === 1 ? "" : "s"} saved`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as WishlistSort)}
              className="rounded-md border bg-background px-3 py-2 text-sm"
              aria-label="Sort wishlist"
            >
              <option value="recent">Recently saved</option>
              <option value="price-asc">Price: low to high</option>
              <option value="title">Title A–Z</option>
            </select>
            <Button type="button" variant="outline" size="sm" onClick={shareList}>
              <Share2 className="mr-2 size-4" /> Share
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsPublic((v) => !v)}
            >
              {isPublic ? "Public" : "Private"}
            </Button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="mt-12 rounded-xl border border-dashed py-16 text-center">
            <Heart className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-4 text-muted-foreground">Your reading list is empty.</p>
            <Button asChild className="mt-6">
              <Link href="/shop">Browse the shop</Link>
            </Button>
          </div>
        ) : (
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map(({ entry, book }) => (
              <li key={entry.bookId} className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm">
                <Link href={`/shop/${book.slug}`} className="block">
                  <BookCover book={book as any} size="sm" className="w-full" />
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <Link href={`/shop/${book.slug}`} className="font-semibold hover:text-primary">
                    {book.title}
                  </Link>
                  <p className="text-sm text-muted-foreground">{book.author}</p>
                  <p className="mt-2 font-medium">{formatPrice(book.price)}</p>
                  <div className="mt-auto flex gap-2 pt-4">
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        try {
                          (cart as any).add?.(book._id);
                          toast.success(`Added “${book.title}” to cart`);
                        } catch {
                          toast.error("Could not add to cart");
                        }
                      }}
                    >
                      <ShoppingBag className="mr-2 size-4" /> Add to cart
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => removeItem(entry, book.title)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {suggestions.length > 0 && (
          <section className="mt-16">
            <h2 className="font-display text-2xl font-semibold">You might also like</h2>
            <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
              {suggestions.map((book) => (
                <li key={book._id}>
                  <BookCard book={book as any} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
