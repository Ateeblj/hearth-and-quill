"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  AlertTriangle,
  BookOpen,
  Boxes,
  FileText,
  FolderKanban,
  LayoutDashboard,
  MessageSquare,
  Package,
  Percent,
  Plus,
  Settings,
  Star,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { CATEGORIES, formatPrice, getBooks } from "@/lib/bookstore-data";
import { AdminBooksPanel } from "@/components/admin/AdminBooksPanel";
import { AdminInventoryPanel } from "@/components/admin/AdminInventoryPanel";
import { AdminOrdersPanel } from "@/components/admin/AdminOrdersPanel";
import { ADMIN_SALES_SERIES } from "@/lib/support-admin-data";
import {
  adminCreateCategory,
  adminCreateCoupon,
  adminDashboardStats,
  adminDeleteCategory,
  adminDeleteCoupon,
  adminDeleteMessage,
  adminDeleteReview,
  adminGetStoreSettings,
  adminListCategories,
  adminListCoupons,
  adminListCustomers,
  adminListMessages,
  adminListReviews,
  adminSaveStoreSettings,
  adminToggleCategoryFeatured,
  adminToggleCoupon,
  adminUpdateMessageStatus,
  adminUpdateReviewStatus,
} from "@/lib/admin/admin.functions";

type AdminTab =
  | "dashboard"
  | "books"
  | "categories"
  | "inventory"
  | "orders"
  | "customers"
  | "discounts"
  | "reviews"
  | "messages"
  | "content"
  | "settings";

type CatRow = { slug: string; name: string; order: number; count: number; featured: boolean };
type CustomerRow = { id: string; name: string; email: string; orders: number; spent: number; note: string };
type CouponRow = { code: string; type: "percent" | "fixed"; value: number; minSpend: number; used: number; maxUses: number; active: boolean };
type ReviewRow = { id: string; bookTitle: string; author: string; rating: number; text: string; status: "Pending" | "Approved" | "Hidden" };
type MessageRow = { id: string; kind: string; from: string; subject: string; date: string; status: string };
type RecentOrder = { orderNumber: string; createdAt?: string | Date; paymentMethod: string; total: number; status: string };

