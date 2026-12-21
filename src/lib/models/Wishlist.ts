import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const WishlistSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    bookId: { type: Schema.Types.ObjectId, ref: "Book", required: true },
    addedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
    toJSON: {
      virtuals: true,
      transform(_doc, ret: Record<string, any>) {
        ret._id = String(ret._id);
        ret.userId = String(ret.userId);
        ret.bookId = String(ret.bookId);
        delete ret.__v;
        return ret;
      },
    },
  },
);

// One entry per user + book
WishlistSchema.index({ userId: 1, bookId: 1 }, { unique: true });

export type WishlistDocument = InferSchemaType<typeof WishlistSchema> & {
  _id: mongoose.Types.ObjectId;
};

export type WishlistEntry = {
  _id: string;
  userId: string;
  bookId: string;
  addedAt: string | Date;
};

const WishlistModel: Model<WishlistDocument> =
  (mongoose.models.Wishlist as Model<WishlistDocument>) ||
  mongoose.model<WishlistDocument>("Wishlist", WishlistSchema);

export default WishlistModel;
