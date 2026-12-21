import { NextRequest, NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import BookModel from "@/lib/models/Book";
import { loadBooks } from "@/lib/catalog-store";

export const dynamic = "force-dynamic";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatSearchBook(b: Record<string, unknown>) {
  const stock = Number(b.stock ?? 0);
  const formats = Array.isArray(b.formats) && b.formats.length ? b.formats : ["paperback"];
  return {
    id: String(b._id ?? b.slug),
    slug: String(b.slug),
    title: String(b.title),
    author: String(b.author),
    isbn: String(b.isbn ?? ""),
    price: Number(b.price ?? 0),
    currency: "PKR",
    stock,
    inStock: stock > 0,
    availability: String(b.availability ?? (stock > 0 ? "in-stock" : "out-of-stock")),
    formats,
    category: String(b.category ?? ""),
    language: String(b.language ?? "English"),
    coverImage: String(b.coverImage ?? ""),
    url: `/shop/${String(b.slug)}`,
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";
    const parsedLimit = parseInt(searchParams.get("limit") || "8", 10);
    const limit = Math.min(Math.max(Number.isFinite(parsedLimit) ? parsedLimit : 8, 1), 15);

    if (!q || q.length < 2) {
      return NextResponse.json(
        { error: "Please provide a search query (q) with at least 2 characters" },
        { status: 400 },
      );
    }

    try {
      await connectMongo();
      const count = await BookModel.countDocuments();
      if (count > 0) {
        const rx = new RegExp(escapeRegex(q), "i");
        const books = await BookModel.find({
          $or: [{ title: rx }, { author: rx }, { isbn: rx }, { category: rx }],
        })
          .select("title author isbn price stock formats availability category coverImage slug language")
          .limit(limit)
          .lean();

        const results = books.map((b) => formatSearchBook(b as unknown as Record<string, unknown>));
        return NextResponse.json({ query: q, count: results.length, books: results });
      }
    } catch (dbErr) {
      console.warn("[/api/books/search] MongoDB fallback:", dbErr);
    }

    const needle = q.toLowerCase();
    const all = await loadBooks();
    const results = all
      .filter(
        (b) =>
          b.title.toLowerCase().includes(needle) ||
          b.author.toLowerCase().includes(needle) ||
          (b.isbn ?? "").toLowerCase().includes(needle) ||
          b.category.toLowerCase().includes(needle),
      )
      .slice(0, limit)
      .map((b) => formatSearchBook(b as unknown as Record<string, unknown>));

    return NextResponse.json({ query: q, count: results.length, books: results });
  } catch (error) {
    console.error("Search API error:", error);
    return NextResponse.json({ error: "Failed to search books" }, { status: 500 });
  }
}
