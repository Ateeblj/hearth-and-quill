"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  CircleCheck,
  Clock3,
  Copy,
  MapPin,
  PackageCheck,
  Phone,
  ReceiptText,
  Truck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { fetchOrderByNumber } from "@/lib/order.functions";
import type { Order } from "@/lib/models";
import { books as catalogBooks } from "@/components/home/data";
import { BookCover as CatalogBookCover } from "@/components/home/BookCover";

type CoverTone = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

type Book = {
  title: string;
  author: string;
  tone: CoverTone;
};

type OrderLine = Book & {
  format: string;
  quantity: number;
  total: number;
};

const orderLines: OrderLine[] = [
  {
    title: "The Salt Orchard",
    author: "Mira Calloway",
    tone: 2,
    format: "Hardcover",
    quantity: 1,
    total: 2450,
  },
  {
    title: "An Atlas of Small Rooms",
    author: "Theo Lindqvist",
    tone: 1,
    format: "Paperback",
    quantity: 1,
    total: 1850,
  },
];

const recommendations: Book[] = [
  { title: "The Quiet Cartographer", author: "Hollis Grey", tone: 4 },
  { title: "Field Notes on Wonder", author: "Ada Brennan", tone: 7 },
  { title: "Red Thread", author: "Sana Mirza", tone: 1 },
  { title: "Night Trains", author: "Oskar Vane", tone: 6 },
];

const coverToneClass: Record<CoverTone, string> = {
  1: "bg-cover-1",
  2: "bg-cover-2",
  3: "bg-cover-3",
  4: "bg-cover-4",
  5: "bg-cover-5",
  6: "bg-cover-6",
  7: "bg-cover-7",
  8: "bg-cover-8",
};

const timeline = [
  { title: "Order received", detail: "26 November · 10:42 am", state: "done" },
  { title: "Confirmed", detail: "We’ll call before your books leave the shop.", state: "current" },
  { title: "Packed", detail: "Wrapped with care by our booksellers.", state: "upcoming" },
  { title: "Shipped", detail: "On its way to your door.", state: "upcoming" },
  { title: "Delivered", detail: "Estimated 2–4 December.", state: "upcoming" },
] as const;

const formatPrice = (amount: number) => `Rs. ${amount.toLocaleString("en-PK")}`;

function BookCover({ book, compact = false }: { book: Book; compact?: boolean }) {
  return (
    <div
      role="img"
      aria-label={`Cover of ${book.title} by ${book.author}`}
      className={`relative flex aspect-[2/3] flex-col justify-between overflow-hidden rounded-sm text-cover-ink shadow-book ${coverToneClass[book.tone]} ${compact ? "p-2" : "p-4"}`}
    >
      <span className="absolute inset-y-0 left-0 w-1 bg-ink/20" aria-hidden="true" />
      <span className="absolute inset-2 rounded-[2px] border border-cover-ink/25" aria-hidden="true" />
      <span className={`relative font-sans uppercase text-cover-ink/80 ${compact ? "sr-only" : "text-xs"}`}>
        Hearth &amp; Quill
      </span>
      <span className={`relative font-display leading-tight ${compact ? "line-clamp-4 text-xs" : "text-lg"}`}>
        {book.title}
      </span>
      {!compact && <span className="relative font-sans text-xs text-cover-ink/85">{book.author}</span>}
    </div>
  );
}

