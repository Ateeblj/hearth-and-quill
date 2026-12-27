"use server";

import { z } from "zod";
import { getOrderByNumber, getOrdersForUser } from "./orders";
import { getSession } from "./auth/actions";
import { MOCK_ORDERS } from "./account-data";
import type { Order } from "./models";

const orderNumberSchema = z.object({ orderNumber: z.string().min(1).max(40) });

export async function fetchOrderByNumber(payload: { data?: unknown } | unknown) {
  const raw =
    payload && typeof payload === "object" && "data" in (payload as object)
      ? (payload as { data: unknown }).data
      : payload;
  const data = orderNumberSchema.parse(raw);
  const order = await getOrderByNumber(data.orderNumber);
  if (!order) return { ok: false as const, order: null };

  // Enforce ownership for user-owned orders; guest orders can be viewed by orderNumber on confirmation.
  if (order.userId) {
    const session = await getSession();
    if (!session || (String(order.userId) !== session.userId && session.role !== "admin")) {
      return { ok: false as const, order: null };
    }
  }
  return { ok: true as const, order, source: "db" as const };
}

export async function fetchMyOrders() {
  const session = await getSession();

  if (!session) {
    return { ok: false as const, orders: [] as Order[], reason: "unauthorized" as const };
  }

  const orders = await getOrdersForUser(session.userId);
  return { ok: true as const, orders, source: "db" as const };
}

function mockToOrder(mock: (typeof MOCK_ORDERS)[number]): Order {
  return {
    _id: mock.orderNumber,
    orderNumber: mock.orderNumber,
    userId: null,
    isGuest: true,
    guestEmail: "",
    guestPhone: "",
    items: mock.items.map((i, idx) => ({
      bookId: `mock-${idx}`,
      slug: i.title.toLowerCase().replace(/\s+/g, "-"),
      title: i.title,
      author: i.author,
      coverImage: "",
      format: i.format.toLowerCase(),
      quantity: i.qty,
      unitPrice: i.price,
      lineTotal: i.price * i.qty,
    })),
    subtotal: mock.subtotal,
    discount: 0,
    shipping: mock.shipping,
    total: mock.total,
    currency: "PKR",
    deliveryMethod: "standard",
    shippingAddress: {
      fullName: "Customer",
      phone: "",
      line1: mock.shippingAddress,
      line2: "",
      city: "",
      state: "",
      postalCode: "",
      country: "Pakistan",
    },
    paymentMethod: "cod",
    paymentStatus: "pending",
    status: mapMockStatus(mock.status),
    notes: "",
    couponCode: null,
    trackingNumber: null,
    createdAt: mock.date,
  };
}

function mapMockStatus(
  s: string,
): "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled" {
  const map: Record<string, "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled"> = {
    Received: "pending",
    Confirmed: "confirmed",
    Packed: "processing",
    Shipped: "shipped",
    Delivered: "delivered",
    Cancelled: "cancelled",
  };
  return map[s] || "confirmed";
}

export async function cancelMyOrder(orderNumber: string) {
  const { getSession } = await import("@/lib/auth/actions");
  const { connectMongo } = await import("@/lib/mongodb");
  const { BookModel, CouponModel, OrderModel } = await import("@/lib/models");
  const { isValidObjectId } = await import("mongoose");
  const session = await getSession();
  if (!session) return { ok: false as const, error: "Please sign in." };
  await connectMongo();
  // One atomic update, so stock is never restored twice.
  const order: any = await OrderModel.findOneAndUpdate(
    { orderNumber: String(orderNumber), userId: session.userId, status: { $in: ["pending", "confirmed"] }, paymentStatus: { $ne: "paid" } },
    { $set: { status: "cancelled" } },
    { new: true },
  ).lean();
  if (!order) return { ok: false as const, error: "This order can no longer be cancelled. Please contact us." };
  for (const item of order.items ?? order.lines ?? []) {
    const filter = isValidObjectId(item.bookId) ? { _id: item.bookId } : { slug: item.slug ?? item.bookId };
    await BookModel.updateOne(filter, { $inc: { stock: item.quantity, sold: -item.quantity } });
  }
  const codes: string[] = order.couponCodes?.length ? order.couponCodes : String(order.couponCode ?? "").split(",");
  for (const code of codes.map((c) => c.trim()).filter(Boolean)) {
    await CouponModel.updateOne({ code, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
  }
  return { ok: true as const };
}
