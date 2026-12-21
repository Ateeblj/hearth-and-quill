/**
 * Seed sample categories + books into Atlas.
 * Usage: npx tsx --env-file=.env.local scripts/seed.ts
 */
import mongoose from "mongoose";
import { BookModel, CategoryModel } from "../src/lib/models";

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("Set MONGODB_URI (use --env-file=.env.local)");
  process.exit(1);
}

const categories = [
  { name: "Fiction", slug: "fiction", tagline: "Stories that stay with you", order: 1, featured: true },
  { name: "Non-Fiction", slug: "non-fiction", tagline: "Ideas and lives", order: 2, featured: true },
  { name: "Poetry", slug: "poetry", tagline: "Words in rhythm", order: 3 },
  { name: "Children", slug: "children", tagline: "For young readers", order: 4 },
];

const books = [
  {
    slug: "the-midnight-library",
    title: "The Midnight Library",
    author: "Matt Haig",
    price: 1899,
    compareAtPrice: 2200,
    category: "Fiction",
    blurb: "Between life and death there is a library — and the shelves go on forever.",
    description: "Nora Seed finds herself faced with the possibility of changing her life for a new one, following a different career, undoing old breakups, realizing her dreams of becoming a glaciologist.",
    stock: 12,
    badge: "bestseller" as const,
    isFeatured: true,
    isBestseller: true,
    tone: 3,
  },
  {
    slug: "atomic-habits",
    title: "Atomic Habits",
    author: "James Clear",
    price: 2199,
    category: "Non-Fiction",
    blurb: "Tiny changes, remarkable results.",
    description: "An Easy & Proven Way to Build Good Habits & Break Bad Ones.",
    stock: 20,
    badge: "bestseller" as const,
    isFeatured: true,
    isBestseller: true,
    tone: 2,
  },
  {
    slug: "milk-and-honey",
    title: "Milk and Honey",
    author: "Rupi Kaur",
    price: 1499,
    category: "Poetry",
    blurb: "A collection of poetry about survival and the experience of violence, abuse, love, loss, and femininity.",
    stock: 8,
    isNewRelease: true,
    badge: "new" as const,
    tone: 5,
  },
  {
    slug: "the-hobbit",
    title: "The Hobbit",
    author: "J.R.R. Tolkien",
    price: 1799,
    category: "Fiction",
    subcategory: "Fantasy",
    blurb: "Bilbo Baggins is going on an adventure.",
    stock: 15,
    isFeatured: true,
    tone: 4,
  },
  {
    slug: "sapiens",
    title: "Sapiens: A Brief History of Humankind",
    author: "Yuval Noah Harari",
    price: 2499,
    category: "Non-Fiction",
    blurb: "How did our species succeed in the battle for dominance?",
    stock: 10,
    isEditorPick: true,
    tone: 1,
  },
  {
    slug: "goodnight-moon",
    title: "Goodnight Moon",
    author: "Margaret Wise Brown",
    price: 999,
    category: "Children",
    blurb: "A beloved bedtime classic.",
    stock: 25,
    tone: 6,
  },
];

async function main() {
  console.log("Connecting…");
  await mongoose.connect(uri!);
  console.log("Connected to", mongoose.connection.name);

  for (const c of categories) {
    await CategoryModel.findOneAndUpdate({ slug: c.slug }, c, { upsert: true, new: true });
  }
  console.log(`Upserted ${categories.length} categories`);

  for (const b of books) {
    await BookModel.findOneAndUpdate({ slug: b.slug }, b, { upsert: true, new: true });
  }
  console.log(`Upserted ${books.length} books`);

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
