/**
 * File-backed demo order store used when MongoDB is unavailable.
 * Lets checkout succeed and admin order list / status updates still work in local/demo mode.
 */
import { promises as fs } from "fs";
import path from "path";

export type DemoOrder = {
  orderNumber: string;
  status: "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
  paymentStatus: "pending" | "paid" | "failed" | "refunded" | "awaiting_payment";
  paymentMethod: string;
  total: number;
  subtotal: number;
  shipping: number;
  discount: number;
  currency: string;
  guestEmail: string;
  guestPhone: string;
  guestName: string;
  isGuest: boolean;
  items: Array<{
    bookId: string;
    title: string;
    author: string;
    quantity: number;
    unitPrice: number;
    format: string;
    slug?: string;
  }>;
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    province?: string;
    postalCode?: string;
    country: string;
  };
  deliveryMethod?: string;
  deliveryNotes?: string;
  orderNote?: string;
  trackingNumber: string | null;
  createdAt: string;
  updatedAt: string;
  idempotencyKey?: string;
};

const STORE_PATH = path.join(process.cwd(), ".demo-orders.json");

async function readAll(): Promise<DemoOrder[]> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DemoOrder[]) : [];
  } catch {
    return [];
  }
}

async function writeAll(orders: DemoOrder[]): Promise<void> {
  try {
    await fs.writeFile(STORE_PATH, JSON.stringify(orders.slice(0, 200), null, 2), "utf8");
  } catch (e) {
    console.warn("[demo-orders] write failed", e);
  }
}

export async function saveDemoOrder(order: DemoOrder): Promise<void> {
  const all = await readAll();
  const idx = all.findIndex(
    (o) => o.orderNumber === order.orderNumber || (order.idempotencyKey && o.idempotencyKey === order.idempotencyKey),
  );
  if (idx >= 0) {
    all[idx] = { ...all[idx], ...order, updatedAt: new Date().toISOString() };
  } else {
    all.unshift(order);
  }
  await writeAll(all);
}

export async function listDemoOrders(opts?: {
  status?: string;
  limit?: number;
}): Promise<DemoOrder[]> {
  let all = await readAll();
  if (opts?.status && opts.status !== "all") {
    all = all.filter((o) => o.status === opts.status);
  }
  return all.slice(0, opts?.limit ?? 50);
}

export async function updateDemoOrder(
  orderNumber: string,
  patch: Partial<Pick<DemoOrder, "status" | "paymentStatus" | "trackingNumber">>,
): Promise<DemoOrder | null> {
  const all = await readAll();
  const idx = all.findIndex((o) => o.orderNumber === orderNumber);
  if (idx < 0) return null;
  all[idx] = {
    ...all[idx],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await writeAll(all);
  return all[idx];
}

export async function findDemoOrder(orderNumber: string): Promise<DemoOrder | null> {
  const all = await readAll();
  return all.find((o) => o.orderNumber === orderNumber) ?? null;
}
