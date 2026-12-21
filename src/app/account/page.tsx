"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Heart, MapPin, Package } from "lucide-react";
import { AccountLayout } from "@/components/account/AccountLayout";
import { useAuth } from "@/components/auth/AuthProvider";
import { useCart } from "@/components/home/cart";
import { fetchMyOrders } from "@/lib/order.functions";
import { getMyAddresses } from "@/lib/auth/actions";
import { formatPrice } from "@/lib/bookstore-data";
import type { Order } from "@/lib/models";

export default function AccountOverviewPage() {
  const { user } = useAuth();
  const { wishlist } = useCart();
  const [orders, setOrders] = useState<Order[]>([]);
  const [defaultAddr, setDefaultAddr] = useState<{ city: string; line1: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchMyOrders().catch(() => null),
      getMyAddresses().catch(() => null),
    ]).then(([ordRes, addrRes]) => {
      if (cancelled) return;
      if (ordRes?.ok) setOrders(ordRes.orders);
      if (addrRes?.ok && addrRes.addresses.length > 0) {
        const def = addrRes.addresses.find((a) => a.isDefault) ?? addrRes.addresses[0]!;
        setDefaultAddr({ city: def.city, line1: def.line1 });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const firstName = user?.name?.split(" ")[0] || "Reader";
  const latestOrder = orders[0];

  return (
    <AccountLayout
      title={`Good afternoon, ${firstName}`}
      subtitle="Here's a quiet look at your recent orders, saved addresses, and reading list."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link href="/account/orders" className="rounded-lg border border-border bg-card p-5 transition hover:shadow-paper">
          <Package className="size-5 text-primary" />
          <p className="mt-3 eyebrow">Latest order</p>
          <p className="mt-1 font-display text-2xl capitalize text-foreground">{latestOrder?.status ?? "No orders"}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {latestOrder ? `${latestOrder.orderNumber} · ${formatPrice(latestOrder.total)}` : "Start browsing"}
          </p>
        </Link>

        <Link href="/wishlist" className="rounded-lg border border-border bg-card p-5 transition hover:shadow-paper">
          <Heart className="size-5 text-primary" />
          <p className="mt-3 eyebrow">Reading list</p>
          <p className="mt-1 font-display text-2xl text-foreground">{wishlist.size} saved books</p>
          <p className="mt-1 text-xs text-muted-foreground">View your saved titles</p>
        </Link>

        <Link href="/account/addresses" className="rounded-lg border border-border bg-card p-5 transition hover:shadow-paper">
          <MapPin className="size-5 text-primary" />
          <p className="mt-3 eyebrow">Default address</p>
          <p className="mt-1 font-display text-2xl text-foreground">{defaultAddr?.city ?? "None saved"}</p>
          <p className="mt-1 truncate text-xs text-muted-foreground">{defaultAddr?.line1 ?? "Add a delivery address"}</p>
        </Link>
      </div>

      {latestOrder && (
        <div className="mt-8 rounded-lg border border-border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
            <div>
              <p className="eyebrow">Recent order</p>
              <h2 className="mt-1 font-display text-2xl text-foreground">{latestOrder.orderNumber}</h2>
            </div>
            <Link
              href={`/account/orders/${latestOrder.orderNumber}`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              Track &amp; view details <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
            <span>
              Placed {latestOrder.createdAt ? new Date(latestOrder.createdAt).toLocaleDateString("en-PK") : ""} ·{" "}
              {latestOrder.items.length} book{latestOrder.items.length === 1 ? "" : "s"}
            </span>
            <span className="rounded-sm bg-secondary px-2.5 py-1 text-xs font-medium capitalize text-foreground">
              {latestOrder.status}
            </span>
          </div>
        </div>
      )}
    </AccountLayout>
  );
}
