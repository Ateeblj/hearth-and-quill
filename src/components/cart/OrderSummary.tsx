"use client";

import { useState } from "react";
import { BadgeCheck, Banknote, RotateCcw, ShieldCheck, Tag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCart } from "@/components/home/cart";
import { formatPrice, FREE_SHIPPING_OVER } from "@/components/home/data";
import { orderTotal, shippingCharge, type DeliveryMethod } from "@/components/cart/pricing";
import { getCartProductVariant } from "@/components/cart/cart-model";

type OrderSummaryProps = {
  deliveryMethod?: DeliveryMethod;
  showItems?: boolean;
  compact?: boolean;
};

export function OrderSummary({ deliveryMethod = "standard", showItems = false, compact = false }: OrderSummaryProps) {
  const {
    lines,
    subtotal,
    couponCodes,
    appliedCoupons,
    couponDiscount,
    couponMessage,
    applyCoupon,
    removeCoupon,
    liveItems,
  } = useCart();
  const [couponInput, setCouponInput] = useState("");
  const [localMessage, setLocalMessage] = useState("");
  const [localOk, setLocalOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const delivery = shippingCharge(subtotal, deliveryMethod, couponDiscount);
  const total = orderTotal(subtotal, couponDiscount, deliveryMethod);
  const netSubtotal = Math.max(0, subtotal - couponDiscount);
  const freeDeliveryProgress = Math.min(100, (netSubtotal / FREE_SHIPPING_OVER) * 100);
  const amountToFreeDelivery = Math.max(0, FREE_SHIPPING_OVER - netSubtotal);

  const handleCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setBusy(true);
    const result = await applyCoupon(code);
    if (result.ok) {
      setLocalOk(true);
      setLocalMessage(`${code} applied.`);
      setCouponInput("");
    } else {
      setLocalOk(false);
      setLocalMessage(result.message);
    }
    setBusy(false);
  };

  const couponStatus = localMessage || couponMessage;

  return (
    <section className={`border border-border bg-card ${compact ? "p-4" : "p-5 sm:p-6"}`} aria-labelledby="summary-title">
      <h2 id="summary-title" className="font-display text-2xl">Order summary</h2>

      {showItems && (
        <ul className="mt-5 divide-y divide-border border-y border-border">
          {lines.map((line) => {
            const item = getCartProductVariant(line.bookId, line.format);
            return (
              <li key={`${line.bookId}:${line.format}`} className="flex items-start justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="break-words font-medium">{item?.book.title ?? liveItems.find((l) => l.bookId === line.bookId)?.title ?? "Unavailable book"}</p>
                  <p className="text-muted-foreground">{line.quantity} × {line.format}</p>
                </div>
                <p className="shrink-0 tabular-nums">{formatPrice(line.priceAtAdd * line.quantity)}</p>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-5 flex gap-2">
        <label htmlFor="coupon-code" className="sr-only">Coupon code</label>
        <Input
          id="coupon-code"
          value={couponInput}
          onChange={(event) => setCouponInput(event.target.value.toUpperCase())}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void handleCoupon();
            }
          }}
          placeholder="Coupon code"
          autoComplete="off"
          className="h-11 min-w-0 bg-background"
          aria-describedby="coupon-feedback"
          disabled={busy}
        />
        <Button type="button" variant="secondary" className="h-11 shrink-0" onClick={() => void handleCoupon()} disabled={busy || !couponInput.trim()}>
          <Tag /> Apply
        </Button>
      </div>

      {couponCodes.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2" aria-label="Applied coupons">
          {couponCodes.map((code) => {
            const breakdown = appliedCoupons.find((b) => b.code === code);
            return (
              <span
                key={code}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium"
              >
                <span className="font-mono">{code}</span>
                {breakdown && breakdown.discountPkr > 0 && (
                  <span className="text-accent tabular-nums">−{formatPrice(breakdown.discountPkr)}</span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    removeCoupon(code);
                    setLocalMessage("");
                  }}
                  aria-label={`Remove coupon ${code}`}
                  className="ml-0.5 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {couponStatus && (
        <p id="coupon-feedback" role="status" className={`mt-2 text-sm ${localOk ? "text-accent" : "text-destructive"}`}>
          {couponStatus}
        </p>
      )}

      <div className="mt-5 space-y-3 border-t border-border pt-4 text-sm">
        <div className="flex justify-between gap-3"><span>Subtotal</span><span className="tabular-nums">{formatPrice(subtotal)}</span></div>
        {couponDiscount > 0 && (
          <div className="flex justify-between gap-3 text-accent">
            <span>Discount ({appliedCoupons.length || couponCodes.length})</span>
            <span className="tabular-nums">−{formatPrice(couponDiscount)}</span>
          </div>
        )}
        <div className="flex justify-between gap-3"><span>{deliveryMethod === "express" ? "Express delivery" : "Standard delivery"}</span><span className="tabular-nums">{delivery === 0 ? "Free" : formatPrice(delivery)}</span></div>
        <div className="flex justify-between gap-3 border-t border-border pt-4 text-base font-semibold"><span>Total</span><span className="tabular-nums">{formatPrice(total)}</span></div>
      </div>

      <div className="mt-5 border-t border-border pt-4">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-medium">{amountToFreeDelivery > 0 ? `Add ${formatPrice(amountToFreeDelivery)} for free standard delivery` : "Standard delivery is free"}</span>
          <span className="tabular-nums text-muted-foreground">{Math.round(freeDeliveryProgress)}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Free delivery progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(freeDeliveryProgress)}>
          <div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${freeDeliveryProgress}%` }} />
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        {showItems ? "Delivery is confirmed before you place your order." : "Delivery costs are confirmed at checkout."}
      </p>
      <ul className="mt-5 grid grid-cols-3 gap-2 border-t border-border pt-4 text-center text-[0.7rem] text-muted-foreground">
        <li className="flex flex-col items-center gap-1"><ShieldCheck className="size-5 text-foreground" aria-hidden />Secure checkout</li>
        <li className="flex flex-col items-center gap-1"><RotateCcw className="size-5 text-foreground" aria-hidden />Easy returns</li>
        <li className="flex flex-col items-center gap-1"><BadgeCheck className="size-5 text-foreground" aria-hidden />Authentic books</li>
      </ul>
      <div className="mt-4 flex items-center justify-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
        <Banknote className="size-4" aria-hidden />Cash on Delivery
      </div>
      {!compact && <p className="mt-3 text-center text-xs text-muted-foreground">Standard delivery usually arrives in 3–5 working days.</p>}
    </section>
  );
}
