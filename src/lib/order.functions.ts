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
