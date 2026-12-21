/**
 * Client-safe cart helpers (no Node / Mongo imports).
 * Used by CartProvider in the browser.
 */
import { getCartProductVariant } from "@/components/cart/cart-model";
import { couponErrorMessage, evaluateCoupon } from "@/components/cart/coupons";
import type { Format } from "@/components/books/catalog";

export async function getLiveCartAvailability(payload: {
  data?: { items: Array<{ bookId: string; format: Format }> };
  items?: Array<{ bookId: string; format: Format }>;
}) {
  const items = payload?.data?.items ?? payload?.items ?? [];
  return {
    ok: true as const,
    items: items.map((item) => {
      const resolved = getCartProductVariant(item.bookId, item.format);
      return {
        bookId: item.bookId,
        format: item.format,
        title: resolved?.book.title ?? "Unavailable book",
        author: resolved?.book.author ?? "",
        tone: resolved?.book.tone ?? 1,
        slug: resolved?.book.slug ?? "",
        currentPrice: resolved?.variant.price ?? 0,
        baseStock: resolved?.variant.stock ?? 0,
        availableStock:
          resolved?.variant.status === "pre-order"
            ? 10
            : (resolved?.variant.stock ?? 0),
        isPreorder: resolved?.variant.status === "pre-order",
        status: resolved?.variant.status ?? "out-of-stock",
      };
    }),
  };
}

export async function previewStoreCoupon(payload: {
  data?: { code: string; subtotalPkr: number };
  code?: string;
  subtotalPkr?: number;
}) {
  const data = (payload as any)?.data ?? payload;
  const code = String(data.code || "").trim();
  const subtotalPkr = Number(data.subtotalPkr) || 0;
  const result = evaluateCoupon(code, subtotalPkr);
  if (!result.ok) {
    return { ok: false as const, message: couponErrorMessage(result) };
  }
  return {
    ok: true as const,
    code: result.code,
    discountPkr: result.discountPkr,
  };
}
