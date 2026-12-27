"use server";

import { z } from "zod";
import { getCartProductVariant } from "@/components/cart/cart-model";
import { calculateStackedCoupons, couponErrorMessage, evaluateCouponRule, type CouponRule } from "@/components/cart/coupons";
import { orderSubmissionSchema } from "@/components/cart/checkout.schemas";
import { toPaymentCode } from "@/components/cart/payment-provider";
import { createOrderInDb } from "@/lib/orders";
import { initiatePayment } from "@/lib/payments";
import { BookModel, CouponModel, OrderModel } from "@/lib/models";
import { connectMongo } from "@/lib/mongodb";
import { HARDCOVER_EXTRA } from "@/lib/constants";
import { getSession } from "@/lib/auth/actions";
import { getRequestHeader } from "@/lib/next-compat/server";
import { formatBookSummary, sendOrderConfirmationWebhook } from "@/lib/webhooks";
import type { Format } from "@/components/books/catalog";


async function persistDemoOrder(args: {
  orderNumber: string;
  totalPkr: number;
  paymentMethod: string;
  paymentStatus: string;
  data: {
    contact: { name: string; email: string; phone: string };
    shippingAddress: {
      line1: string;
      line2?: string;
      city: string;
      province?: string;
      postalCode?: string;
    };
    deliveryMethod: string;
    deliveryNotes?: string;
    orderNote?: string;
    idempotencyKey?: string;
    items: Array<{ bookId: string; format: string; quantity: number; priceAtAdd: number }>;
  };
  lines?: Array<{
    bookId: string;
    slug?: string;
    title?: string;
    author?: string;
    format: string;
    quantity: number;
    unitPricePkr: number;
  }>;
}) {
  const { orderNumber, totalPkr, paymentMethod, paymentStatus, data, lines } = args;
  const items =
    lines && lines.length > 0
      ? lines.map((l) => ({
        bookId: String(l.bookId),
        title: l.title || "Book",
        author: l.author || "",
        quantity: l.quantity,
        unitPrice: l.unitPricePkr,
        format: l.format,
        slug: l.slug,
      }))
      : data.items.map((i) => {
        const resolved = getCartProductVariant(i.bookId, i.format as Format);
        return {
          bookId: i.bookId,
          title: resolved?.book.title || "Book",
          author: resolved?.book.author || "",
          quantity: i.quantity,
          unitPrice: i.priceAtAdd,
          format: i.format,
          slug: resolved?.book.slug,
        };
      });
  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const shipping = Math.max(0, totalPkr - subtotal);
  const now = new Date().toISOString();
  try {
    const { saveDemoOrder } = await import("@/lib/demo-orders");
    await saveDemoOrder({
      orderNumber,
      status: paymentMethod === "cod" || paymentMethod === "cash_on_delivery" ? "confirmed" : "pending",
      paymentStatus: (paymentStatus as "pending" | "paid" | "awaiting_payment") || "pending",
      paymentMethod,
      total: totalPkr,
      subtotal,
      shipping,
      discount: 0,
      currency: "PKR",
      guestEmail: data.contact.email || "",
      guestPhone: data.contact.phone || "",
      guestName: data.contact.name || "",
      isGuest: true,
      items,
      shippingAddress: {
        fullName: data.contact.name,
        phone: data.contact.phone,
        line1: data.shippingAddress.line1,
        line2: data.shippingAddress.line2 || "",
        city: data.shippingAddress.city,
        province: data.shippingAddress.province,
        postalCode: data.shippingAddress.postalCode,
        country: "Pakistan",
      },
      deliveryMethod: data.deliveryMethod,
      deliveryNotes: data.deliveryNotes,
      orderNote: data.orderNote,
      trackingNumber: null,
      createdAt: now,
      updatedAt: now,
      idempotencyKey: data.idempotencyKey,
    });
  } catch (e) {
    console.warn("[persistDemoOrder]", e);
  }
}


const inventoryInputSchema = z.object({
  items: z.array(z.object({
    bookId: z.string().min(1).max(120),
    format: z.enum(["paperback", "hardcover"]),
  })).max(100),
});

