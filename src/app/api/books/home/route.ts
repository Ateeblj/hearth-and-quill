import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import BookModel from "@/lib/models/Book";
import { loadBooks } from "@/lib/catalog-store";

export const dynamic = "force-dynamic";

function toBook(b: Record<string, unknown>) {
  return {
    _id: String(b.slug),
    slug: String(b.slug),
    title: String(b.title),
    author: String(b.author),
    price: Number(b.price ?? 0),
    ...(typeof b.compareAtPrice === "number" ? { compareAtPrice: b.compareAtPrice } : {}),
    tone: (Number(b.tone ?? 1) || 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
    category: String(b.category ?? "literary-fiction"),
    blurb: String(b.blurb ?? ""),
    rating: Number(b.rating ?? 0),
    stock: Number(b.stock ?? 0),
    coverImage: String(b.coverImage ?? ""),
    isFeatured: Boolean(b.isFeatured),
    isBestseller: Boolean(b.isBestseller),
    isNew: Boolean(b.isNew ?? b.isNewRelease),
  };
}

export async function GET() {
  try {
    await connectMongo();
    const count = await BookModel.countDocuments();
    if (count > 0) {
      const [featured, bestsellers, newArrivals, allCounts] = await Promise.all([
        BookModel.find({ isFeatured: true }).sort({ rating: -1 }).limit(8).lean(),
        BookModel.find({ isBestseller: true }).sort({ sold: -1 }).limit(6).lean(),
        BookModel.find({ isNewRelease: true }).sort({ createdAt: -1 }).limit(8).lean(),
        BookModel.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]),
      ]);
      // Fill the slider up to 8 when fewer books are marked Featured.
      const extra = featured.length < 8
        ? await BookModel.find({ isFeatured: { $ne: true }, stock: { $gt: 0 } }).sort({ rating: -1 }).limit(8 - featured.length).lean()
        : [];
      const categoryCounts: Record<string, number> = {};
      for (const row of allCounts) categoryCounts[String(row._id)] = Number(row.count);

      return NextResponse.json({
        featured: [...featured, ...extra].map((b) => toBook(b as unknown as Record<string, unknown>)),
        bestsellers: bestsellers.map((b) => toBook(b as unknown as Record<string, unknown>)),
        newArrivals: newArrivals.map((b) => toBook(b as unknown as Record<string, unknown>)),
        categoryCounts,
      });
    }
  } catch (err) {
    console.warn("[/api/books/home] MongoDB fallback:", err);
  }

  try {
    const all = await loadBooks();
    const categoryCounts: Record<string, number> = {};
    for (const b of all) categoryCounts[b.category] = (categoryCounts[b.category] ?? 0) + 1;
    return NextResponse.json({
      featured: all.filter((b) => b.isFeatured).slice(0, 8).map((b) => toBook(b as unknown as Record<string, unknown>)),
      bestsellers: all.filter((b) => b.isBestseller).slice(0, 6).map((b) => toBook(b as unknown as Record<string, unknown>)),
      newArrivals: all.filter((b) => b.isNew).slice(0, 8).map((b) => toBook(b as unknown as Record<string, unknown>)),
      categoryCounts,
    });
  } catch {
    return NextResponse.json({ featured: [], bestsellers: [], newArrivals: [], categoryCounts: {} }, { status: 500 });
  }
}