"use client";

import { cancelMyOrder } from "@/lib/order.functions";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Circle } from "lucide-react";
import { AccountLayout } from "@/components/account/AccountLayout";
import { fetchOrderByNumber } from "@/lib/order.functions";
import { formatPrice } from "@/lib/constants";
import type { Order } from "@/lib/models";

const STEPS = ["pending", "confirmed", "processing", "shipped", "delivered"] as const;

function labelStatus(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function OrderDetailPage() {
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = params.orderNumber;
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetchOrderByNumber({ data: { orderNumber } });
        if (cancelled) return;
        if (res.ok && res.order) setOrder(res.order);
        else setNotFound(true);
      } catch {
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [orderNumber]);

  if (loading) {
    return (
      <AccountLayout title="Order" subtitle="Loading…">
        <p className="text-sm text-muted-foreground">Loading order details…</p>
      </AccountLayout>
    );
  }

  if (notFound || !order) {
    return (
      <AccountLayout title="Order not found" subtitle="We couldn’t find that order.">
        <Link
          href="/account/orders"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Back to orders
        </Link>
      </AccountLayout>
    );
  }

  const currentIdx = STEPS.indexOf(order.status as (typeof STEPS)[number]);
  const paymentLabel =
    order.paymentMethod === "cod"
      ? "Cash on Delivery"
      : order.paymentMethod === "easypaisa"
        ? "EasyPaisa"
        : order.paymentMethod === "stripe"
          ? "Card"
          : order.paymentMethod;

  return (
    <AccountLayout
      title={`Order ${order.orderNumber}`}
      subtitle={`Placed ${
        order.createdAt
          ? new Date(order.createdAt).toLocaleDateString("en-PK", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : ""
      } · ${paymentLabel}`}
    >
      <Link
        href="/account/orders"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to orders
      </Link>

      <div className="rounded-lg border border-border bg-card p-6">
        <p className="eyebrow">Status</p>
        <ol className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {STEPS.map((step, idx) => {
            const done = order.status === "cancelled" ? false : currentIdx >= idx;
            return (
              <li key={step} className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5">
                  {done ? (
                    <CheckCircle2 className="size-4 text-accent" />
                  ) : (
                    <Circle className="size-4 text-border" />
                  )}
                  <span className={`text-sm font-medium ${done ? "text-foreground" : "text-muted-foreground"}`}>
                    {labelStatus(step)}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
        {order.status === "cancelled" && (
          <p className="mt-3 text-sm text-destructive">This order was cancelled.</p>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-6">
          <p className="eyebrow">Items</p>
          <ul className="mt-4 space-y-3">
            {order.items.map((item) => (
              <li key={`${item.bookId}-${item.format}`} className="flex justify-between gap-3 text-sm">
                <div>
                  <p className="font-medium text-foreground">{item.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.author} · {item.format} · ×{item.quantity}
                  </p>
                  {order.status !== "cancelled" && (
                    <a href={`/shop/${(item as { slug?: string }).slug ?? item.bookId}#write-review`} className="text-xs underline">Write a review</a>
                  )}
                </div>
                <span className="tabular-nums">{formatPrice(item.lineTotal)}</span>
              </li>
            ))}
          </ul>
          {(order.status === "pending" || order.status === "confirmed") && (
            <button
              type="button"
              className="mt-4 rounded-md border border-destructive px-4 py-2 text-sm text-destructive"
              onClick={async () => {
                if (!window.confirm("Cancel this order?")) return;
                try {
                  const res = await cancelMyOrder(order.orderNumber);
                  if (res.ok) window.location.reload();
                  else window.alert(res.error);
                } catch {
                  window.alert("Could not cancel the order. Please try again.");
                }
              }}
            >
              Cancel order
            </button>
          )}
          <div className="mt-4 space-y-1 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums">{formatPrice(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Discount</span>
                <span className="tabular-nums">−{formatPrice(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Shipping</span>
              <span className="tabular-nums">
                {order.shipping === 0 ? "Free" : formatPrice(order.shipping)}
              </span>
            </div>
            <div className="flex justify-between font-medium">
              <span>Total</span>
              <span className="tabular-nums">{formatPrice(order.total)}</span>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-6">
          <p className="eyebrow">Delivery</p>
          <div className="mt-4 space-y-1 text-sm">
            <p className="font-medium">{order.shippingAddress.fullName}</p>
            <p className="text-muted-foreground">{order.shippingAddress.line1}</p>
            {order.shippingAddress.line2 && (
              <p className="text-muted-foreground">{order.shippingAddress.line2}</p>
            )}
            <p className="text-muted-foreground">
              {[order.shippingAddress.city, order.shippingAddress.state, order.shippingAddress.postalCode]
                .filter(Boolean)
                .join(", ")}
            </p>
            <p className="text-muted-foreground">{order.shippingAddress.phone}</p>
            <p className="mt-3 text-xs text-muted-foreground">
              Method: {order.deliveryMethod === "express" ? "Express" : "Standard"}
            </p>
            {order.trackingNumber && (
              <p className="text-xs text-muted-foreground">Tracking: {order.trackingNumber}</p>
            )}
          </div>
        </div>
      </div>
    </AccountLayout>
  );
}