const ADMIN_NAV: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "books", label: "Books", icon: BookOpen },
  { id: "categories", label: "Categories", icon: FolderKanban },
  { id: "inventory", label: "Inventory", icon: Boxes },
  { id: "orders", label: "Orders", icon: Package },
  { id: "customers", label: "Customers", icon: Users },
  { id: "discounts", label: "Discounts", icon: Percent },
  { id: "reviews", label: "Reviews", icon: Star },
  { id: "messages", label: "Messages & Requests", icon: MessageSquare },
  { id: "content", label: "Content", icon: FileText },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, isLoading, isAuthenticated } = useAuth();
  const [tab, setTab] = useState<AdminTab>("dashboard");
  const [range, setRange] = useState<"7d" | "30d" | "90d">("7d");

  const [stats, setStats] = useState({ books: 0, lowStock: 0, orders: 0, revenuePkr: 0 });
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [announcement, setAnnouncement] = useState("Free delivery on orders over Rs. 3,500 · Dispatched within 24 hours");
  const [categories, setCategories] = useState<CatRow[]>(() =>
    CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, order: c.order, count: c.count, featured: c.featured })),
  );
  const [newCatName, setNewCatName] = useState("");
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [newCoupon, setNewCoupon] = useState({ code: "", value: "", minSpend: "0" });
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [settings, setSettings] = useState<{ freeShipping: string; codFee: string }>({
    freeShipping: "3500",
    codFee: "0",
  });

  useEffect(() => {
    if (!isLoading && (!isAuthenticated || !user)) {
      router.replace("/login?redirect=/admin");
    }
  }, [isLoading, isAuthenticated, user, router]);

  useEffect(() => {
    if (!isAuthenticated || user?.role !== "admin") return;
    let cancelled = false;
    (async () => {
      try {
        const [dash, cats, custs, coups, revs, msgs, st] = await Promise.all([
          adminDashboardStats().catch(() => null),
          adminListCategories().catch(() => null),
          adminListCustomers().catch(() => null),
          adminListCoupons().catch(() => null),
          adminListReviews().catch(() => null),
          adminListMessages().catch(() => null),
          adminGetStoreSettings().catch(() => null),
        ]);
        if (cancelled) return;
        if (dash?.ok) {
          setStats(dash.stats);
          setRecentOrders(dash.recentOrders as RecentOrder[]);
        }
        if (cats?.ok) setCategories(cats.categories as CatRow[]);
        if (custs?.ok) setCustomers(custs.customers as CustomerRow[]);
        if (coups?.ok) setCoupons(coups.coupons as CouponRow[]);
        if (revs?.ok) setReviews(revs.reviews as ReviewRow[]);
        if (msgs?.ok) setMessages(msgs.messages as MessageRow[]);
        if (st?.ok) {
          setAnnouncement(st.announcement);
          setSettings({ freeShipping: st.freeShipping, codFee: st.codFee });
        }
      } catch {
        /* non-fatal */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user?.role]);

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <p className="text-sm text-muted-foreground">Checking access…</p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <p className="text-sm text-muted-foreground">Redirecting to login…</p>
      </div>
    );
  }

  if (user.role !== "admin") {
    return (
      <div className="container-page flex min-h-[50vh] flex-col items-center justify-center gap-4 py-12 text-center">
        <h1 className="font-display text-2xl">Admin access required</h1>
        <p className="text-sm text-muted-foreground">Your account does not have permission to view this area.</p>
        <Link href="/account" className="text-sm font-medium text-primary underline underline-offset-4">
          Back to account
        </Link>
      </div>
    );
  }

  const books = getBooks();
  const series = ADMIN_SALES_SERIES[range];
  const maxVal = Math.max(...series.map((s) => s.value), 1);

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-2 lg:hidden">
        {ADMIN_NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border px-3 text-xs font-medium ${
              tab === id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-paper text-foreground"
            }`}
          >
            <Icon className="size-3.5" /> {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <div className="rounded-lg border border-border bg-card p-3">
            <div className="border-b border-border px-2 pb-3 pt-1">
              <p className="eyebrow">Back office</p>
              <p className="font-display text-xl text-foreground">Hearth &amp; Quill</p>
              <p className="text-[0.7rem] text-muted-foreground">Role: Admin · Live DB</p>
            </div>
            <nav aria-label="Admin sections" className="mt-2 flex flex-col gap-0.5">
              {ADMIN_NAV.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`flex h-9 items-center gap-2.5 rounded-md px-2.5 text-left text-xs font-medium transition ${
                    tab === id ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-secondary"
                  }`}
                >
                  <Icon className="size-4 shrink-0" /> {label}
                </button>
              ))}
            </nav>
          </div>
        </aside>

        <section className="min-w-0 space-y-6">
          {tab === "dashboard" && (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  ["Total revenue", formatPrice(stats.revenuePkr), "Non-cancelled orders"],
                  ["Total orders", String(stats.orders), "All time"],
                  ["Catalog titles", String(stats.books || books.length), "Active books"],
                  ["Low stock alerts", `${stats.lowStock} titles`, "5 copies or fewer"],
                ].map(([label, val, sub]) => (
                  <div key={label} className="rounded-lg border border-border bg-card p-4">
                    <p className="eyebrow">{label}</p>
                    <p className="mt-1 font-display text-2xl font-medium text-foreground">{val}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-border bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="eyebrow">Revenue</p>
                    <h1 className="font-display text-2xl text-foreground">Sales overview</h1>
                  </div>
                  <div className="flex gap-1">
                    {(["7d", "30d", "90d"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRange(r)}
                        className={`h-8 rounded border px-2.5 text-xs ${
                          range === r ? "border-primary bg-primary text-primary-foreground" : "border-border bg-paper"
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-6 flex h-44 items-end gap-3">
                  {series.map((pt) => (
                    <div key={pt.label} className="flex flex-1 flex-col items-center gap-1.5">
                      <span className="text-[0.7rem] text-muted-foreground">{pt.value}</span>
                      <div
                        className="w-full rounded-t-sm bg-primary/80 transition-all"
                        style={{ height: `${Math.max(12, Math.round((pt.value / maxVal) * 120))}px` }}
                      />
                      <span className="text-xs text-muted-foreground">{pt.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-lg border border-border bg-card p-5">
                  <p className="eyebrow">Recent orders</p>
                  {recentOrders.length === 0 ? (
                    <p className="mt-3 text-xs text-muted-foreground">No database orders yet.</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-border text-sm">
                      {recentOrders.map((o) => (
                        <li key={o.orderNumber} className="flex items-center justify-between py-2.5">
                          <div>
                            <p className="font-medium text-foreground">{o.orderNumber}</p>
                            <p className="text-xs text-muted-foreground">
                              {o.createdAt ? new Date(o.createdAt).toLocaleDateString("en-PK") : ""} · {o.paymentMethod}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-medium">{formatPrice(o.total)}</p>
                            <span className="text-xs text-muted-foreground">{o.status}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-lg border border-border bg-card p-5">
                  <p className="eyebrow flex items-center gap-1.5">
                    <AlertTriangle className="size-3.5 text-primary" /> Low stock alerts
                  </p>
                  <ul className="mt-3 divide-y divide-border text-sm">
                    {books
                      .filter((b) => b.stock <= 5)
                      .slice(0, 8)
                      .map((b) => (
                        <li key={b._id} className="flex items-center justify-between py-2.5">
                          <div>
                            <p className="font-medium text-foreground">{b.title}</p>
                            <p className="text-xs text-muted-foreground">{b.author}</p>
                          </div>
                          <span className="rounded-sm bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
                            {b.stock} left
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>
              </div>
            </>
          )}

          {tab === "books" && <AdminBooksPanel />}

          {tab === "categories" && (
            <div className="rounded-lg border border-border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-2xl">Categories</h1>
                <div className="flex gap-2">
                  <input
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="New category name"
                    className="h-9 w-44 rounded-md border border-input bg-paper px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const name = newCatName.trim();
                      if (!name) {
                        toast.error("Enter a category name");
                        return;
                      }
                      const res = await adminCreateCategory({ name });
                      if (res.ok) {
                        setCategories(res.categories as CatRow[]);
                        setNewCatName("");
                        toast.success(`Category "${name}" added`);
                      } else {
                        toast.error(res.message || "Could not add category");
                      }
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"
                  >
                    <Plus className="size-3.5" /> Add category
                  </button>
                </div>
              </div>
              <ul className="mt-4 divide-y divide-border text-sm">
                {categories.map((c) => (
                  <li key={c.slug} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="font-medium text-foreground">
                        {c.order}. {c.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        /{c.slug} · {c.count} books
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await adminToggleCategoryFeatured({ slug: c.slug });
                          if (res.ok) {
                            setCategories(res.categories as CatRow[]);
                            toast.success(`Updated "${c.name}"`);
                          }
                        }}
                        className={`rounded-sm px-2 py-0.5 text-xs ${
                          c.featured ? "bg-primary/15 text-primary" : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {c.featured ? "Featured" : "Standard"}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await adminDeleteCategory({ slug: c.slug });
                          if (res.ok) {
                            setCategories(res.categories as CatRow[]);
                            toast.success(`Removed "${c.name}"`);
                          }
                        }}
                        className="text-xs text-muted-foreground hover:text-destructive"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === "inventory" && <AdminInventoryPanel />}

          {tab === "orders" && <AdminOrdersPanel />}

          {tab === "customers" && (
            <div className="rounded-lg border border-border bg-card p-5">
              <h1 className="font-display text-2xl">Customers</h1>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Orders</th>
                      <th className="py-2 pr-3">Total spent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {customers.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-medium">{c.name}</p>
                          <p className="text-muted-foreground">{c.email}</p>
                        </td>
                        <td className="py-2.5 pr-3">{c.orders}</td>
                        <td className="py-2.5 pr-3">{formatPrice(c.spent)}</td>
                      </tr>
                    ))}
                    {customers.length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-muted-foreground">
                          No registered customers yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "discounts" && (
            <div className="space-y-4 rounded-lg border border-border bg-card p-5">
              <h1 className="font-display text-2xl">Discounts &amp; Coupons</h1>
              <div className="flex flex-wrap gap-2 rounded-md border border-border bg-paper p-3">
                <input
                  value={newCoupon.code}
                  onChange={(e) => setNewCoupon((s) => ({ ...s, code: e.target.value.toUpperCase() }))}
                  placeholder="CODE"
                  className="h-9 w-28 rounded-md border border-input bg-card px-2.5 font-mono text-xs"
                />
                <input
                  value={newCoupon.value}
                  onChange={(e) => setNewCoupon((s) => ({ ...s, value: e.target.value }))}
                  placeholder="15% or 500"
                  className="h-9 w-32 rounded-md border border-input bg-card px-2.5 text-xs"
                />
                <input
                  value={newCoupon.minSpend}
                  onChange={(e) => setNewCoupon((s) => ({ ...s, minSpend: e.target.value }))}
                  placeholder="Min spend"
                  type="number"
                  className="h-9 w-28 rounded-md border border-input bg-card px-2.5 text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const code = newCoupon.code.trim();
                    const rawVal = newCoupon.value.trim();
                    const num = Number(rawVal.replace(/[^0-9.]/g, ""));
                    if (!code || !num) {
                      toast.error("Code and numeric value required");
                      return;
                    }
                    const type = rawVal.includes("%") ? "percent" : num <= 100 ? "percent" : "fixed";
                    const res = await adminCreateCoupon({
                      code,
                      value: num,
                      minSpend: Number(newCoupon.minSpend) || 0,
                      type,
                    });
                    if (res.ok) {
                      setCoupons(res.coupons as CouponRow[]);
                      setNewCoupon({ code: "", value: "", minSpend: "0" });
                      toast.success(`Coupon ${code} created`);
                    } else {
                      toast.error(res.message || "Could not create coupon");
                    }
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"
                >
                  <Plus className="size-3.5" /> New coupon
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2 pr-3">Value</th>
                      <th className="py-2 pr-3">Min spend</th>
                      <th className="py-2 pr-3">Uses</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {coupons.map((c) => (
                      <tr key={c.code}>
                        <td className="py-2.5 pr-3 font-mono font-medium">{c.code}</td>
                        <td className="py-2.5 pr-3">
                          {c.type === "percent" ? `${c.value}%` : formatPrice(c.value)}
                        </td>
                        <td className="py-2.5 pr-3">{formatPrice(c.minSpend)}</td>
                        <td className="py-2.5 pr-3">
                          {c.used} / {c.maxUses}
                        </td>
                        <td className="py-2.5">{c.active ? "Active" : "Paused"}</td>
                        <td className="flex gap-2 py-2.5">
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await adminToggleCoupon({ code: c.code });
                              if (res.ok) {
                                setCoupons(res.coupons as CouponRow[]);
                                toast.success(c.active ? `${c.code} paused` : `${c.code} activated`);
                              }
                            }}
                            className="text-xs font-medium text-primary hover:underline"
                          >
                            {c.active ? "Pause" : "Activate"}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await adminDeleteCoupon({ code: c.code });
                              if (res.ok) {
                                setCoupons(res.coupons as CouponRow[]);
                                toast.success(`${c.code} deleted`);
                              }
                            }}
                            className="text-xs text-muted-foreground hover:text-destructive"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "reviews" && (
            <div className="space-y-3 rounded-lg border border-border bg-card p-5">
              <h1 className="font-display text-2xl">Reviews Moderation</h1>
              {reviews.length === 0 && <p className="text-sm text-muted-foreground">No reviews to moderate.</p>}
              {reviews.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-paper p-4 text-sm">
                  <div>
                    <p className="font-medium">
                      {r.bookTitle} · {r.rating}★{" "}
                      <span className="ml-2 text-xs font-normal text-muted-foreground">[{r.status}]</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {r.author}: &ldquo;{r.text}&rdquo;
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await adminUpdateReviewStatus({ id: r.id, status: "approved" });
                        if (res.ok) {
                          setReviews(res.reviews as ReviewRow[]);
                          toast.success(`Approved review by ${r.author}`);
                        }
                      }}
                      className="h-8 rounded border border-accent/40 px-2.5 text-xs text-accent"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await adminUpdateReviewStatus({ id: r.id, status: "hidden" });
                        if (res.ok) {
                          setReviews(res.reviews as ReviewRow[]);
                          toast.success(`Hidden review by ${r.author}`);
                        }
                      }}
                      className="h-8 rounded border border-border px-2.5 text-xs text-muted-foreground"
                    >
                      Hide
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await adminDeleteReview({ id: r.id });
                        if (res.ok) {
                          setReviews(res.reviews as ReviewRow[]);
                          toast.success(`Removed review by ${r.author}`);
                        }
                      }}
                      className="h-8 rounded border border-border px-2.5 text-xs text-destructive"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "messages" && (
            <div className="space-y-3 rounded-lg border border-border bg-card p-5">
              <h1 className="font-display text-2xl">Messages &amp; Book Requests</h1>
              {messages.length === 0 && (
                <p className="text-sm text-muted-foreground">No customer messages yet.</p>
              )}
              {messages.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-paper p-4 text-sm">
                  <div>
                    <span className="eyebrow">
                      {m.kind} · {m.date}
                    </span>
                    <p className="font-medium text-foreground">{m.subject}</p>
                    <p className="text-xs text-muted-foreground">From {m.from}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-sm bg-secondary px-2.5 py-1 text-xs font-medium capitalize">{m.status}</span>
                    {m.status !== "replied" && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await adminUpdateMessageStatus({ id: m.id, status: "replied" });
                          if (res.ok) {
                            setMessages(res.messages as MessageRow[]);
                            toast.success("Marked as replied");
                          }
                        }}
                        className="h-8 rounded border border-primary/40 px-2.5 text-xs text-primary"
                      >
                        Mark replied
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await adminDeleteMessage({ id: m.id });
                        if (res.ok) {
                          setMessages(res.messages as MessageRow[]);
                          toast.success("Archived message");
                        }
                      }}
                      className="h-8 rounded border border-border px-2.5 text-xs text-muted-foreground"
                    >
                      Archive
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "content" && (
            <div className="space-y-4 rounded-lg border border-border bg-card p-5">
              <h1 className="font-display text-2xl">Storefront Content</h1>
              <div>
                <label htmlFor="ann-bar" className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Announcement bar text
                </label>
                <input
                  id="ann-bar"
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  className="h-11 w-full rounded-md border border-input bg-paper px-3 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await adminSaveStoreSettings({ announcement });
                  if (res.ok) toast.success("Storefront announcement saved");
                  else toast.error("Could not save announcement");
                }}
                className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
              >
                Save content
              </button>
            </div>
          )}

          {tab === "settings" && (
            <div className="max-w-xl space-y-4 rounded-lg border border-border bg-card p-5">
              <h1 className="font-display text-2xl">Store Settings</h1>
              <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-muted-foreground">Free shipping threshold (Rs.)</label>
                  <input
                    type="number"
                    min={0}
                    value={settings.freeShipping}
                    onChange={(e) => setSettings((s) => ({ ...s, freeShipping: e.target.value }))}
                    className="h-10 w-full rounded-md border border-input bg-paper px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted-foreground">COD fee (Rs.)</label>
                  <input
                    type="number"
                    min={0}
                    value={settings.codFee}
                    onChange={(e) => setSettings((s) => ({ ...s, codFee: e.target.value }))}
                    className="h-10 w-full rounded-md border border-input bg-paper px-3"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await adminSaveStoreSettings({
                    freeShipping: settings.freeShipping,
                    codFee: settings.codFee,
                  });
                  if (res.ok) toast.success("Settings saved");
                  else toast.error("Could not save settings");
                }}
                className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
              >
                Save settings
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