function unwrapPayload<T>(payload: { data?: T } | T): T {
  if (payload && typeof payload === "object" && "data" in (payload as object)) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

export async function getLiveCartAvailability(payload: { data?: unknown } | unknown) {
  const data = inventoryInputSchema.parse(unwrapPayload(payload));
  // MongoDB holds the live stock and price. books.json is only a snapshot from the last build.
  const connected = await connectMongo().then(() => true, () => false);

  const items = await Promise.all(data.items.map(async (item) => {
    const dbBook = connected ? await BookModel.findOne({ slug: item.bookId }).lean().catch(() => null) : null;

    if (dbBook) {
      const baseStock = Number(dbBook.stock ?? 0);
      const stock = item.format === "hardcover" ? Math.floor(baseStock / 2) : baseStock;
      const isPreorder = dbBook.availability === "pre-order";
      const status = isPreorder ? "pre-order" as const
        : stock <= 0 ? "out-of-stock" as const
          : stock <= 5 ? "low-stock" as const
            : "in-stock" as const;
      return {
        bookId: item.bookId,
        format: item.format,
        title: String(dbBook.title),
        author: String(dbBook.author ?? ""),
        tone: Number(dbBook.tone ?? 1),
        slug: String(dbBook.slug),
        currentPrice: Math.round(Number(dbBook.price ?? 0) + (item.format === "hardcover" ? HARDCOVER_EXTRA : 0)),
        baseStock: stock,
        availableStock: isPreorder ? 10 : Math.max(0, stock),
        isPreorder,
        status,
      };
    }

    const resolved = getCartProductVariant(item.bookId, item.format);
    const isPreorder = resolved?.variant.status === "pre-order";
    return {
      bookId: item.bookId,
      format: item.format,
      title: resolved?.book.title ?? "Unavailable book",
      author: resolved?.book.author ?? "",
      tone: resolved?.book.tone ?? 1,
      slug: resolved?.book.slug ?? item.bookId,
      currentPrice: resolved?.variant.price ?? 0,
      baseStock: resolved?.variant.stock ?? 0,
      availableStock: isPreorder ? 10 : resolved?.variant.stock ?? 0,
      isPreorder,
      status: resolved?.variant.status ?? ("out-of-stock" as const),
    };
  }));

  return { ok: true as const, items };
}

const couponPreviewSchema = z.object({
  code: z.string().trim().min(1).max(40),
  subtotalPkr: z.number().int().nonnegative(),
});

function applyCouponRule(
  code: string,
  subtotalPkr: number,
  rule: {
    active: boolean;
    discountType: "percent" | "fixed";
    discountValue: number;
    minimumSpendPkr: number;
    maximumUses: number;
    expiresAt?: string;
  },
  usedCount = 0,
) {
  if (!rule.active) return { ok: false as const, reason: "invalid" as const, message: "That coupon code isn’t valid." };
  if (rule.expiresAt && Date.parse(rule.expiresAt) < Date.now()) {
    return { ok: false as const, reason: "expired" as const, message: "This coupon has expired." };
  }
  if (usedCount >= rule.maximumUses) {
    return { ok: false as const, reason: "usage-limit" as const, message: "This coupon has reached its usage limit." };
  }
  if (subtotalPkr < rule.minimumSpendPkr) {
    const rem = rule.minimumSpendPkr - subtotalPkr;
    return {
      ok: false as const,
      reason: "minimum-spend" as const,
      message: `Spend Rs. ${rem.toLocaleString("en-PK")} more to use ${code}.`,
    };
  }
  const discountPkr =
    rule.discountType === "percent"
      ? Math.floor((subtotalPkr * rule.discountValue) / 100)
      : Math.min(subtotalPkr, rule.discountValue);
  return { ok: true as const, code, discountPkr };
}

export async function previewStoreCoupon(payload: { data?: unknown } | unknown) {
  const data = couponPreviewSchema.parse(unwrapPayload(payload));
  const code = data.code.trim().toUpperCase();

  try {
    await connectMongo();
    const dbCoupon = await CouponModel.findOne({ code }).lean();
    if (!dbCoupon) {
      return { ok: false as const, reason: "invalid" as const, message: "That coupon code isn’t valid." };
    }
    const usedCount = Number(dbCoupon.usedCount ?? 0);
    return applyCouponRule(
      code,
      data.subtotalPkr,
      {
        active: Boolean(dbCoupon.active),
        discountType: dbCoupon.discountType as "percent" | "fixed",
        discountValue: Number(dbCoupon.discountValue),
        minimumSpendPkr: Number(dbCoupon.minimumSpendPkr),
        maximumUses: Number(dbCoupon.maximumUses),
        expiresAt: dbCoupon.expiresAt ? String(dbCoupon.expiresAt) : undefined,
      },
      usedCount,
    );
  } catch (err) {
    console.error("[previewStoreCoupon]", err);
    return {
      ok: false as const,
      reason: "database-error" as const,
      message: "Could not verify coupon right now. Please try again.",
    };
  }
}

const multiCouponSchema = z.object({
  codes: z.array(z.string().trim().min(1).max(40)).max(10),
  subtotalPkr: z.number().int().nonnegative(),
});

export async function evaluateStoreCoupons(payload: { data?: unknown } | unknown) {
  const data = multiCouponSchema.parse(unwrapPayload(payload));
  const uniqueCodes = Array.from(new Set(data.codes.map((c) => c.trim().toUpperCase()).filter(Boolean)));
  if (uniqueCodes.length === 0) {
    return { ok: true as const, totalDiscountPkr: 0, breakdown: [], invalidMessages: [] as Array<{ code: string; message: string }> };
  }

  try {
    await connectMongo();
    const docs = await CouponModel.find({ code: { $in: uniqueCodes } }).lean();
    const docMap = new Map(docs.map((d) => [String(d.code).toUpperCase(), d]));

    const validRules: CouponRule[] = [];
    const invalidMessages: Array<{ code: string; message: string }> = [];

    for (const code of uniqueCodes) {
      const doc = docMap.get(code);
      if (!doc) {
        invalidMessages.push({ code, message: `${code}: That coupon code isn’t valid.` });
        continue;
      }
      const rule: CouponRule = {
        code,
        discountType: doc.discountType as "percent" | "fixed",
        discountValue: Number(doc.discountValue),
        minimumSpendPkr: Number(doc.minimumSpendPkr),
        maximumUses: Number(doc.maximumUses),
        usedCount: Number(doc.usedCount ?? 0),
        expiresAt: doc.expiresAt ? String(doc.expiresAt) : "2099-12-31T23:59:59.000Z",
        active: Boolean(doc.active),
      };
      const check = evaluateCouponRule(rule, data.subtotalPkr, rule.usedCount ?? 0);
      if (!check.ok) {
        invalidMessages.push({ code, message: `${code}: ${couponErrorMessage(check)}` });
        continue;
      }
      validRules.push(rule);
    }

    const stacked = calculateStackedCoupons(validRules, data.subtotalPkr);
    return {
      ok: true as const,
      totalDiscountPkr: stacked.totalDiscountPkr,
      breakdown: stacked.breakdown,
      invalidMessages,
    };
  } catch (err) {
    console.error("[evaluateStoreCoupons]", err);
    return {
      ok: false as const,
      error: "DATABASE_ERROR" as const,
      message: "Could not verify coupons right now. Please try again.",
    };
  }
}

export async function createCashOrder(payload: { data?: unknown } | unknown) {
  const parsed = orderSubmissionSchema.safeParse(unwrapPayload(payload));
  if (!parsed.success) {
    console.error("[createCashOrder] validation", parsed.error.flatten());
    return { ok: false as const, error: "SERVER_ERROR" };
  }
  const data = parsed.data;
  const ageMs = Date.now() - data.startedAt;
  if (data.website !== "" || ageMs < -60_000 || ageMs > 12 * 60 * 60 * 1000) {
    return { ok: false as const, error: "BOT_CHECK" };
  }

  const lines = [];
  let subtotalPkr = 0;
  try {
    await connectMongo();
  } catch (dbConnErr) {
    console.error("[createCashOrder] connectMongo failed", dbConnErr);
    return { ok: false as const, error: "SERVER_ERROR" };
  }

  for (const item of data.items) {
    // Prefer live MongoDB BookModel, fall back to static catalog-model
    const dbBook = (await BookModel.findOne({ slug: item.bookId }).lean().catch(() => null))
      ?? (await BookModel.findById(item.bookId).lean().catch(() => null));

    if (dbBook) {
      const basePrice = Number(dbBook.price ?? 0);
      const unitPrice = Math.round(basePrice + (item.format === "hardcover" ? HARDCOVER_EXTRA : 0));
      const baseStock = Number(dbBook.stock ?? 0);
      const formatStock = item.format === "hardcover" ? Math.floor(baseStock / 2) : baseStock;
      const isPreorder = dbBook.availability === "pre-order";
      const status = !isPreorder && formatStock <= 0 ? "out-of-stock" : isPreorder ? "pre-order" : "in-stock";
      if (status === "out-of-stock") {
        return { ok: false as const, error: "ITEM_UNAVAILABLE", bookId: item.bookId, format: item.format };
      }
      if (item.priceAtAdd !== unitPrice) {
        return { ok: false as const, error: "PRICE_CHANGED", bookId: item.bookId, format: item.format, currentPrice: unitPrice };
      }
      const quantityLimit = isPreorder ? 10 : formatStock;
      if (item.quantity > quantityLimit) {
        return { ok: false as const, error: "STOCK_CHANGED", bookId: item.bookId, format: item.format, available: quantityLimit };
      }
      subtotalPkr += unitPrice * item.quantity;
      lines.push({
        bookId: String(dbBook._id),
        slug: dbBook.slug,
        title: dbBook.title,
        author: dbBook.author,
        coverTone: (dbBook.tone ?? 1) as number,
        format: item.format,
        quantity: item.quantity,
        unitPricePkr: unitPrice,
        stockLimit: formatStock,
        isPreorder,
      });
      continue;
    }

    const resolved = getCartProductVariant(item.bookId, item.format);
    if (!resolved) {
      return { ok: false as const, error: "ITEM_UNAVAILABLE", bookId: item.bookId, format: item.format };
    }
    const { book, variant } = resolved;
    if (variant.status === "out-of-stock") {
      return { ok: false as const, error: "ITEM_UNAVAILABLE", bookId: item.bookId, format: item.format };
    }
    if (item.priceAtAdd !== variant.price) {
      return {
        ok: false as const,
        error: "PRICE_CHANGED",
        bookId: item.bookId,
        format: item.format,
        currentPrice: variant.price,
      };
    }
    const quantityLimit = variant.status === "pre-order" ? 10 : variant.stock;
    if (item.quantity > quantityLimit) {
      return {
        ok: false as const,
        error: "STOCK_CHANGED",
        bookId: item.bookId,
        format: item.format,
        available: quantityLimit,
      };
    }

    const unitPricePkr = Math.round(variant.price);
    subtotalPkr += unitPricePkr * item.quantity;
    lines.push({
      bookId: book._id,
      slug: book.slug,
      title: book.title,
      author: book.author,
      coverTone: book.tone,
      format: item.format,
      quantity: item.quantity,
      unitPricePkr,
      stockLimit: variant.stock,
      isPreorder: variant.status === "pre-order",
    });
  }

  const rawCodes =
    data.couponCodes && data.couponCodes.length > 0
      ? data.couponCodes
      : data.couponCode
        ? data.couponCode.split(",")
        : [];
  const requestedCodes = Array.from(
    new Set(rawCodes.map((c) => c.trim().toUpperCase()).filter(Boolean)),
  );

  const couponRules: CouponRule[] = [];
  const incrementedCodes: string[] = [];
  const rollbackCoupons = async () => {
    for (const code of incrementedCodes) {
      await CouponModel.updateOne({ code }, { $inc: { usedCount: -1 } }).catch(() => {});
    }
  };

  if (requestedCodes.length > 0) {
    const dbCoupons = await CouponModel.find({ code: { $in: requestedCodes } }).lean();
    const docMap = new Map(dbCoupons.map((d) => [String(d.code).toUpperCase(), d]));

    for (const code of requestedCodes) {
      const dbCoupon = docMap.get(code);
      if (!dbCoupon || !dbCoupon.active) {
        return { ok: false as const, error: "COUPON_INVALID" };
      }
      if (dbCoupon.expiresAt && Date.parse(String(dbCoupon.expiresAt)) <= Date.now()) {
        return { ok: false as const, error: "COUPON_EXPIRED" };
      }
      if (Number(dbCoupon.usedCount ?? 0) >= Number(dbCoupon.maximumUses)) {
        return { ok: false as const, error: "COUPON_LIMIT_REACHED" };
      }
      if (subtotalPkr < Number(dbCoupon.minimumSpendPkr)) {
        return { ok: false as const, error: "COUPON_MINIMUM_SPEND" };
      }
    }

    // Atomically reserve 1 use on each coupon so two customers cannot both take the last use.
    for (const code of requestedCodes) {
      const locked = await CouponModel.findOneAndUpdate(
        {
          code,
          active: true,
          $expr: { $lt: [{ $ifNull: ["$usedCount", 0] }, "$maximumUses"] },
        },
        { $inc: { usedCount: 1 } },
        { new: true },
      ).lean();

      if (!locked) {
        await rollbackCoupons();
        return { ok: false as const, error: "COUPON_LIMIT_REACHED" };
      }
      incrementedCodes.push(code);
      couponRules.push({
        code,
        discountType: locked.discountType as "percent" | "fixed",
        discountValue: Number(locked.discountValue),
        minimumSpendPkr: Number(locked.minimumSpendPkr),
        maximumUses: Number(locked.maximumUses),
        usedCount: Number(locked.usedCount ?? 0),
        expiresAt: locked.expiresAt ? String(locked.expiresAt) : "2099-12-31T23:59:59.000Z",
        active: Boolean(locked.active),
      });
    }
  }

  const _fwd = await getRequestHeader("cf-connecting-ip");
  const forwardedIp = _fwd?.split(",")[0]?.trim();
  const rawFingerprint = forwardedIp
    ? `ip:${forwardedIp}`
    : `guest:${data.contact.email.toLowerCase()}:${data.contact.phone}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawFingerprint));
  const fingerprintHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");

  try {
    void fingerprintHash;
    const stacked = calculateStackedCoupons(couponRules, subtotalPkr);
    const discount = stacked.totalDiscountPkr;

    let userId: string | null = null;
    try {
      const session = await getSession();
      if (session) userId = session.userId;
    } catch {
      /* guest checkout */
    }

    const paymentCode = toPaymentCode(data.paymentMethod ?? "cod");

    const orderInput = {
      idempotencyKey: data.idempotencyKey,
      userId,
      contact: {
        name: data.contact.name,
        email: data.contact.email,
        phone: data.contact.phone,
      },
      shippingAddress: {
        line1: data.shippingAddress.line1,
        line2: data.shippingAddress.line2,
        city: data.shippingAddress.city,
        province: data.shippingAddress.province,
        postalCode: data.shippingAddress.postalCode,
      },
      deliveryMethod: data.deliveryMethod,
      deliveryNotes: data.deliveryNotes,
      orderNote: data.orderNote,
      couponCode: stacked.breakdown.map((b) => b.code).join(", ") || null,
      appliedCoupons: stacked.breakdown,
      discount,
      paymentMethod: paymentCode,
      lines: lines.map((l) => ({
        bookId: String(l.bookId),
        format: l.format,
        quantity: l.quantity,
        unitPricePkr: l.unitPricePkr,
        slug: l.slug,
        title: l.title,
        author: l.author,
        coverTone: l.coverTone,
      })),
    };

    const result = await createOrderInDb(orderInput);

    if (!result.ok) {
      await rollbackCoupons();
      return {
        ok: false as const,
        error: result.error ?? "SERVER_ERROR",
        ...(result.bookId ? { bookId: result.bookId } : {}),
        ...(result.format ? { format: result.format } : {}),
        ...(result.available !== undefined ? { available: result.available } : {}),
      };
    }

    const payment = await initiatePayment(paymentCode, {
      orderNumber: result.orderNumber,
      orderId: result.orderId,
      totalPkr: result.totalPkr,
      customer: {
        name: data.contact.name,
        email: data.contact.email,
        phone: data.contact.phone,
      },
      returnUrl: `/order/${result.orderNumber}/confirmation`,
    });

    if (!payment.ok) {
      console.error("[payment]", payment.error, payment.message);
      if (paymentCode === "cod") {
        await sendOrderConfirmationWebhook({
          email: data.contact.email,
          name: data.contact.name,
          book: formatBookSummary(lines),
          price: result.totalPkr,
          orderId: result.orderNumber,
        });
        return {
          ok: true as const,
          orderNumber: result.orderNumber,
          totalPkr: result.totalPkr,
          paymentStatus: "pending",
          paymentMethod: paymentCode,
          clientSecret: undefined,
          redirectUrl: undefined,
          paymentReference: `COD-${result.orderNumber}`,
          paymentMessage: "Pay in cash when your books arrive.",
        };
      }
      await rollbackCoupons();
      await OrderModel.updateOne({ orderNumber: result.orderNumber }, { $set: { status: "cancelled" } }).catch(() => { });
      for (const l of lines) {
        if (!l.isPreorder) {
          await BookModel.updateOne({ slug: l.slug }, { $inc: { stock: l.quantity, sold: -l.quantity } }).catch(() => { });
        }
      }
      return { ok: false as const, error: "SERVER_ERROR" };
    }

    try {
      await OrderModel.updateOne(
        { orderNumber: result.orderNumber },
        {
          $set: {
            paymentStatus: payment.status,
            paymentIntentId: paymentCode === "stripe" ? payment.reference ?? null : null,
            transactionId: payment.reference ?? null,
          },
        },
      );
    } catch (e) {
      console.warn("[createCashOrder] could not update payment fields", e);
    }

    await sendOrderConfirmationWebhook({
      email: data.contact.email,
      name: data.contact.name,
      book: formatBookSummary(lines),
      price: result.totalPkr,
      orderId: result.orderNumber,
    });

    return {
      ok: true as const,
      orderNumber: result.orderNumber,
      totalPkr: result.totalPkr,
      paymentStatus: payment.status,
      paymentMethod: paymentCode,
      clientSecret: payment.clientSecret,
      redirectUrl: payment.redirectUrl,
      paymentReference: payment.reference,
      paymentMessage: payment.message,
    };
  } catch (err) {
    console.error("[createCashOrder]", err);
    await rollbackCoupons();
    return { ok: false as const, error: "SERVER_ERROR" };
  }
}

function couponErrorToOrderError(reason: string) {
  switch (reason) {
    case "expired": return "COUPON_EXPIRED";
    case "minimum-spend": return "COUPON_MINIMUM_SPEND";
    case "usage-limit": return "COUPON_LIMIT_REACHED";
    default: return "COUPON_INVALID";
  }
}

const abandonedCartSchema = z.object({
  email: z.string().email().optional(),
  name: z.string().optional(),
  items: z.array(
    z.object({
      bookId: z.string(),
      format: z.enum(["paperback", "hardcover"]),
      quantity: z.number().int().positive(),
      priceAtAdd: z.number().nonnegative(),
    }),
  ).min(1),
  cartUrl: z.string().optional(),
});

/**
 * Trigger the n8n abandoned-cart reminder webhook if a customer leaves items in their cart.
 * Uses the authenticated user's email/name when available, or falls back to any email/name provided.
 */
export async function notifyAbandonedCart(payload: { data?: unknown } | unknown) {
  const raw = payload && typeof payload === "object" && "data" in (payload as object)
    ? (payload as { data: unknown }).data
    : payload;
  const parsed = abandonedCartSchema.safeParse(raw);
  if (!parsed.success) return { ok: false as const, sent: false };

  const session = await getSession().catch(() => null);
  const email = parsed.data.email?.trim() || session?.email?.trim();
  if (!email) return { ok: false as const, sent: false, reason: "no_email" as const };

  const name = parsed.data.name?.trim() || session?.name?.trim() || "Reader";
  const resolvedItems = parsed.data.items.map((item) => {
    const resolved = getCartProductVariant(item.bookId, item.format);
    return {
      title: resolved?.book.title || "Book",
      quantity: item.quantity,
      unitPrice: resolved?.variant.price ?? item.priceAtAdd,
    };
  });
  const subtotal = resolvedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const itemCount = resolvedItems.reduce((sum, i) => sum + i.quantity, 0);

  const { sendAbandonedCartWebhook } = await import("@/lib/webhooks");
  const result = await sendAbandonedCartWebhook({
    email,
    name,
    book: formatBookSummary(resolvedItems),
    subtotal,
    itemCount,
    cartUrl: parsed.data.cartUrl || "/cart",
  });

  return { ok: true as const, ...result };
}