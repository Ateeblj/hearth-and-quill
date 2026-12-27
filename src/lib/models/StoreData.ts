import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const CouponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    discountType: { type: String, enum: ["percent", "fixed"], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    minimumSpendPkr: { type: Number, default: 0, min: 0 },
    maximumUses: { type: Number, default: 500, min: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
    expiresAt: { type: String, default: "2099-12-31T23:59:59.000Z" },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const ReviewSchema = new Schema(
  {
    bookSlug: { type: String, default: "", index: true },
    bookTitle: { type: String, required: true },
    authorName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    text: { type: String, required: true },
    verified: { type: Boolean, default: false },
    status: { type: String, enum: ["pending", "approved", "hidden"], default: "pending", index: true },
  },
  { timestamps: true },
);

const ContactMessageSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    topic: { type: String, default: "General" },
    message: { type: String, required: true },
    status: { type: String, enum: ["new", "replied", "archived"], default: "new", index: true },
  },
  { timestamps: true },
);

const StoreSettingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    value: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
);

export type CouponDocument = InferSchemaType<typeof CouponSchema> & { _id: mongoose.Types.ObjectId };
export type ReviewDocument = InferSchemaType<typeof ReviewSchema> & { _id: mongoose.Types.ObjectId; createdAt: Date };
export type ContactMessageDocument = InferSchemaType<typeof ContactMessageSchema> & { _id: mongoose.Types.ObjectId; createdAt: Date };
export type StoreSettingDocument = InferSchemaType<typeof StoreSettingSchema> & { _id: mongoose.Types.ObjectId };

export const CouponModel: Model<CouponDocument> =
  (mongoose.models.Coupon as Model<CouponDocument>) || mongoose.model<CouponDocument>("Coupon", CouponSchema);

export const ReviewModel: Model<ReviewDocument> =
  (mongoose.models.Review as Model<ReviewDocument>) || mongoose.model<ReviewDocument>("Review", ReviewSchema);

export const ContactMessageModel: Model<ContactMessageDocument> =
  (mongoose.models.ContactMessage as Model<ContactMessageDocument>) ||
  mongoose.model<ContactMessageDocument>("ContactMessage", ContactMessageSchema);

export const StoreSettingModel: Model<StoreSettingDocument> =
  (mongoose.models.StoreSetting as Model<StoreSettingDocument>) ||
  mongoose.model<StoreSettingDocument>("StoreSetting", StoreSettingSchema);
