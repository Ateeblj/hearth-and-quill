import { NextRequest, NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import BookModel from "@/lib/models/Book";
import { loadBooks } from "@/lib/catalog-store";

export const dynamic = "force-dynamic";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatStockBook(b: Record<string, unknown>) {
  const stock = Number(b.stock ?? 0);
  const formats = Array.isArray(b.formats) && b.formats.length ? b.formats : ["paperback"];
  return {
    found: true,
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
    url: `/shop/${String(b.slug)}`,
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const isbn = searchParams.get("isbn")?.trim();
    const title = searchParams.get("title")?.trim();

    if (!isbn && !title) {
      return NextResponse.json({ error: "Provide either isbn or title" }, { status: 400 });
    }

    try {
      await connectMongo();
      const count = await BookModel.countDocuments();
      if (count > 0) {
        const query: Record<string, unknown> = isbn
          ? { isbn }
          : { title: new RegExp(escapeRegex(title!), "i") };

        const book = await BookModel.findOne(query)
          .select("title author isbn price stock formats availability slug")
          .lean();

        if (!book) {
          return NextResponse.json({ found: false, message: "Book not found" });
        }
        return NextResponse.json(formatStockBook(book as unknown as Record<string, unknown>));
      }
    } catch (dbErr) {
      console.warn("[/api/books/stock] MongoDB fallback:", dbErr);
    }

    const all = await loadBooks();
    const book = isbn
      ? all.find((b) => (b.isbn ?? "").trim() === isbn)
      : all.find((b) => b.title.toLowerCase().includes(title!.toLowerCase()));

    if (!book) {
      return NextResponse.json({ found: false, message: "Book not found" });
    }

    return NextResponse.json(formatStockBook(book as unknown as Record<string, unknown>));
  } catch (error) {
    console.error("Stock API error:", error);
    return NextResponse.json({ error: "Failed to check stock" }, { status: 500 });
  }
}
