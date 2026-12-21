/**
 * Copy the real catalogue (src/data/books.json) into MongoDB (e.g. for the admin panel).
 * The storefront itself reads src/data/books.json directly.
 * Usage: npm run books:import
 *        (or: npx tsx --env-file=.env.local scripts/import-books.ts)
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import dotenv from "dotenv";

// Load .env.local
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../.env.local") });
dotenv.config({ path: path.join(__dirname, "../.env") });

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("❌  Set MONGODB_URI in .env.local");
  process.exit(1);
}

// ── Minimal inline schema (avoids circular Next.js imports) ─────────────────
const BookSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    author: { type: String, required: true },
    isbn: { type: String, default: "" },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number },
    tone: { type: Number, min: 1, max: 8, default: 1 },
    category: { type: String, required: true, index: true },
    subcategory: { type: String, default: "" },
    blurb: { type: String, default: "" },
    description: { type: String, default: "" },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    stock: { type: Number, required: true, min: 0, default: 10 },
    language: { type: String, default: "English" },
    formats: { type: [String], default: ["paperback"] },
    availability: {
      type: String,
      enum: ["in-stock", "pre-order", "out-of-stock"],
      default: "in-stock",
    },
    coverImage: { type: String, default: "" },
    images: { type: [String], default: [] },
    sold: { type: Number, default: 0 },
    badge: { type: String, enum: ["sale", "new", "bestseller", null], default: null },
    isFeatured: { type: Boolean, default: false },
    isBestseller: { type: Boolean, default: false },
    isNewRelease: { type: Boolean, default: false },
    isEditorPick: { type: Boolean, default: false },
    isPopular: { type: Boolean, default: false },
    tags: { type: [String], default: [] },
  },
  { timestamps: true },
);

const CategorySchema = new mongoose.Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true, index: true },
  tagline: { type: String, default: "" },
  description: { type: String, default: "" },
  seoIntro: { type: String, default: "" },
  featured: { type: Boolean, default: false },
  order: { type: Number, default: 0 },
  count: { type: Number, default: 0 },
  tones: { type: [Number], default: [] },
  subcategories: { type: [String], default: [] },
  relatedSlugs: { type: [String], default: [] },
});

const BookModel =
  (mongoose.models["Book"] as mongoose.Model<mongoose.InferSchemaType<typeof BookSchema>>) ||
  mongoose.model("Book", BookSchema);

const CategoryModel =
  (mongoose.models["Category"] as mongoose.Model<mongoose.InferSchemaType<typeof CategorySchema>>) ||
  mongoose.model("Category", CategorySchema);

// ── Load data ────────────────────────────────────────────────────────────────
const dataFile = path.join(__dirname, "../src/data/books.json");
if (!fs.existsSync(dataFile)) {
  console.error(`❌  src/data/books.json not found.`);
  process.exit(1);
}

interface BookEntry {
  slug: string;
  title: string;
  author: string;
  isbn?: string;
  price: number;
  compareAtPrice?: number;
  tone?: number;
  category: string;
  subcategory?: string;
  blurb?: string;
  description?: string;
  rating?: number;
  reviewCount?: number;
  stock?: number;
  language?: string;
  formats?: string[];
  availability?: string;
  coverImage?: string;
  images?: string[];
  sold?: number;
  badge?: "sale" | "new" | "bestseller" | null;
  isFeatured?: boolean;
  isBestseller?: boolean;
  isNewRelease?: boolean;
  isEditorPick?: boolean;
  isPopular?: boolean;
  tags?: string[];
}

interface CategoryEntry {
  name: string;
  slug: string;
  tagline?: string;
  description?: string;
  seoIntro?: string;
  featured?: boolean;
  order?: number;
  count?: number;
  tones?: number[];
  subcategories?: string[];
  relatedSlugs?: string[];
}

interface DataFile {
  categories?: CategoryEntry[];
  books: BookEntry[];
}

const raw = fs.readFileSync(dataFile, "utf8");
const data: DataFile = JSON.parse(raw);
const books: BookEntry[] = (Array.isArray(data) ? (data as BookEntry[]) : data.books ?? []).map((b) => {
  const { isNew, ...rest } = b as BookEntry & { isNew?: boolean };
  return { ...rest, isNewRelease: !!isNew };
});
const categories: CategoryEntry[] = Array.isArray(data) ? [] : (data.categories ?? []);

// ── Import ───────────────────────────────────────────────────────────────────
async function main() {
  console.log(`🔗  Connecting to MongoDB…`);
  await mongoose.connect(uri!);
  console.log(`✅  Connected to: ${mongoose.connection.name}`);

  // Upsert categories
  let catCount = 0;
  for (const cat of categories) {
    await CategoryModel.findOneAndUpdate({ slug: cat.slug }, cat, { upsert: true, new: true });
    catCount++;
  }
  if (catCount > 0) console.log(`📂  Upserted ${catCount} categories`);

  // Upsert books
  let upserted = 0;
  let errors = 0;
  for (const book of books) {
    try {
      await BookModel.findOneAndUpdate({ slug: book.slug }, book, { upsert: true, new: true });
      upserted++;
    } catch (e) {
      console.warn(`⚠️   Skipped "${book.title}": ${(e as Error).message}`);
      errors++;
    }
  }

  console.log(`📚  Upserted ${upserted} books${errors > 0 ? `, ${errors} skipped` : ""}`);
  await mongoose.disconnect();
  console.log("🎉  Done!");
}

main().catch((e) => {
  console.error("❌ Import failed:", e);
  process.exit(1);
});
