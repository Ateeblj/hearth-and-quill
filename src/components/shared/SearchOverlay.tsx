"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, Search, Tag, User, X } from "lucide-react";
import { CATEGORIES, POPULAR_SEARCHES, formatPrice, getBooks } from "@/lib/bookstore-data";
import { BookCover } from "./BookCover";
import { cn } from "@/lib/utils";

const RECENT_KEY = "hq-recent-searches";

type Suggestion =
  | { kind: "book"; id: string; title: string; subtitle: string; query: string; tone: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; price: number }
  | { kind: "author"; id: string; title: string; query: string }
  | { kind: "category"; id: string; title: string; slug: string; count: number };

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
      if (Array.isArray(saved)) setRecent(saved.slice(0, 5));
    } catch {
      setRecent([]);
    }
    setActiveIndex(-1);
    const id = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query.trim()), 140);
    return () => window.clearTimeout(id);
  }, [query]);

  const suggestions = useMemo<Suggestion[]>(() => {
    if (!debounced) return [];
    const q = debounced.toLowerCase();
    const books = getBooks();
    const matchedBooks: Suggestion[] = books
      .filter((b) => `${b.title} ${b.author} ${b.isbn}`.toLowerCase().includes(q))
      .slice(0, 4)
      .map((b) => ({
        kind: "book",
        id: b._id,
        title: b.title,
        subtitle: b.author,
        query: b.title,
        tone: b.tone,
        price: b.price,
      }));

    const authorSet = new Set<string>();
    books.forEach((b) => {
      if (b.author.toLowerCase().includes(q)) authorSet.add(b.author);
    });
    const matchedAuthors: Suggestion[] = Array.from(authorSet)
      .slice(0, 3)
      .map((author) => ({ kind: "author", id: `a-${author}`, title: author, query: author }));

    const matchedCategories: Suggestion[] = CATEGORIES.filter((c) =>
      `${c.name} ${c.tagline}`.toLowerCase().includes(q),
    )
      .slice(0, 2)
      .map((c) => ({ kind: "category", id: `c-${c.slug}`, title: c.name, slug: c.slug, count: c.count }));

    return [...matchedBooks, ...matchedAuthors, ...matchedCategories];
  }, [debounced]);

  function saveRecent(term: string) {
    const clean = term.trim();
    if (!clean) return;
    const next = [clean, ...recent.filter((r) => r.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  function goSearch(term: string) {
    const clean = term.trim();
    if (clean) saveRecent(clean);
    onClose();
    router.push(clean ? `/search?q=${encodeURIComponent(clean)}` : "/search");
  }

  function selectSuggestion(item: Suggestion) {
    if (item.kind === "category") {
      onClose();
      router.push(`/categories/${item.slug}`);
      return;
    }
    goSearch(item.query);
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search books, authors and categories"
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/45 px-4 pt-12 sm:pt-20"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-lg border border-border bg-card shadow-paper animate-in fade-in zoom-in-95 duration-150">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const chosen = suggestions[activeIndex];
            if (chosen) selectSuggestion(chosen);
            else goSearch(query);
          }}
          className="border-b border-border p-4"
        >
          <div className="flex items-center gap-3 rounded-md border border-primary/50 bg-paper px-3.5 py-2.5 transition search-glow">
            <Search className="size-5 shrink-0 text-primary" aria-hidden />
            <input
              ref={inputRef}
              type="search"
              role="combobox"
              aria-expanded={suggestions.length > 0}
              aria-controls="hq-search-listbox"
              aria-autocomplete="list"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(-1);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  onClose();
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActiveIndex((i) => Math.max(i - 1, -1));
                }
              }}
              placeholder="Search titles, authors, ISBN, or genres…"
              className="w-full bg-transparent text-base text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="grid size-8 place-items-center rounded text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="hidden rounded border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-secondary sm:inline-block"
            >
              ESC
            </button>
          </div>
        </form>

        <div className="max-h-[65vh] overflow-y-auto p-4">
          {debounced ? (
            suggestions.length > 0 ? (
              <ul id="hq-search-listbox" role="listbox" className="space-y-1">
                {suggestions.map((item, idx) => (
                  <li key={item.id} role="option" aria-selected={idx === activeIndex}>
                    <button
                      type="button"
                      onClick={() => selectSuggestion(item)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition",
                        idx === activeIndex ? "bg-secondary" : "hover:bg-secondary/70",
                      )}
                    >
                      {item.kind === "book" ? (
                        <>
                          <div className="w-8 shrink-0">
                            <BookCover book={{ title: item.title, author: item.subtitle, tone: item.tone, coverImage: (item as { coverImage?: string }).coverImage }} size="xs" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-display text-lg leading-tight">{item.title}</p>
                            <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>
                          </div>
                          <span className="text-xs font-medium text-muted-foreground">{formatPrice(item.price)}</span>
                        </>
                      ) : item.kind === "author" ? (
                        <>
                          <span className="grid size-8 place-items-center rounded-full bg-secondary text-muted-foreground">
                            <User className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{item.title}</p>
                            <p className="text-xs text-muted-foreground">Author</p>
                          </div>
                        </>
                      ) : (
                        <>
                          <span className="grid size-8 place-items-center rounded-full bg-secondary text-primary">
                            <Tag className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{item.title}</p>
                            <p className="text-xs text-muted-foreground">Category · {item.count} books</p>
                          </div>
                        </>
                      )}
                    </button>
                  </li>
                ))}
                <li className="pt-2">
                  <button
                    type="button"
                    onClick={() => goSearch(debounced)}
                    className="flex w-full items-center justify-between rounded-md bg-secondary/70 px-3 py-2.5 text-sm font-medium text-primary hover:bg-secondary"
                  >
                    <span>View all results for &ldquo;{debounced}&rdquo;</span>
                    <ArrowRight className="size-4" />
                  </button>
                </li>
              </ul>
            ) : (
              <div className="py-6 text-center">
                <p className="font-display text-xl">No instant matches for &ldquo;{debounced}&rdquo;</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Press Enter to see full search results or request this title.
                </p>
              </div>
            )
          ) : (
            <div className="space-y-5">
              {recent.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="eyebrow">Recent searches</span>
                    <button
                      type="button"
                      onClick={() => {
                        setRecent([]);
                        localStorage.removeItem(RECENT_KEY);
                      }}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recent.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => goSearch(term)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-paper px-3 text-sm hover:border-primary hover:text-primary"
                      >
                        <Clock className="size-3.5 text-muted-foreground" />
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <p className="eyebrow mb-2">Popular searches</p>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_SEARCHES.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => goSearch(term)}
                      className="inline-flex h-9 items-center rounded-md bg-secondary px-3 text-sm text-foreground transition hover:bg-primary hover:text-primary-foreground"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}