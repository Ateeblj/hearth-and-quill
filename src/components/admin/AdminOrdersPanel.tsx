import { useEffect, useState } from "react";
import { useServerFn } from "@/lib/next-compat";
import { toast } from "sonner";
import { adminListOrders, adminUpdateOrder } from "@/lib/admin/admin.functions";
import { formatPrice } from "@/lib/constants";

type OrderRow = {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  total: number;
  guestEmail?: string;
  guestPhone?: string;
  accountName?: string;
  accountEmail?: string;
  deliveryMethod?: string;
  notes?: string;
  shippingAddress?: {
    fullName?: string;
    phone?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  createdAt?: string | Date;
  trackingNumber?: string | null;
  items: Array<{ title: string; quantity: number }>;
};

const STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"] as const;

export function AdminOrdersPanel() {
  const listOrders = useServerFn(adminListOrders);
  const updateOrder = useServerFn(adminUpdateOrder);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});

  const [loadError, setLoadError] = useState("");

  async function reload(status = filter) {
    setLoading(true);
    try {
      const res = await listOrders({
        data: { status: status === "all" ? undefined : status, limit: 50 },
      });
      setLoadError(res.ok ? "" : "Could not reach the database. Check MONGODB_URI and Atlas Network Access.");
      if (res.ok) {
        const list = res.orders as OrderRow[];
        setOrders(list);
        const t: Record<string, string> = {};
        list.forEach((o) => {
          t[o.orderNumber] = o.trackingNumber ?? "";
        });
        setTrackingDrafts(t);
      }
    } catch {
      setLoadError("Could not load orders.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function setStatus(orderNumber: string, status: string) {
    try {
      const res = await updateOrder({ data: { orderNumber, status: status as any } });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) => (o.orderNumber === orderNumber ? { ...o, status } : o)),
        );
        toast.success(`Order ${orderNumber} → ${status}`);
      } else {
        toast.error("Update failed (order may be mock data)");
      }
    } catch {
      toast.error("Update failed");
    }
  }

  async function markPaid(orderNumber: string) {
    try {
      const res = await updateOrder({
        data: { orderNumber, paymentStatus: "paid" },
      });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) =>
            o.orderNumber === orderNumber ? { ...o, paymentStatus: "paid" } : o,
          ),
        );
        toast.success("Marked paid");
      } else toast.error("Update failed");
    } catch {
      toast.error("Update failed");
    }
  }

  async function saveTracking(orderNumber: string) {
    try {
      const trackingNumber = (trackingDrafts[orderNumber] ?? "").trim() || null;
      const res = await updateOrder({ data: { orderNumber, trackingNumber } });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) => (o.orderNumber === orderNumber ? { ...o, trackingNumber } : o)),
        );
        toast.success("Tracking saved");
      } else toast.error("Could not save tracking");
    } catch {
      toast.error("Could not save tracking");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl">Orders</h1>
          <p className="text-xs text-muted-foreground">Update status and payment from the back office.</p>
        </div>
        <select
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            void reload(e.target.value);
          }}
          className="h-10 rounded-md border border-input bg-paper px-3 text-sm"
        >
          <option value="all">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading orders…</p>
      ) : loadError ? (
        <p className="text-sm text-destructive">{loadError}</p>
      ) : orders.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No orders yet. Place a test order from checkout.
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <div
              key={o.orderNumber}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-sm"
            >
              <div className="min-w-0">
                <p className="font-medium text-foreground">
                  {o.orderNumber} · {formatPrice(o.total)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {o.items.map((i) => `${i.title} × ${i.quantity}`).join(", ")}
                </p>
                <div className="my-1.5 space-y-0.5 text-xs">
                  <p className="font-medium text-foreground">
                    {o.shippingAddress?.fullName || o.accountName || "Name not provided"}
                  </p>
                  <p>Phone: {o.shippingAddress?.phone || o.guestPhone || "not provided"}</p>
                  <p>Email: {o.guestEmail || o.accountEmail || "not provided"}</p>
                  <p>
                    Address:{" "}
                    {[
                      o.shippingAddress?.line1,
                      o.shippingAddress?.line2,
                      o.shippingAddress?.city,
                      o.shippingAddress?.state,
                      o.shippingAddress?.postalCode,
                      o.shippingAddress?.country,
                    ]
                      .filter(Boolean)
                      .join(", ") || "not provided"}
                  </p>
                  <p className="text-muted-foreground">
                    {o.createdAt ? new Date(o.createdAt).toLocaleString("en-PK") : ""} · {o.deliveryMethod || "standard"} delivery
                  </p>
                  {o.notes && <p className="text-muted-foreground">Note: {o.notes}</p>}
                </div>
                <p className="text-xs text-muted-foreground">
                  Pay: {o.paymentMethod} ({o.paymentStatus})
                </p>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <input
                    value={trackingDrafts[o.orderNumber] ?? ""}
                    onChange={(e) =>
                      setTrackingDrafts((d) => ({ ...d, [o.orderNumber]: e.target.value }))
                    }
                    placeholder="Tracking #"
                    className="h-7 w-36 rounded border border-input bg-paper px-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void saveTracking(o.orderNumber)}
                    className="h-7 rounded border border-border px-2 text-xs hover:bg-secondary"
                  >
                    Save
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={o.status}
                  onChange={(e) => void setStatus(o.orderNumber, e.target.value)}
                  className="h-9 rounded-md border border-input bg-paper px-2 text-xs"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                {o.paymentStatus !== "paid" && (
                  <button
                    type="button"
                    onClick={() => void markPaid(o.orderNumber)}
                    className="h-9 rounded-md border border-border px-3 text-xs font-medium hover:bg-secondary"
                  >
                    Mark paid
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}