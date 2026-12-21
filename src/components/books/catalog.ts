import { books as seed, type Book } from "@/components/home/data";
import { rawBookBySlug } from "@/components/home/data";

export type Format = "paperback" | "hardcover";
export type Availability = "in-stock" | "pre-order" | "out-of-stock";
export type ShopBook = Book & {
  language: string;
  formats: Format[];
  availability: Availability;
  createdAt: string;
  sold: number;
  badge?: "sale" | "new" | "bestseller";
  hasCover: boolean;
};

export const LANGUAGES = ["English", "Urdu", "French", "Spanish", "German"] as const;
export const SORTS = {
  featured: "Featured",
  newest: "Newest",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  "title-asc": "Title A–Z",
  bestselling: "Bestselling",
} as const;
export type SortKey = keyof typeof SORTS;
export const PAGE_SIZE = 24;
export const PRICE_MIN = 0;
export const PRICE_MAX = 5000;

let cache: ShopBook[] | null = null;

export function invalidateCatalogCache() {
  cache = null;
}

/** The real catalogue (src/data/books.json), enriched with shop-only fields. */
export function getCatalog(): ShopBook[] {
  if (cache) return cache;
  cache = seed.map((b, i) => enrich(b, i));
  return cache;
}

function enrich(b: Book, i: number): ShopBook {
  const raw = rawBookBySlug.get(b.slug);
  const availability: Availability = b.stock === 0 ? "out-of-stock" : "in-stock";
  // New arrivals get recent dates; everything else is older, so "Newest" sorts sensibly.
  const ageDays = (b.isNew ? 0 : 120) + i * 3;
  const createdAt = new Date(Date.UTC(2026, 10, 20) - ageDays * 86400000).toISOString();
  const rawFormats = (raw?.formats ?? []) as Format[];
  const formats: Format[] = rawFormats.length ? rawFormats : ["paperback"];
  const badge = b.isNew ? "new" : b.isBestseller ? "bestseller" : undefined;
  return {
    ...b,
    rating: Math.min(5, b.rating),
    language: raw?.language ?? "English",
    formats,
    availability,
    createdAt,
    sold: b.isBestseller ? 900 - i : (i * 53) % 600,
    ...(badge ? { badge } : {}),
    hasCover: !!b.coverImage,
  };
}

export type ShopFilters = {
  q: string;
  sort: SortKey;
  page: number;
  cat: string[];
  lang: string[];
  avail: string[];
  format: string[];
  rating: number;
  min: number;
  max: number;
};

export function filterBooks(all: ShopBook[], f: ShopFilters) {
  const q = f.q.trim().toLowerCase();
  let r = all.filter((b) => {
    if (q && !`${b.title} ${b.author}`.toLowerCase().includes(q)) return false;
    if (f.cat.length && !f.cat.includes(b.category)) return false;
    if (f.lang.length && !f.lang.includes(b.language)) return false;
    if (f.format.length && !b.formats.some((x) => f.format.includes(x))) return false;
    const avail = f.avail.length ? f.avail : ["in-stock", "pre-order"];
    if (!avail.includes(b.availability)) return false;
    if (f.rating && b.rating < f.rating) return false;
    if (b.price < f.min || b.price > f.max) return false;
    return true;
  });
  const by: Record<SortKey, (a: ShopBook, b: ShopBook) => number> = {
    featured: (a, b) => Number(!!b.isFeatured) - Number(!!a.isFeatured) || b.rating - a.rating,
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    "title-asc": (a, b) => a.title.localeCompare(b.title),
    bestselling: (a, b) => b.sold - a.sold,
  };
  r = [...r].sort(by[f.sort] ?? by.featured);
  const pages = Math.max(1, Math.ceil(r.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(f.page) || 1), pages);
  return { total: r.length, pages, page, items: r.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) };
}

export function categoryCounts(all: ShopBook[]) {
  const m = new Map<string, number>();
  all.forEach((b) => b.availability !== "out-of-stock" && m.set(b.category, (m.get(b.category) ?? 0) + 1));
  return m;
}
