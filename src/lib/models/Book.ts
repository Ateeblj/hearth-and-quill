import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const BookSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, index: "text" },
    author: { type: String, required: true, index: "text" },
    isbn: { type: String, default: "" },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, min: 0 },
    tone: { type: Number, min: 1, max: 8, default: 1 },
    category: { type: String, required: true, index: true },
    subcategory: { type: String, default: "" },
    blurb: { type: String, default: "" },
    description: { type: String, default: "" },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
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
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret: Record<string, any>) {
        ret._id = String(ret._id);
        delete ret.__v;
        return ret;
      },
    },
  },
);

// Text index for search
BookSchema.index({ title: "text", author: "text", blurb: "text" });

export type BookDocument = InferSchemaType<typeof BookSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type Book = {
  _id: string;
  slug: string;
  title: string;
  author: string;
  isbn?: string;
  price: number;
  compareAtPrice?: number;
  tone: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  category: string;
  subcategory?: string;
  blurb: string;
  description?: string;
  rating: number;
  reviewCount?: number;
  stock: number;
  language?: string;
  formats?: string[];
  availability?: "in-stock" | "pre-order" | "out-of-stock";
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
  createdAt?: string | Date;
  updatedAt?: string | Date;
};

const BookModel: Model<BookDocument> =
  (mongoose.models.Book as Model<BookDocument>) ||
  mongoose.model<BookDocument>("Book", BookSchema);

export default BookModel;