function Timeline() {
  return (
    <section aria-labelledby="timeline-title" className="border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">What happens next</p>
          <h2 id="timeline-title" className="mt-1 font-display text-2xl font-medium">
            On its way to you
          </h2>
        </div>
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-primary">
          <Truck className="size-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">Estimated delivery · 2–4 December</p>
      <ol className="ml-3 mt-6 border-l border-border">
        {timeline.map((step) => (
          <li
            key={step.title}
            aria-current={step.state === "current" ? "step" : undefined}
            className="relative pb-5 pl-6 last:pb-0"
          >
            <span
              className={`absolute -left-2.5 top-0 grid size-5 place-items-center rounded-full border ${
                step.state === "done"
                  ? "border-accent bg-accent text-accent-foreground"
                  : step.state === "current"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground"
              }`}
              aria-hidden="true"
            >
              {step.state === "done" ? (
                <Check className="size-3" />
              ) : step.state === "current" ? (
                <span className="size-1.5 rounded-full bg-primary-foreground" />
              ) : (
                <span className="size-1 rounded-full bg-border" />
              )}
            </span>
            <p className={`text-sm font-medium ${step.state === "upcoming" ? "text-muted-foreground" : "text-foreground"}`}>
              {step.title}
              {step.state === "current" && <span className="sr-only">, current step</span>}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{step.detail}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function OrderConfirmation({ orderNumber = "BK-10231" }: { orderNumber?: string }) {
  const [copied, setCopied] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchOrderByNumber({ orderNumber })
      .then((res) => {
        if (!cancelled && res.ok && res.order) setOrder(res.order);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [orderNumber]);

  const copyOrderNumber = async () => {
    try {
      await navigator.clipboard.writeText(orderNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  if (loading) {
    return (
      <div className="container-page py-20 text-center text-sm text-muted-foreground">
        Loading your order details…
      </div>
    );
  }

  const lines = order?.items ?? [];
  const customerName = order?.shippingAddress?.fullName?.split(" ")[0] || "Reader";
  const orderDate = order?.createdAt
    ? new Date(order.createdAt).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric" })
    : "Today";
  const paymentLabel =
    order?.paymentMethod === "easypaisa"
      ? "EasyPaisa"
      : order?.paymentMethod === "stripe"
        ? "Card (Stripe)"
        : "Cash on delivery";
  const recs = catalogBooks.slice(0, 4);
  const orderMissing = !order;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-background">
        <div className="container-page flex min-h-16 items-center justify-between gap-4">
          <Link href="/" className="font-display text-2xl font-semibold">
            Hearth <span className="italic text-primary">&amp;</span> Quill
          </Link>
          <p className="hidden text-sm text-muted-foreground sm:block">Order confirmation</p>
        </div>
      </header>

      <main className="container-page max-w-6xl pb-16 pt-8 md:pb-20 md:pt-12">
        <section
          aria-labelledby="thank-you-title"
          aria-live="polite"
          role="status"
          className="border-b border-border pb-8 md:pb-10"
        >
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-6">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground motion-safe:animate-in motion-safe:zoom-in-90">
              <CircleCheck className="size-7" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="eyebrow">{paymentLabel} · {order?.status ?? "received"}</p>
              <h1 id="thank-you-title" className="mt-2 font-display text-4xl font-medium leading-tight sm:text-5xl">
                Thank you, {customerName}.
              </h1>
              <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
                Your order has been received. We&apos;ll notify you as soon as your books are packed and dispatched.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <div className="inline-flex min-h-10 items-center gap-2">
                  <span className="text-muted-foreground">Order</span>
                  <strong className="font-semibold tabular-nums">{orderNumber}</strong>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-10"
                    aria-label={copied ? "Order number copied" : "Copy order number"}
                    title={copied ? "Copied" : "Copy order number"}
                    onClick={() => void copyOrderNumber()}
                  >
                    {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                  </Button>
                  <span className="sr-only" aria-live="polite">{copied ? "Order number copied." : ""}</span>
                </div>
                <time className="text-muted-foreground">{orderDate}</time>
              </div>
              {orderMissing && (
                <p className="mt-4 rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground" role="status">
                  We could not load full line items for this order number yet. Your order{" "}
                  <strong className="text-foreground">{orderNumber}</strong> was still recorded — keep this number for tracking.
                  If you just placed it, try refreshing once.
                </p>
              )}
            </div>
          </div>
        </section>

        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.85fr)] lg:gap-12">
          <div className="min-w-0">
            <section aria-labelledby="order-details-title" className="border border-border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
                <div>
                  <p className="eyebrow">Your parcel</p>
                  <h2 id="order-details-title" className="mt-1 font-display text-2xl font-medium">
                    Order details
                  </h2>
                </div>
                <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                  <BookOpen className="size-4" aria-hidden="true" />
                  {lines.length} book{lines.length === 1 ? "" : "s"}
                </span>
              </div>

              <ul className="divide-y divide-border px-5 sm:px-6">
                {lines.map((line, idx) => (
                  <li key={`${line.slug}-${line.format}-${idx}`} className="flex min-w-0 items-center gap-4 py-4">
                    <div className="w-14 shrink-0 sm:w-16">
                      <BookCover book={{ title: line.title, author: line.author || "", tone: (((idx % 8) + 1) as CoverTone) }} compact />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="break-words font-display text-lg leading-tight sm:text-xl">{line.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{line.author}</p>
                      <p className="mt-1 text-xs capitalize text-muted-foreground">
                        {line.format} <span aria-hidden="true">·</span> Qty {line.quantity}
                      </p>
                      <Link href={`/shop/${line.slug}#write-review`} className="text-xs underline">Write a review</Link>
                    </div>
                    <p className="shrink-0 text-sm font-medium tabular-nums">{formatPrice(line.lineTotal)}</p>
                  </li>
                ))}
              </ul>

              <dl className="space-y-2 border-t border-border px-5 py-5 text-sm sm:px-6">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="tabular-nums">{formatPrice(order?.subtotal ?? 0)}</dd>
                </div>
                {(order?.discount ?? 0) > 0 && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Discount{order?.couponCode ? ` (${order.couponCode})` : ""}</dt>
                    <dd className="tabular-nums text-accent">−{formatPrice(order?.discount ?? 0)}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Delivery</dt>
                  <dd className={(order?.shipping ?? 0) === 0 ? "text-accent" : "tabular-nums"}>
                    {(order?.shipping ?? 0) === 0 ? "Free" : formatPrice(order?.shipping ?? 0)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-t border-border pt-3 text-base font-semibold">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{formatPrice(order?.total ?? 0)}</dd>
                </div>
              </dl>
            </section>

            <section aria-labelledby="delivery-details-title" className="mt-9 border-t border-border pt-7">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-secondary text-primary">
                  <MapPin className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="eyebrow">Delivery &amp; contact</p>
                  <h2 id="delivery-details-title" className="font-display text-2xl font-medium">
                    Where we’ll find you
                  </h2>
                </div>
              </div>
              <div className="mt-6 grid gap-7 sm:grid-cols-2 sm:gap-8">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold">Shipping address</h3>
                  <address className="mt-2 break-words text-sm not-italic leading-relaxed text-muted-foreground">
                    {order?.shippingAddress?.fullName || "—"}<br />
                    {order?.shippingAddress?.line1 || ""}{order?.shippingAddress?.line2 ? `, ${order.shippingAddress.line2}` : ""}<br />
                    {order?.shippingAddress?.city || ""}{order?.shippingAddress?.state ? `, ${order.shippingAddress.state}` : ""} {order?.shippingAddress?.postalCode || ""}<br />
                    {order?.shippingAddress?.country || "Pakistan"}
                  </address>
                  <p className="mt-2 text-sm capitalize text-muted-foreground">{order?.deliveryMethod ?? "standard"} delivery</p>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold">Contact details</h3>
                  {order?.guestEmail && <p className="mt-2 break-words text-sm text-muted-foreground">{order.guestEmail}</p>}
                  {order?.shippingAddress?.phone && <p className="mt-1 text-sm text-muted-foreground">{order.shippingAddress.phone}</p>}
                  <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                    Need to change something? Contact our booksellers before dispatch.
                  </p>
                </div>
              </div>
            </section>
          </div>

          <aside className="space-y-6">
            <section aria-labelledby="payment-title" className="border border-border bg-paper p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-primary">
                  <PackageCheck className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="eyebrow">Payment · {paymentLabel}</p>
                  <h2 id="payment-title" className="mt-1 font-display text-2xl font-medium">
                    {order?.paymentStatus === "paid" ? `Paid ${formatPrice(order.total)}` : `Total ${formatPrice(order?.total ?? 0)}`}
                  </h2>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Payment is collected when your books arrive. No payment is due right now.
              </p>
              <div className="mt-4 flex items-start gap-2 border-t border-border pt-4 text-sm leading-relaxed text-muted-foreground">
                <Phone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <p>We may phone to confirm your address before dispatch.</p>
              </div>
            </section>

            <Timeline />

            <section aria-label="Order actions" className="space-y-2">
              <Button asChild className="h-12 w-full justify-between px-4">
                <Link href="/">
                  Back to home <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-12 w-full justify-between px-4">
                <Link href="/shop">
                  Continue shopping <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button type="button" variant="outline" className="h-12 w-full justify-start px-4" onClick={() => window.print()}>
                <ReceiptText aria-hidden="true" /> Download invoice (PDF)
              </Button>
              <Button asChild variant="ghost" className="h-11 w-full justify-start px-4 text-muted-foreground">
                <Link href="/contact">
                  Contact support <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </section>

            <section aria-labelledby="account-prompt-title" className="border border-border bg-secondary/50 p-5">
              <div className="flex items-center gap-2 text-primary">
                <Clock3 className="size-4" aria-hidden="true" />
                <p className="eyebrow text-primary">For another day</p>
              </div>
              <h2 id="account-prompt-title" className="mt-2 font-display text-xl font-medium">
                Keep your order close
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Create an account to track this order and save your details.
              </p>
              {order?.guestEmail && (
                <p className="mt-3 break-words border border-border bg-background px-3 py-2 text-sm text-muted-foreground">
                  {order.guestEmail}
                </p>
              )}
              <Button asChild variant="outline" className="mt-3 h-11 w-full">
                <Link href="/register">Create account</Link>
              </Button>
            </section>
          </aside>
        </div>

        <section aria-labelledby="recommendations-title" className="mt-14 border-t border-border pt-9 md:mt-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">A few more pages to turn</p>
              <h2 id="recommendations-title" className="mt-1 font-display text-3xl font-medium">
                You may also like
              </h2>
            </div>
            <span className="hidden items-center gap-2 text-sm text-muted-foreground sm:inline-flex">
              <BookOpen className="size-4" aria-hidden="true" /> Staff shelf
            </span>
          </div>
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-4 sm:gap-6">
            {recs.map((book) => (
              <li key={book.slug || book.title} className="min-w-0">
                <Link href={`/shop/${book.slug}`} className="block">
                  <div className="mx-auto w-full max-w-40 transition-shadow duration-300 hover:shadow-paper">
                    <CatalogBookCover book={book} size="sm" />
                  </div>
                  <h3 className="mt-3 break-words font-display text-lg leading-tight">{book.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{book.author}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <section aria-label="Order help" className="border-y border-border bg-paper-deep/40">
        <div className="container-page flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-xl">Need a hand with your order?</p>
            <p className="text-sm text-muted-foreground">Our booksellers are happy to help.</p>
          </div>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground" aria-label="Help topics">
            <Link href="/faq" className="hover:text-foreground">FAQ</Link><span aria-hidden="true">·</span><Link href="/policies/returns" className="hover:text-foreground">Returns</Link><span aria-hidden="true">·</span><Link href="/contact" className="hover:text-foreground">Contact</Link>
          </p>
        </div>
      </section>

      <footer className="bg-ink text-paper">
        <div className="container-page flex flex-col gap-4 py-7 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="font-display text-2xl font-medium">
            Hearth <span className="italic text-gold">&amp;</span> Quill
          </p>
          <p className="text-paper/70">14 Lantern Row, Old Town <span aria-hidden="true">·</span> hello@hearthandquill.com</p>
          <p className="text-xs text-paper/60">© 2026 Hearth &amp; Quill Booksellers</p>
        </div>
      </footer>
    </div>
  );
}