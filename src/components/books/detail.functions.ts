"use server";

import { z } from "zod";
import { connectMongo } from "@/lib/mongodb";
import { BookModel, ReviewModel } from "@/lib/models";
import { loadBooks } from "@/lib/catalog-store";
import { categories, rawBookBySlug } from "@/components/home/data";
import { HARDCOVER_EXTRA } from "@/lib/constants";
import { buildDetail, stockStatus, type BookDetail, type BookFormat, type GalleryImage, type Review } from "./detail";
import type { Format, ShopBook } from "./catalog";

function toShopBook(b: Record<string, unknown>, i = 0): ShopBook {
  const stock = Number(b.stock ?? 0);
  const formats = (Array.isArray(b.formats) && b.formats.length ? b.formats : ["paperback"]) as Format[];
  const isNew = Boolean(b.isNew ?? b.isNewRelease);
  const isBestseller = Boolean(b.isBestseller);
  const compareAtPrice = typeof b.compareAtPrice === "number" ? b.compareAtPrice : undefined;
  const badge = compareAtPrice ? "sale" : isNew ? "new" : isBestseller ? "bestseller" : undefined;
  return {
    _id: String(b.slug),
    slug: String(b.slug),
    title: String(b.title),
    author: String(b.author),
    price: Number(b.price ?? 0),
    ...(compareAtPrice !== undefined ? { compareAtPrice } : {}),
    tone: (Number(b.tone ?? ((i % 8) + 1)) || 1) as ShopBook["tone"],
    category: String(b.category ?? "literary-fiction"),
    blurb: String(b.blurb ?? b.description ?? ""),
    rating: Math.min(5, Number(b.rating ?? 0)),
    stock,
    coverImage: String(b.coverImage ?? ""),
    isFeatured: Boolean(b.isFeatured),
    isBestseller,
    isNew,
    language: String(b.language ?? "English"),
    formats,
    availability: stock <= 0 ? "out-of-stock" : "in-stock",
    createdAt: b.createdAt ? String(b.createdAt) : new Date().toISOString(),
    sold: Number(b.sold ?? (isBestseller ? 900 - i : 0)),
    ...(badge ? { badge } : {}),
    hasCover: Boolean(b.coverImage),
  };
}

/** Always read fresh (price + stock) from MongoDB, falling back to catalog-store / static JSON. */
export async function getBookDetail(payload: { data?: { slug: string } } | { slug: string }): Promise<BookDetail | null> {
  const rawInput = payload && typeof payload === "object" && "data" in payload ? payload.data : payload;
  const { slug } = z.object({ slug: z.string().min(1).max(200) }).parse(rawInput);

  try {
    await connectMongo();
    const doc = await BookModel.findOne({ slug }).lean();
    if (doc) {
      const book = toShopBook(doc as unknown as Record<string, unknown>);
      const raw = rawBookBySlug.get(slug);
      const pre = book.availability === "pre-order";
      const fmt = (type: BookFormat["type"], extra: number, stock: number): BookFormat => ({
        type,
        price: book.price + extra,
        ...(book.compareAtPrice ? { compareAtPrice: book.compareAtPrice + extra } : {}),
        isbn: type === "paperback" ? String(doc.isbn || raw?.isbn || "") : "",
        stock: pre ? 0 : stock,
        status: stockStatus(stock, pre),
      });
      const formats = book.formats.map((t) =>
        t === "paperback" ? fmt("paperback", 0, book.stock) : fmt("hardcover", HARDCOVER_EXTRA, Math.floor(book.stock / 2)),
      );
      const gallery: GalleryImage[] = [
        { kind: "front", alt: `Front cover of ${book.title}` },
        ...(book.coverImage
          ? []
          : [
              { kind: "back" as const, alt: `Back cover of ${book.title}` },
              { kind: "spine" as const, alt: `Spine of ${book.title}` },
            ]),
      ];

      const [relatedDocs, reviewDocs] = await Promise.all([
        BookModel.find({
          slug: { $ne: slug },
          category: book.category,
          stock: { $gt: 0 },
        })
          .limit(10)
          .lean(),
        ReviewModel.find({
          $or: [{ bookSlug: slug }, { bookTitle: book.title }],
          status: "approved",
        })
          .sort({ createdAt: -1 })
          .limit(20)
          .lean(),
      ]);

      const reviews: Review[] = reviewDocs.map((r) => ({
        id: String(r._id),
        name: r.authorName,
        verified: Boolean(r.verified),
        date: r.createdAt ? new Date(r.createdAt).toLocaleDateString("en-PK", { year: "numeric", month: "short", day: "numeric" }) : "",
        rating: r.rating,
        text: r.text,
        helpful: 0,
      }));

      return {
        book,
        categoryName: categories.find((c) => c.slug === book.category)?.name ?? "Books",
        formats,
        gallery,
        synopsis: String(doc.description || doc.blurb || book.blurb),
        details: {
          publisher: raw?.publisher ?? "",
          language: book.language,
          pages: raw?.pages ?? 0,
          year: raw?.year ?? 0,
        },
        author: { name: book.author, bio: "" },
        reviews,
        related: relatedDocs.map((r, idx) => toShopBook(r as unknown as Record<string, unknown>, idx)),
      };
    }
  } catch (e) {
    console.warn("[getBookDetail] MongoDB fallback", e);
  }

  try {
    const all = await loadBooks();
    const found = all.find((b) => b.slug === slug);
    if (found) {
      const book = toShopBook(found as unknown as Record<string, unknown>);
      const formats = book.formats.map((t) => ({
        type: t,
        price: book.price + (t === "hardcover" ? HARDCOVER_EXTRA : 0),
        isbn: t === "paperback" ? found.isbn ?? "" : "",
        stock: t === "paperback" ? book.stock : Math.floor(book.stock / 2),
        status: stockStatus(t === "paperback" ? book.stock : Math.floor(book.stock / 2), false),
      }));
      return {
        book,
        categoryName: categories.find((c) => c.slug === book.category)?.name ?? "Books",
        formats,
        gallery: [{ kind: "front", alt: `Front cover of ${book.title}` }],
        synopsis: book.blurb,
        details: {
          publisher: found.publisher ?? "",
          language: book.language,
          pages: found.pages ?? 0,
          year: found.year ?? 0,
        },
        author: { name: book.author, bio: "" },
        reviews: [],
        related: all
          .filter((b) => b.slug !== slug && b.category === book.category && b.stock > 0)
          .slice(0, 10)
          .map((r, idx) => toShopBook(r as unknown as Record<string, unknown>, idx)),
      };
    }
  } catch {
    /* ignore */
  }

  return buildDetail(slug);
}
