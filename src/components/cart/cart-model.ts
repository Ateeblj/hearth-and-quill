import { z } from "zod";
import { getCatalog, type Format, type ShopBook } from "@/components/books/catalog";
import { buildDetail, type BookFormat } from "@/components/books/detail";

export type CartLine = {
  bookId: string;
  format: Format;
  quantity: number;
  priceAtAdd: number;
};

export const cartLineSchema = z.object({
  bookId: z.string().min(1).max(120),
  format: z.enum(["paperback", "hardcover"]),
  quantity: z.number().int().min(1).max(99),
  priceAtAdd: z.number().finite().nonnegative(),
});

export const savedCartSchema = z.object({
  lines: z.array(cartLineSchema).max(100),
  savedLines: z.array(cartLineSchema).max(100),
  wishlist: z.array(z.string().min(1).max(120)).max(100),
  couponCode: z.string().max(40).nullable().optional(),
  couponCodes: z.array(z.string().max(40)).max(10).optional(),
  orderNote: z.string().max(500),
});

export type CartProductVariant = {
  book: ShopBook;
  variant: BookFormat;
};

export function cartLineKey(bookId: string, format: Format) {
  return `${bookId}:${format}`;
}

export function getCartProductVariant(bookId: string, format: Format): CartProductVariant | null {
  const book = getCatalog().find((item) => item._id === bookId);
  if (!book) return null;
  const detail = buildDetail(book.slug);
  const variant = detail?.formats.find((item) => item.type === format);
  return variant ? { book, variant } : null;
}

export function getDefaultCartFormat(bookId: string): Format | null {
  return getCatalog().find((item) => item._id === bookId)?.formats[0] ?? null;
}

export function cartQuantityLimit(variant: BookFormat, availableStock?: number) {
  if (variant.status === "pre-order") return 10;
  if (availableStock !== undefined) return Math.max(0, Math.min(variant.stock, availableStock));
  return Math.max(0, variant.stock);
}