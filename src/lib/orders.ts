/**
 * Order service — create and fetch orders from MongoDB.
 */
import { connectMongo, isMongoConnected } from "./mongodb";
import { BookModel, OrderModel, StoreSettingModel, type Order, type OrderItem } from "./models";
import { FREE_SHIPPING_OVER, STANDARD_SHIPPING, EXPRESS_SHIPPING } from "./constants";
import { getCartProductVariant } from "@/components/cart/cart-model";

export function generateOrderNumber(): string {
  const n = Math.floor(10000 + Math.random() * 89999);
  return `BK-${n}`;
}

export function computeShipping(subtotalAfterDiscount: number, method: "standard" | "express", freeOver = FREE_SHIPPING_OVER): number {
  if (method === "express") return EXPRESS_SHIPPING;
  return subtotalAfterDiscount >= freeOver ? 0 : STANDARD_SHIPPING;
}

export type CreateOrderInput = {
  idempotencyKey: string;
  userId?: string | null;
  contact: { name: string; email: string; phone: string };
  shippingAddress: {
    line1: string;
    line2?: string;
    city: string;
    province?: string;
    state?: string;
    postalCode?: string;
  };
  deliveryMethod: "standard" | "express";
  deliveryNotes?: string;
  orderNote?: string;
  couponCode?: string | null;
  appliedCoupons?: Array<{
    code: string;
    discountType: "percent" | "fixed";
    discountValue: number;
    discountPkr: number;
  }>;
  discount?: number;
  paymentMethod: "cod" | "easypaisa" | "stripe";
  lines: Array<{
    bookId: string;
    format: string;
    quantity: number;
    unitPricePkr: number;
    slug: string;
    title: string;
    author: string;
    coverTone?: number;
  }>;
};

export type CreateOrderResult =
  | { ok: true; orderNumber: string; totalPkr: number; orderId: string }
  | {
      ok: false;
      error: string;
      bookId?: string;
      format?: string;
      available?: number;
    };

export async function createOrderInDb(input: CreateOrderInput): Promise<CreateOrderResult> {
  await connectMongo();

  // Idempotency: return existing order if same key
  if (input.idempotencyKey) {
    const existing = (await OrderModel.findOne({ idempotencyKey: input.idempotencyKey }).lean()) as Record<string, any> | null;
    if (existing) {
      return {
        ok: true,
        orderNumber: String(existing.orderNumber),
        totalPkr: Number(existing.total),
        orderId: String(existing._id),
      };
    }
  }

  // Stock check + deduction with rollback if a later item fails
  const decremented: Array<{ id: unknown; qty: number }> = [];
  const rollbackStock = async () => {
    for (const d of decremented) {
      await BookModel.updateOne({ _id: d.id }, { $inc: { stock: d.qty, sold: -d.qty } }).catch(() => {});
    }
  };

  for (const line of input.lines) {
    const book = ((await BookModel.findById(line.bookId).catch(() => null))
      ?? (await BookModel.findOne({ slug: line.slug }).catch(() => null))) as Record<string, any> | null;

    if (book) {
      const isPreorder = book.availability === "pre-order";
      const bookStock = Number(book.stock ?? 0);
      if (!isPreorder && bookStock < line.quantity) {
        await rollbackStock();
        return {
          ok: false,
          error: "STOCK_CHANGED",
          bookId: line.bookId,
          format: line.format,
          available: bookStock,
        };
      }
      if (!isPreorder) {
        const updated = await BookModel.findOneAndUpdate(
          { _id: book._id, stock: { $gte: line.quantity } },
          { $inc: { stock: -line.quantity, sold: line.quantity } },
          { new: true },
        );
        if (!updated) {
          await rollbackStock();
          return {
            ok: false,
            error: "STOCK_CHANGED",
            bookId: line.bookId,
            format: line.format,
            available: bookStock,
          };
        }
        decremented.push({ id: book._id, qty: line.quantity });
      }
    } else {
      const resolved = getCartProductVariant(line.bookId, line.format as "paperback" | "hardcover");
      if (resolved && resolved.variant.status !== "pre-order" && resolved.variant.stock < line.quantity) {
        await rollbackStock();
        return {
          ok: false,
          error: "STOCK_CHANGED",
          bookId: line.bookId,
          format: line.format,
          available: resolved.variant.stock,
        };
      }
    }
  }

  let freeOver = FREE_SHIPPING_OVER;
  let codFee = 0;
  try {
    const settings = await StoreSettingModel.find({ key: { $in: ["freeShippingOver", "codFee"] } }).lean();
    for (const s of settings) {
      if (s.key === "freeShippingOver" && typeof s.value === "number") freeOver = s.value;
      if (s.key === "codFee" && typeof s.value === "number") codFee = s.value;
    }
  } catch {
    /* use defaults */
  }

  const subtotal = input.lines.reduce((s, l) => s + l.unitPricePkr * l.quantity, 0);
  const discount = input.discount ?? 0;
  const shipping = computeShipping(Math.max(0, subtotal - discount), input.deliveryMethod, freeOver)
    + (input.paymentMethod === "cod" ? codFee : 0);
  const total = Math.max(0, subtotal - discount + shipping);

  const items: OrderItem[] = input.lines.map((l) => ({
    bookId: l.bookId,
    slug: l.slug,
    title: l.title,
    author: l.author,
    coverImage: "",
    format: l.format,
    quantity: l.quantity,
    unitPrice: l.unitPricePkr,
    lineTotal: l.unitPricePkr * l.quantity,
  }));

  let orderNumber = generateOrderNumber();
  // Ensure unique
  for (let i = 0; i < 5; i++) {
    const clash = await OrderModel.findOne({ orderNumber }).lean();
    if (!clash) break;
    orderNumber = generateOrderNumber();
  }

  const doc = (await OrderModel.create({
    orderNumber,
    ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
    userId: input.userId || null,
    isGuest: !input.userId,
    guestEmail: input.contact.email,
    guestPhone: input.contact.phone,
    items,
    subtotal,
    discount,
    shipping,
    total,
    currency: "PKR",
    deliveryMethod: input.deliveryMethod,
    shippingAddress: {
      fullName: input.contact.name,
      phone: input.contact.phone,
      line1: input.shippingAddress.line1,
      line2: input.shippingAddress.line2 || "",
      city: input.shippingAddress.city,
      state: input.shippingAddress.province || input.shippingAddress.state || "",
      postalCode: input.shippingAddress.postalCode || "",
      country: "Pakistan",
    },
    paymentMethod: input.paymentMethod,
    paymentStatus: "pending",
    status: input.paymentMethod === "cod" ? "confirmed" : "pending",
    notes: [input.deliveryNotes, input.orderNote].filter(Boolean).join("\n") || "",
    couponCode: input.couponCode || null,
    appliedCoupons: input.appliedCoupons ?? [],
  })) as Record<string, any>;

  return {
    ok: true,
    orderNumber: String(doc.orderNumber),
    totalPkr: Number(doc.total),
    orderId: String(doc._id),
  };
}

