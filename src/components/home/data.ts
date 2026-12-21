import rawBooks from "@/data/books.json";

/** Book shape used across the storefront (matches the MongoDB Book model). */
export type Book = {
  _id: string;
  slug: string;
  title: string;
  author: string;
  price: number;
  compareAtPrice?: number;
  tone: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  category: string;
  blurb: string;
  rating: number;
  stock: number;
  coverImage?: string;
  isFeatured?: boolean;
  isBestseller?: boolean;
  isNew?: boolean;
};

export type Category = { slug: string; name: string; count: number; tones: Book["tone"][]; note: string; covers: Book[] };

type RawBook = (typeof rawBooks)[number];

function toBook(b: RawBook): Book {
  return {
    _id: b.slug,
    slug: b.slug,
    title: b.title,
    author: b.author,
    price: b.price,
    ...("compareAtPrice" in b && typeof (b as { compareAtPrice?: number }).compareAtPrice === "number"
      ? { compareAtPrice: (b as { compareAtPrice?: number }).compareAtPrice }
      : {}),
    tone: b.tone as Book["tone"],
    category: b.category,
    blurb: b.blurb,
    rating: b.rating,
    stock: b.stock,
    coverImage: b.coverImage,
    isFeatured: b.isFeatured,
    isBestseller: b.isBestseller,
    isNew: b.isNew,
  };
}

/** The real catalogue lives in src/data/books.json (covers are filled in by `npm run books:covers`). */
export const books: Book[] = rawBooks.map(toBook);

/** Extra catalogue fields (isbn, pages, year…) that only the detail page needs. */
export const rawBookBySlug = new Map<string, RawBook>(rawBooks.map((b) => [b.slug, b]));

const categoryDefs = [
  { slug: "literary-fiction", name: "Literary Fiction", tones: [2, 4, 1], note: "Quiet novels that stay with you" },
  { slug: "mystery", name: "Mystery & Crime", tones: [3, 1, 6], note: "Fog, footsteps, a locked study" },
  { slug: "historical", name: "Historical", tones: [4, 5, 3], note: "Other centuries, vividly lived" },
  { slug: "fantasy", name: "Fantasy", tones: [5, 7, 8], note: "Maps at the front, magic within" },
  { slug: "nature", name: "Nature Writing", tones: [7, 2, 4], note: "Woods, weather and wild things" },
  { slug: "poetry", name: "Poetry", tones: [8, 6, 1], note: "Small books, long echoes" },
  { slug: "essays", name: "Essays", tones: [1, 3, 7], note: "Sharp minds, open pages" },
  { slug: "travel", name: "Travel", tones: [6, 3, 5], note: "Elsewhere, by armchair" },
] as const;

/** Counts and covers come from the real catalogue, so the tiles never lie. */
export const categories: Category[] = categoryDefs.map((c) => {
  const inCat = books.filter((b) => b.category === c.slug);
  return { slug: c.slug, name: c.name, note: c.note, tones: [...c.tones], count: inCat.length, covers: inCat.slice(0, 3) };
});

export const testimonials = [
  { name: "Harriet P.", place: "Bath", rating: 5, text: "Every parcel arrives wrapped like a gift. The staff picks have never once steered me wrong." },
  { name: "Daniel K.", place: "Edinburgh", rating: 5, text: "Found an out-of-print edition I'd been hunting for six years. Shipped in two days." },
  { name: "Amara O.", place: "Leeds", rating: 4, text: "A shop with real taste. The newsletter alone has doubled my reading list." },
];

export { FREE_SHIPPING_OVER, formatPrice } from "@/lib/constants";
