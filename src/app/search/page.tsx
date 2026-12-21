"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Sections";
import { getBooks } from "@/lib/bookstore-data";
import { BookCard } from "@/components/shared/BookCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

function SearchInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const q = (sp.get("q") || "").trim();
  const [draft, setDraft] = useState(q);
  const books = useMemo(() => {
    const all = getBooks();
    if (!q) return all.slice(0, 24);
    const needle = q.toLowerCase();
    return all.filter(
      (b) =>
        b.title.toLowerCase().includes(needle) ||
        b.author.toLowerCase().includes(needle) ||
        b.category.toLowerCase().includes(needle) ||
        b.isbn.toLowerCase().includes(needle),
    );
  }, [q]);

  return (
    <>
      <Navbar />
      <main className="container-page py-10">
        <h1 className="font-display text-3xl font-semibold">Search</h1>
        <form
          className="mt-4 flex max-w-md gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            router.push(draft.trim() ? `/search?q=${encodeURIComponent(draft.trim())}` : "/search");
          }}
        >
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Search by title, author, genre, or ISBN…"
            className="h-11 bg-paper"
          />
          <Button type="submit" className="h-11">Search</Button>
        </form>
        <p className="mt-2 text-muted-foreground">
          {q ? (
            <>
              Results for <span className="text-foreground">“{q}”</span> — {books.length} found
            </>
          ) : (
            "Type a query in the shop search, or browse below."
          )}
        </p>
        <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {books.map((b) => (
            <li key={b._id}>
              <BookCard book={b as any} />
            </li>
          ))}
        </ul>
        {books.length === 0 && (
          <p className="mt-8 text-center text-muted-foreground">
            No matches. <Link href="/shop" className="text-primary underline">Browse the shop</Link>
          </p>
        )}
      </main>
      <Footer />
    </>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center">Searching…</div>}>
      <SearchInner />
    </Suspense>
  );
}
