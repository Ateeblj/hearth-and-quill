import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const CategorySchema = new Schema(
  {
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
    hasCollage: { type: Boolean, default: false },
    image: { type: String, default: "" },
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

export type CategoryDocument = InferSchemaType<typeof CategorySchema> & {
  _id: mongoose.Types.ObjectId;
};

export type Category = {
  _id?: string;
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
  hasCollage?: boolean;
  image?: string;
  note?: string; // compatibility with older home data
};

const CategoryModel: Model<CategoryDocument> =
  (mongoose.models.Category as Model<CategoryDocument>) ||
  mongoose.model<CategoryDocument>("Category", CategorySchema);

export default CategoryModel;
