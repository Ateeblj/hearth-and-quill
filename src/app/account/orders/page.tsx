"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { AccountLayout } from "@/components/account/AccountLayout";
import { fetchMyOrders } from "@/lib/order.functions";
import { formatPrice } from "@/lib/constants";
import type { Order } from "@/lib/models";

type StatusFilter = "All" | "confirmed" | "shipped" | "delivered" | "cancelled" | "pending" | "processing";

const STATUSES: StatusFilter[] = ["All", "pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

function labelStatus(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function AccountOrdersPage() {
  const [status, setStatus] = useState<StatusFilter>("All");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetchMyOrders();
        if (!cancelled && res.ok) setOrders(res.orders);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(
    () => (status === "All" ? orders : orders.filter((o) => o.status === status)),
    [orders, status],
  );

  return (
    <AccountLayout title="Your Orders" subtitle="Review past parcels, download invoices, or reorder favourites.">
      <div className="mb-6 flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            className={`h-10 rounded-md border px-3.5 text-sm transition ${
              status === s
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-paper text-foreground hover:bg-secondary"
            }`}
          >
            {s === "All" ? "All" : labelStatus(s)}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading orders…</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-paper p-10 text-center">
          <p className="font-display text-2xl">
            {orders.length === 0 ? "No orders yet" : `No orders with status “${labelStatus(status)}”`}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {orders.length === 0 ? "When you place an order, it will appear here." : "Try another filter or browse our shelves."}
          </p>
          <Link
            href="/shop"
            className="mt-4 inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Browse books
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => (
            <article
              key={order.orderNumber}
              className="rounded-lg border border-border bg-card p-5 transition hover:shadow-paper"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div>
                  <p className="font-display text-xl text-foreground">{order.orderNumber}</p>
                  <p className="text-xs text-muted-foreground">
                    Placed{" "}
                    {order.createdAt
                      ? new Date(order.createdAt).toLocaleDateString("en-PK", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-sm bg-secondary px-2.5 py-1 text-xs font-medium text-foreground">
                    {labelStatus(order.status)}
                  </span>
                  <span className="text-sm font-medium text-foreground">{formatPrice(order.total)}</span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <div className="text-sm">
                  <p className="font-medium text-foreground">
                    {order.items[0]?.title}
                    {order.items.length > 1 ? ` + ${order.items.length - 1} more` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {order.paymentMethod === "cod" ? "Cash on Delivery" : order.paymentMethod} ·{" "}
                    {order.items.reduce((n, i) => n + i.quantity, 0)} item
                    {order.items.reduce((n, i) => n + i.quantity, 0) === 1 ? "" : "s"}
                  </p>
                </div>

                <Link
                  href={`/account/orders/${order.orderNumber}`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-paper px-3.5 text-sm font-medium text-foreground hover:border-primary hover:text-primary"
                >
                  View details <ArrowRight className="size-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </AccountLayout>
  );
}
