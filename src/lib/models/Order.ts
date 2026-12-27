import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const OrderItemSchema = new Schema(
  {
    bookId: { type: String, required: true }, // string for mock + ObjectId compatibility
    slug: { type: String, required: true },
    title: { type: String, required: true },
    author: { type: String, default: "" },
    coverImage: { type: String, default: "" },
    format: { type: String, default: "paperback" },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const ShippingAddressSchema = new Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String, default: "" },
    city: { type: String, required: true },
    state: { type: String, default: "" },
    postalCode: { type: String, default: "" },
    country: { type: String, default: "Pakistan" },
  },
  { _id: false },
);

const OrderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    idempotencyKey: { type: String, default: undefined, unique: true, sparse: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    isGuest: { type: Boolean, default: true },
    guestEmail: { type: String, default: "" },
    guestPhone: { type: String, default: "" },
    items: { type: [OrderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    shipping: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "PKR" },
    deliveryMethod: { type: String, enum: ["standard", "express"], default: "standard" },
    shippingAddress: { type: ShippingAddressSchema, required: true },
    paymentMethod: {
      type: String,
      enum: ["cod", "easypaisa", "stripe"],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "awaiting_payment", "paid", "failed", "refunded"],
      default: "pending",
    },
    paymentIntentId: { type: String, default: null }, // Stripe
    transactionId: { type: String, default: null }, // EasyPaisa etc.
    status: {
      type: String,
      enum: ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"],
      default: "pending",
      index: true,
    },
    notes: { type: String, default: "" },
    couponCode: { type: String, default: null },
    appliedCoupons: {
      type: [
        {
          code: { type: String, required: true },
          discountType: { type: String, enum: ["percent", "fixed"], required: true },
          discountValue: { type: Number, required: true },
          discountPkr: { type: Number, required: true },
        },
      ],
      default: [],
    },
    trackingNumber: { type: String, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret: Record<string, any>) {
        ret._id = String(ret._id);
        if (ret.userId) ret.userId = String(ret.userId);
        delete ret.__v;
        return ret;
      },
    },
  },
);

export type OrderItem = {
  bookId: string;
  slug: string;
  title: string;
  author?: string;
  coverImage?: string;
  format?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

export type OrderDocument = InferSchemaType<typeof OrderSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type Order = {
  _id: string;
  orderNumber: string;
  userId?: string | null;
  isGuest: boolean;
  guestEmail?: string;
  guestPhone?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  currency: string;
  deliveryMethod: "standard" | "express";
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  paymentMethod: "cod" | "easypaisa" | "stripe";
  paymentStatus: "pending" | "awaiting_payment" | "paid" | "failed" | "refunded";
  paymentIntentId?: string | null;
  transactionId?: string | null;
  status: "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
  notes?: string;
  couponCode?: string | null;
  appliedCoupons?: Array<{
    code: string;
    discountType: "percent" | "fixed";
    discountValue: number;
    discountPkr: number;
  }>;
  trackingNumber?: string | null;
  createdAt?: string | Date;
  updatedAt?: string | Date;
};

const OrderModel: Model<OrderDocument> =
  (mongoose.models.Order as Model<OrderDocument>) ||
  mongoose.model<OrderDocument>("Order", OrderSchema);

export default OrderModel;
