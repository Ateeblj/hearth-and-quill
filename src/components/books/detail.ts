import { categories, rawBookBySlug } from "@/components/home/data";
import { HARDCOVER_EXTRA } from "@/lib/constants";
import { getCatalog, type ShopBook } from "./catalog";

/** Detail-page data built from the real catalogue (src/data/books.json). Nothing here is invented. */
export type StockStatus = "in-stock" | "low-stock" | "pre-order" | "out-of-stock";
export type BookFormat = { type: "paperback" | "hardcover"; price: number; compareAtPrice?: number; isbn: string; stock: number; status: StockStatus };
export type Review = { id: string; name: string; verified: boolean; date: string; rating: number; text: string; helpful: number };
export type GalleryImage = { kind: "front" | "back" | "spine" | "inside"; alt: string };
export type BookDetail = {
  book: ShopBook; categoryName: string; formats: BookFormat[]; gallery: GalleryImage[];
  synopsis: string; details: { publisher: string; language: string; pages: number; year: number };
  author: { name: string; bio: string }; reviews: Review[]; related: ShopBook[];
};

export const LOW_STOCK_AT = 5;

export function stockStatus(stock: number, preOrder: boolean): StockStatus {
  if (preOrder) return "pre-order";
  if (stock <= 0) return "out-of-stock";
  return stock <= LOW_STOCK_AT ? "low-stock" : "in-stock";
}

/** Quantity stepper bounds: 1..stock (pre-orders allow up to 10). */
export function clampQty(q: number, f: Pick<BookFormat, "stock" | "status">) {
  const max = f.status === "pre-order" ? 10 : Math.max(1, f.stock);
  return Math.min(Math.max(1, Math.floor(q) || 1), max);
}

export function buildDetail(slug: string): BookDetail | null {
  const all = getCatalog();
  const i = all.findIndex((b) => b.slug === slug);
  const book = all[i];
  if (!book) return null;
  const raw = rawBookBySlug.get(book.slug);
  const pre = book.availability === "pre-order";
  const fmt = (type: BookFormat["type"], extra: number, stock: number): BookFormat => ({
    type, price: book.price + extra, ...(book.compareAtPrice ? { compareAtPrice: book.compareAtPrice + extra } : {}),
    // we only know one ISBN per title, so only the paperback shows it
    isbn: type === "paperback" ? raw?.isbn ?? "" : "", stock: pre ? 0 : stock, status: stockStatus(stock, pre),
  });
  const formats = book.formats.map((t) => (t === "paperback" ? fmt("paperback", 0, book.stock) : fmt("hardcover", HARDCOVER_EXTRA, Math.floor(book.stock / 2))));
  // With a real cover we only show the real front cover; the mock back/spine faces are for typographic covers only.
  const gallery: GalleryImage[] = [
    { kind: "front", alt: `Front cover of ${book.title}` },
    ...(book.coverImage ? [] : [{ kind: "back" as const, alt: `Back cover of ${book.title}` }, { kind: "spine" as const, alt: `Spine of ${book.title}` }]),
  ];
  const related = all.filter((b) => b._id !== book._id && (b.category === book.category || b.author === book.author) && b.availability !== "out-of-stock").slice(0, 10);
  return {
    book, categoryName: categories.find((c) => c.slug === book.category)?.name ?? "Books", formats, gallery,
    synopsis: book.blurb,
    details: { publisher: raw?.publisher ?? "", language: book.language, pages: raw?.pages ?? 0, year: raw?.year ?? 0 },
    author: { name: book.author, bio: "" },
    reviews: [], related,
  };
}