export async function getOrderByNumber(orderNumber: string): Promise<Order | null> {
  try {
    await connectMongo();
    if (isMongoConnected()) {
      const doc = await OrderModel.findOne({ orderNumber }).lean();
      if (doc) return serializeOrder(doc);
    }
  } catch {
    // fall through to demo store
  }

  try {
    const { findDemoOrder } = await import("./demo-orders");
    const demo = await findDemoOrder(orderNumber);
    if (!demo) return null;
    return {
      _id: demo.orderNumber,
      orderNumber: demo.orderNumber,
      userId: null,
      isGuest: true,
      guestEmail: demo.guestEmail,
      guestPhone: demo.guestPhone,
      items: demo.items.map((i) => ({
        bookId: i.bookId,
        slug: i.slug || i.bookId,
        title: i.title,
        author: i.author,
        coverImage: "",
        format: i.format,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        lineTotal: i.unitPrice * i.quantity,
      })),
      subtotal: demo.subtotal,
      discount: demo.discount,
      shipping: demo.shipping,
      total: demo.total,
      currency: demo.currency || "PKR",
      deliveryMethod: (demo.deliveryMethod as "standard" | "express") || "standard",
      shippingAddress: {
        fullName: demo.shippingAddress.fullName || demo.guestName || "",
        phone: demo.shippingAddress.phone || demo.guestPhone || "",
        line1: demo.shippingAddress.line1 || "",
        line2: demo.shippingAddress.line2 || "",
        city: demo.shippingAddress.city || "",
        state: demo.shippingAddress.province || "",
        postalCode: demo.shippingAddress.postalCode || "",
        country: demo.shippingAddress.country || "Pakistan",
      },
      paymentMethod: (demo.paymentMethod as "cod" | "easypaisa" | "stripe") || "cod",
      paymentStatus: (demo.paymentStatus as "pending" | "paid" | "failed" | "refunded") || "pending",
      status: demo.status,
      notes: demo.orderNote || demo.deliveryNotes || "",
      couponCode: null,
      trackingNumber: demo.trackingNumber,
      createdAt: demo.createdAt,
    };
  } catch {
    return null;
  }
}

export async function getOrdersForUser(userId: string): Promise<Order[]> {
  try {
    await connectMongo();
    if (!isMongoConnected()) return [];
    const docs = await OrderModel.find({ userId }).sort({ createdAt: -1 }).lean();
    return docs.map(serializeOrder);
  } catch {
    return [];
  }
}

export async function getOrdersByEmail(email: string): Promise<Order[]> {
  try {
    await connectMongo();
    if (!isMongoConnected()) return [];
    const docs = await OrderModel.find({ guestEmail: email.toLowerCase() })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(serializeOrder);
  } catch {
    return [];
  }
}

function serializeOrder(doc: any): Order {
  return {
    _id: String(doc._id),
    orderNumber: doc.orderNumber,
    userId: doc.userId ? String(doc.userId) : null,
    isGuest: doc.isGuest,
    guestEmail: doc.guestEmail,
    guestPhone: doc.guestPhone,
    items: (doc.items || []).map((i: any) => ({
      bookId: String(i.bookId),
      slug: i.slug,
      title: i.title,
      author: i.author,
      coverImage: i.coverImage,
      format: i.format,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
    })),
    subtotal: doc.subtotal,
    discount: doc.discount,
    shipping: doc.shipping,
    total: doc.total,
    currency: doc.currency,
    deliveryMethod: doc.deliveryMethod,
    shippingAddress: doc.shippingAddress,
    paymentMethod: doc.paymentMethod,
    paymentStatus: doc.paymentStatus,
    paymentIntentId: doc.paymentIntentId,
    transactionId: doc.transactionId,
    status: doc.status,
    notes: doc.notes,
    couponCode: doc.couponCode,
    trackingNumber: doc.trackingNumber,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}
