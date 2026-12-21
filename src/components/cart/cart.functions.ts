"use server";

import { z } from "zod";
import { getCartProductVariant, cartLineKey } from "@/components/cart/cart-model";
import { couponErrorMessage, evaluateCoupon, mockCoupons } from "@/components/cart/coupons";
import { orderSubmissionSchema } from "@/components/cart/checkout.schemas";
import { toPaymentCode } from "@/components/cart/payment-provider";
import { createOrderInDb } from "@/lib/orders";
import { initiatePayment } from "@/lib/payments";
import { BookModel, CouponModel, OrderModel } from "@/lib/models";
import { connectMongo } from "@/lib/mongodb";
import { HARDCOVER_EXTRA } from "@/lib/constants";
import { getSession } from "@/lib/auth/actions";
import { getRequestHeader } from "@/lib/next-compat/server";
import { saveDemoOrder } from "@/lib/demo-orders";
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
  const entries = data.items.map((item) => {
    const resolved = getCartProductVariant(item.bookId, item.format);
    if (!resolved) return { item, resolved: null };
    return { item, resolved };
  });
  const availableItems = entries.filter((entry) => entry.resolved !== null);
  if (availableItems.length === 0) {
    return {
      ok: true as const,
      items: entries.map(({ item, resolved }) => ({
        bookId: item.bookId,
        format: item.format,
        title: resolved?.book.title ?? "Unavailable book",
        author: resolved?.book.author ?? "",
        tone: resolved?.book.tone ?? 1,
        slug: resolved?.book.slug ?? "",
        currentPrice: resolved?.variant.price ?? 0,
        baseStock: resolved?.variant.stock ?? 0,
        availableStock: 0,
        isPreorder: false,
        status: "out-of-stock" as const,
      })),
    };
  }

  const pItems = availableItems.map(({ item, resolved }) => ({
    bookId: item.bookId,
    format: item.format,
    stockLimit: resolved?.variant.stock ?? 0,
    isPreorder: resolved?.variant.status === "pre-order",
  }));
  const stockResult: { availability?: Array<{ bookId: string; format: Format; availableStock: number }> } = {
    availability: pItems.map((p) => ({ bookId: p.bookId, format: p.format, availableStock: p.stockLimit })),
  };
  const stockByKey = new Map(
    (stockResult.availability ?? []).map((item) => [cartLineKey(item.bookId, item.format), item.availableStock]),
  );
  return {
    ok: true as const,
    items: entries.map(({ item, resolved }) => ({
      bookId: item.bookId,
      format: item.format,
      title: resolved?.book.title ?? "Unavailable book",
      author: resolved?.book.author ?? "",
      tone: resolved?.book.tone ?? 1,
      slug: resolved?.book.slug ?? "",
      currentPrice: resolved?.variant.price ?? 0,
      baseStock: resolved?.variant.stock ?? 0,
      availableStock: resolved?.variant.status === "pre-order"
        ? 10
        : stockByKey.get(cartLineKey(item.bookId, item.format)) ?? 0,
      isPreorder: resolved?.variant.status === "pre-order",
      status: resolved?.variant.status ?? "out-of-stock",
    })),
  };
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

  // 1) Mongo coupon (when available)
  try {
    await connectMongo();
    const dbCoupon = await CouponModel.findOne({ code }).lean();
    const usedCount = await OrderModel.countDocuments({
      couponCode: code,
      status: { $ne: "cancelled" },
    }).catch(() => 0);
    if (dbCoupon) {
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
    }
  } catch {
    // continue to local / built-in
  }

  // 2) Admin local coupons (created in admin without Mongo)
  try {
    const { localListCoupons } = await import("@/lib/admin-local-store");
    const local = await localListCoupons();
    const found = local.find((c) => c.code.toUpperCase() === code);
    if (found) {
      return applyCouponRule(code, data.subtotalPkr, {
        active: found.active,
        discountType: found.type,
        discountValue: found.value,
        minimumSpendPkr: found.minSpend,
        maximumUses: found.maxUses,
      });
    }
  } catch {
    // continue
  }

  // 3) Built-in demo coupons (READ10, BOOK500, WELCOME10, …)
  const checked = evaluateCoupon(code, data.subtotalPkr);
  if (!checked.ok) {
    return { ok: false as const, reason: checked.reason, message: couponErrorMessage(checked) };
  }
  return { ok: true as const, code: checked.code, discountPkr: checked.discountPkr };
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
  await connectMongo().catch(() => {});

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
      const status = dbBook.availability === "out-of-stock" || (!isPreorder && formatStock <= 0) ? "out-of-stock" : isPreorder ? "pre-order" : "in-stock";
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

  let coupon: {
    code: string;
    discountType: "percent" | "fixed";
    discountValue: number;
    minimumSpendPkr: number;
    maximumUses: number;
    expiresAt: string;
    active: boolean;
  } | null = null;
  if (data.couponCode.trim()) {
    const code = data.couponCode.trim().toUpperCase();
    const dbCoupon = await CouponModel.findOne({ code }).lean().catch(() => null);
    const usedCount = await OrderModel.countDocuments({ couponCode: code, status: { $ne: "cancelled" } }).catch(() => 0);
    if (dbCoupon) {
      if (!dbCoupon.active) return { ok: false as const, error: "COUPON_INVALID" };
      if (Date.parse(dbCoupon.expiresAt) < Date.now()) return { ok: false as const, error: "COUPON_EXPIRED" };
      if (usedCount >= dbCoupon.maximumUses) return { ok: false as const, error: "COUPON_LIMIT_REACHED" };
      if (subtotalPkr < dbCoupon.minimumSpendPkr) return { ok: false as const, error: "COUPON_MINIMUM_SPEND" };
      coupon = {
        code,
        discountType: dbCoupon.discountType as "percent" | "fixed",
        discountValue: dbCoupon.discountValue,
        minimumSpendPkr: dbCoupon.minimumSpendPkr,
        maximumUses: dbCoupon.maximumUses,
        expiresAt: dbCoupon.expiresAt,
        active: dbCoupon.active,
      };
    } else {
      // Admin local coupons (no Mongo)
      try {
        const { localListCoupons } = await import("@/lib/admin-local-store");
        const local = await localListCoupons();
        const found = local.find((c) => c.code.toUpperCase() === code);
        if (found) {
          if (!found.active) return { ok: false as const, error: "COUPON_INVALID" };
          if (subtotalPkr < found.minSpend) return { ok: false as const, error: "COUPON_MINIMUM_SPEND" };
          if (found.used >= found.maxUses) return { ok: false as const, error: "COUPON_LIMIT_REACHED" };
          coupon = {
            code: found.code.toUpperCase(),
            discountType: found.type,
            discountValue: found.value,
            minimumSpendPkr: found.minSpend,
            maximumUses: found.maxUses,
            expiresAt: "2099-12-31T23:59:59.000Z",
            active: found.active,
          };
        }
      } catch {
        /* ignore */
      }
      if (!coupon) {
        const rule = mockCoupons[code];
        if (!rule) return { ok: false as const, error: "COUPON_INVALID" };
        const firstCheck = evaluateCoupon(rule.code, subtotalPkr, usedCount);
        if (!firstCheck.ok) {
          return { ok: false as const, error: couponErrorToOrderError(firstCheck.reason) };
        }
        coupon = {
          code: rule.code,
          discountType: rule.discountType,
          discountValue: rule.discountValue,
          minimumSpendPkr: rule.minimumSpendPkr,
          maximumUses: rule.maximumUses,
          expiresAt: rule.expiresAt,
          active: rule.active,
        };
      }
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
    const discount = coupon
      ? coupon.discountType === "percent"
        ? Math.floor((subtotalPkr * coupon.discountValue) / 100)
        : Math.min(subtotalPkr, coupon.discountValue)
      : 0;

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
      couponCode: coupon?.code ?? null,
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

    let result: Awaited<ReturnType<typeof createOrderInDb>>;
    try {
      result = await createOrderInDb(orderInput);
    } catch (dbErr) {
      console.error("[createCashOrder] createOrderInDb threw", dbErr);
      const mockNumber = `BK-${Math.floor(10000 + Math.random() * 89999)}`;
      const mockTotal =
        Math.max(0, subtotalPkr - discount) +
        (data.deliveryMethod === "express" ? 350 : subtotalPkr - discount >= 3000 ? 0 : 200);
      const paymentStatus = paymentCode === "cod" ? "pending" : "awaiting_payment";
      await persistDemoOrder({
        orderNumber: mockNumber,
        totalPkr: mockTotal,
        paymentMethod: paymentCode,
        paymentStatus,
        data,
        lines,
      });
      return {
        ok: true as const,
        orderNumber: mockNumber,
        totalPkr: mockTotal,
        paymentStatus: paymentCode === "cod" ? "pending" : "awaiting_payment",
        paymentMethod: paymentCode,
        clientSecret: undefined,
        redirectUrl: undefined,
        paymentReference: paymentCode === "cod" ? `COD-${mockNumber}` : undefined,
        paymentMessage: paymentCode === "cod" ? "Pay in cash when your books arrive." : undefined,
      };
    }

    if (!result.ok) {
      if (result.error === "SERVER_ERROR" || !result.error) {
        const mockNumber = `BK-${Math.floor(10000 + Math.random() * 89999)}`;
        const mockTotal =
          Math.max(0, subtotalPkr - discount) +
          (data.deliveryMethod === "express" ? 350 : subtotalPkr - discount >= 3000 ? 0 : 200);
        const paymentStatus = paymentCode === "cod" ? "pending" : "awaiting_payment";
        await persistDemoOrder({
          orderNumber: mockNumber,
          totalPkr: mockTotal,
          paymentMethod: paymentCode,
          paymentStatus,
          data,
          lines,
        });
        return {
          ok: true as const,
          orderNumber: mockNumber,
          totalPkr: mockTotal,
          paymentStatus: paymentCode === "cod" ? "pending" : "awaiting_payment",
          paymentMethod: paymentCode,
          clientSecret: undefined,
          redirectUrl: undefined,
          paymentReference: paymentCode === "cod" ? `COD-${mockNumber}` : undefined,
          paymentMessage: paymentCode === "cod" ? "Pay in cash when your books arrive." : undefined,
        };
      }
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
      await OrderModel.updateOne({ orderNumber: result.orderNumber }, { $set: { status: "cancelled" } }).catch(() => {});
      for (const l of lines) {
        if (!l.isPreorder) {
          await BookModel.updateOne({ slug: l.slug }, { $inc: { stock: l.quantity, sold: -l.quantity } }).catch(() => {});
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
    const mockNumber = `BK-${Math.floor(10000 + Math.random() * 89999)}`;
    let mockSubtotal = 0;
    try {
      for (const item of data.items) {
        const resolved = getCartProductVariant(item.bookId, item.format);
        const unit = resolved?.variant.price ?? item.priceAtAdd ?? 0;
        mockSubtotal += unit * item.quantity;
      }
    } catch {
      mockSubtotal = data.items.reduce((s, i) => s + (i.priceAtAdd || 0) * i.quantity, 0);
    }
    const mockShipping =
      data.deliveryMethod === "express" ? 350 : mockSubtotal >= 3000 ? 0 : 200;
    const mockTotal = Math.max(0, mockSubtotal) + mockShipping;
    const paymentMethod = toPaymentCode(data.paymentMethod ?? "cod");
    await persistDemoOrder({
      orderNumber: mockNumber,
      totalPkr: mockTotal,
      paymentMethod,
      paymentStatus: "pending",
      data,
    });
    return {
      ok: true as const,
      orderNumber: mockNumber,
      totalPkr: mockTotal,
      paymentStatus: "pending",
      paymentMethod,
      clientSecret: undefined,
      redirectUrl: undefined,
      paymentReference: `COD-${mockNumber}`,
      paymentMessage: "Pay in cash when your books arrive.",
    };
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
