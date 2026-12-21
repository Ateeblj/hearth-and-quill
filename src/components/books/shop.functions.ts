"use server";

import { z } from "zod";
import { connectMongo } from "@/lib/mongodb";
import { BookModel } from "@/lib/models";
import { SORTS, PAGE_SIZE, filterBooks, getCatalog, categoryCounts, type Format, type ShopBook, type ShopFilters, type SortKey } from "./catalog";

const input = z.object({
  q: z.string().max(200),
  sort: z.string(),
  page: z.number(),
  cat: z.array(z.string()),
  lang: z.array(z.string()),
  avail: z.array(z.string()),
  format: z.array(z.string()),
  rating: z.number(),
  min: z.number(),
  max: z.number(),
});

function unwrap(payload: { data?: unknown } | unknown): unknown {
  if (payload && typeof payload === "object" && "data" in (payload as object)) {
    return (payload as { data: unknown }).data;
  }
  return payload;
}

/**
 * Filter / sort / paginate the live catalogue from MongoDB,
 * falling back to local catalog JSON if MongoDB has not been seeded yet.
 */
export async function getShopBooks(payload: { data?: unknown } | unknown) {
  const data = input.parse(unwrap(payload));
  const sort = (data.sort in SORTS ? data.sort : "featured") as SortKey;
  const filters: ShopFilters = { ...data, sort };

  try {
    await connectMongo();
    const totalInDb = await BookModel.countDocuments();
    if (totalInDb > 0) {
      const mongoFilter: Record<string, unknown> = {};
      if (data.q.trim()) {
        const rx = new RegExp(data.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        mongoFilter.$or = [{ title: rx }, { author: rx }, { isbn: rx }];
      }
      if (data.cat.length) mongoFilter.category = { $in: data.cat };
      if (data.lang.length) mongoFilter.language = { $in: data.lang };
      if (data.format.length) mongoFilter.formats = { $in: data.format };
      const availFilter = data.avail.length ? data.avail : ["in-stock", "pre-order"];
      mongoFilter.availability = { $in: availFilter };
      if (data.rating) mongoFilter.rating = { $gte: data.rating };
      if (data.min > 0 || data.max < 5000) {
        mongoFilter.price = {
          ...(data.min > 0 ? { $gte: data.min } : {}),
          ...(data.max < 5000 ? { $lte: data.max } : {}),
        };
      }

      const sortMap: Record<SortKey, Record<string, 1 | -1>> = {
        featured: { isFeatured: -1, rating: -1 },
        newest: { isNewRelease: -1, createdAt: -1 },
        "price-asc": { price: 1 },
        "price-desc": { price: -1 },
        "title-asc": { title: 1 },
        bestselling: { isBestseller: -1, sold: -1 },
      };

      const page = Math.max(1, Math.floor(data.page) || 1);
      const [docs, total, catAgg] = await Promise.all([
        BookModel.find(mongoFilter).sort(sortMap[sort]).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
        BookModel.countDocuments(mongoFilter),
        BookModel.aggregate([
          { $match: { availability: { $ne: "out-of-stock" } } },
          { $group: { _id: "$category", count: { $sum: 1 } } },
        ]),
      ]);

      const counts: Record<string, number> = {};
      for (const row of catAgg) counts[String(row._id)] = Number(row.count);

      const items: ShopBook[] = docs.map((b, i) => {
        const stock = b.stock ?? 0;
        const isNew = Boolean(b.isNewRelease);
        const isBestseller = Boolean(b.isBestseller);
        const compareAtPrice = b.compareAtPrice ?? undefined;
        const badge = compareAtPrice ? "sale" : isNew ? "new" : isBestseller ? "bestseller" : undefined;
        return {
          _id: b.slug,
          slug: b.slug,
          title: b.title,
          author: b.author,
          price: b.price,
          ...(compareAtPrice !== undefined ? { compareAtPrice } : {}),
          tone: ((b.tone ?? ((i % 8) + 1)) as ShopBook["tone"]),
          category: b.category,
          blurb: b.blurb ?? "",
          rating: Math.min(5, b.rating ?? 0),
          stock,
          coverImage: b.coverImage ?? "",
          isFeatured: Boolean(b.isFeatured),
          isBestseller,
          isNew,
          language: b.language ?? "English",
          formats: (b.formats?.length ? b.formats : ["paperback"]) as Format[],
          availability: (b.availability ?? (stock <= 0 ? "out-of-stock" : "in-stock")) as ShopBook["availability"],
          createdAt: b.createdAt ? String(b.createdAt) : new Date().toISOString(),
          sold: b.sold ?? 0,
          ...(badge ? { badge } : {}),
          hasCover: Boolean(b.coverImage),
        };
      });

      const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      return { total, pages, page: Math.min(page, pages), items, counts };
    }
  } catch (e) {
    console.warn("[getShopBooks] MongoDB fallback", e);
  }

  const all = getCatalog();
  const result = filterBooks(all, filters);
  return { ...result, counts: Object.fromEntries(categoryCounts(all)) };
}
