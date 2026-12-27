"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useServerFn } from "@/lib/next-compat";
import { toast } from "sonner";
import { getCartProductVariant, getDefaultCartFormat, cartLineKey, cartQuantityLimit, savedCartSchema, type CartLine } from "@/components/cart/cart-model";
import { type AppliedCouponBreakdown } from "@/components/cart/coupons";
import { evaluateStoreCoupons, getLiveCartAvailability, notifyAbandonedCart, previewStoreCoupon } from "@/components/cart/cart.functions";
import type { Format } from "@/components/books/catalog";

const CART_STORAGE_KEY = "hq-cart-v2";

type CartSnapshot = {
  lines: CartLine[];
  savedLines: CartLine[];
  wishlist: string[];
  couponCode: string | null;
  couponCodes: string[];
  orderNote: string;
};

type LiveItem = {
  bookId: string;
  format: Format;
  title: string;
  author: string;
  tone: number;
  slug: string;
  currentPrice: number;
  baseStock: number;
  availableStock: number;
  isPreorder: boolean;
  status: "in-stock" | "low-stock" | "pre-order" | "out-of-stock";
};

type CouponApplyResult = { ok: true } | { ok: false; message: string };

type CartContextValue = {
  lines: CartLine[];
  savedLines: CartLine[];
  count: number;
  subtotal: number;
  wishlist: Set<string>;
  couponCode: string | null;
  couponCodes: string[];
  appliedCoupons: AppliedCouponBreakdown[];
  couponDiscount: number;
  couponMessage: string;
  orderNote: string;
  liveItems: LiveItem[];
  inventoryError: boolean;
  isReady: boolean;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  add: (bookId: string, format?: Format, quantity?: number, replace?: boolean) => Promise<boolean>;
  updateQuantity: (bookId: string, format: Format, quantity: number) => void;
  removeLine: (line: CartLine) => CartLine | undefined;
  restoreLine: (line: CartLine) => void;
  saveForLater: (line: CartLine) => void;
  restoreSaved: (line: CartLine) => void;
  removeSaved: (line: CartLine) => void;
  updatePrice: (line: CartLine, price: number) => void;
  toggleWish: (id: string) => void;
  clearCart: () => void;
  setOrderNote: (note: string) => void;
  applyCoupon: (code: string) => Promise<CouponApplyResult>;
  removeCoupon: (code: string) => void;
  clearCoupon: () => void;
  availableStock: (line: CartLine) => number;
  refreshStock: () => Promise<void>;
};

const initialCart: CartSnapshot = { lines: [], savedLines: [], wishlist: [], couponCode: null, couponCodes: [], orderNote: "" };
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<CartSnapshot>(initialCart);
  const [liveItems, setLiveItems] = useState<LiveItem[]>([]);
  const [inventoryError, setInventoryError] = useState(false);
  const [couponMessage, setCouponMessage] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const refreshAvailability = useServerFn(getLiveCartAvailability);
  const previewCoupon = useServerFn(previewStoreCoupon);
  const evaluateCoupons = useServerFn(evaluateStoreCoupons);
  const triggerAbandonedCart = useServerFn(notifyAbandonedCart);
  const [appliedCoupons, setAppliedCoupons] = useState<AppliedCouponBreakdown[]>([]);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const refreshVersion = useRef(0);
  const adding = useRef(new Set<string>());

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(CART_STORAGE_KEY);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        const result = savedCartSchema.safeParse(parsed);
        if (result.success) {
          const migratedCodes = Array.from(
            new Set(
              [
                ...(result.data.couponCodes ?? []),
                ...(result.data.couponCode ? [result.data.couponCode] : []),
              ]
                .map((c) => c.trim().toUpperCase())
                .filter(Boolean),
            ),
          );
          setSnapshot({
            ...result.data,
            couponCode: migratedCodes[0] ?? null,
            couponCodes: migratedCodes,
          });
        }
      }
    } catch {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    }
    setIsReady(true);
  }, []);

  useEffect(() => {
    if (!isReady) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      toast.error("Your cart could not be saved on this device.");
    }
  }, [isReady, snapshot]);

  const lineRefs = useMemo(
    () => snapshot.lines.map(({ bookId, format }) => ({ bookId, format })),
    [snapshot.lines],
  );

  const refreshStock = useCallback(async () => {
    const requestVersion = ++refreshVersion.current;
    if (lineRefs.length === 0) {
      setLiveItems([]);
      setInventoryError(false);
      return;
    }
    try {
      const result = await refreshAvailability({ data: { items: lineRefs } });
      if (requestVersion !== refreshVersion.current) return;
      if (!result.ok) {
        setInventoryError(true);
        return;
      }
      setLiveItems(result.items);
      setInventoryError(false);
    } catch {
      if (requestVersion === refreshVersion.current) setInventoryError(true);
    }
  }, [lineRefs, refreshAvailability]);

  useEffect(() => {
    if (!isReady) return;
    const timer = window.setTimeout(() => void refreshStock(), 180);
    return () => window.clearTimeout(timer);
  }, [isReady, lineRefs, refreshStock]);

  useEffect(() => {
    if (!isReady || snapshot.lines.length === 0) return;
    const signature = snapshot.lines
      .map((l) => `${l.bookId}:${l.format}:${l.quantity}`)
      .sort()
      .join("|");
    const delayMs = Number(process.env.NEXT_PUBLIC_ABANDONED_CART_DELAY_MS) || 30 * 60 * 1000;
    const timer = window.setTimeout(() => {
      try {
        const sentKey = "hq-abandoned-cart-sent";
        if (window.sessionStorage.getItem(sentKey) === signature) return;
        let email: string | undefined;
        let name: string | undefined;
        const rawForm = window.sessionStorage.getItem("hq-checkout-form-v1");
        if (rawForm) {
          const parsed = JSON.parse(rawForm) as { email?: string; name?: string };
          if (parsed.email) email = parsed.email;
          if (parsed.name) name = parsed.name;
        }
        void triggerAbandonedCart({
          data: {
            email,
            name,
            items: snapshot.lines.map((l) => ({
              bookId: l.bookId,
              format: l.format,
              quantity: l.quantity,
              priceAtAdd: l.priceAtAdd,
            })),
            cartUrl: `${window.location.origin}/cart`,
          },
        }).then((res) => {
          if (res?.sent) {
            window.sessionStorage.setItem(sentKey, signature);
          }
        }).catch(() => {});
      } catch {
        // ignore storage/network errors
      }
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [isReady, snapshot.lines, triggerAbandonedCart]);

  const subtotal = useMemo(
    () => snapshot.lines.reduce((sum, line) => sum + line.priceAtAdd * line.quantity, 0),
    [snapshot.lines],
  );
  const count = useMemo(
    () => snapshot.lines.reduce((sum, line) => sum + line.quantity, 0),
    [snapshot.lines],
  );
  const wishlist = useMemo(() => new Set(snapshot.wishlist), [snapshot.wishlist]);

  useEffect(() => {
    if (!isReady) return;
    if (snapshot.couponCodes.length === 0 || subtotal <= 0) {
      setAppliedCoupons([]);
      setCouponDiscount(0);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await evaluateCoupons({ data: { codes: snapshot.couponCodes, subtotalPkr: subtotal } });
        if (cancelled) return;
        if (res.ok) {
          setAppliedCoupons(res.breakdown);
          setCouponDiscount(res.totalDiscountPkr);
          if (res.invalidMessages.length > 0) {
            setCouponMessage(res.invalidMessages[0].message);
          }
        } else {
          setCouponMessage(res.message);
        }
      } catch {
        if (!cancelled) setCouponMessage("Could not verify coupons right now. Please try again.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isReady, snapshot.couponCodes, subtotal, evaluateCoupons]);

  const availableStock = useCallback((line: CartLine) => {
    const live = liveItems.find((item) => item.bookId === line.bookId && item.format === line.format);
    if (live) return live.availableStock;
    const resolved = getCartProductVariant(line.bookId, line.format);
    if (!resolved) return 0;
    return resolved.variant.status === "pre-order" ? 10 : resolved.variant.stock;
  }, [liveItems]);

  const add = useCallback(async (bookId: string, requestedFormat?: Format, quantity = 1, replace = false) => {
    const format = requestedFormat ?? getDefaultCartFormat(bookId) ?? "paperback";
    // Ignore repeat clicks while the first one is still checking stock.
    const key = `${bookId}:${format}`;
    if (adding.current.has(key)) return false;
    adding.current.add(key);

    // Ask the database first; fall back to books.json only if the server can't be reached.
    let price: number;
    let stock: number;
    let status: LiveItem["status"];
    try {
      const result = await refreshAvailability({ data: { items: [{ bookId, format }] } });
      const live = result.items[0]!;
      ({ currentPrice: price, baseStock: stock, status } = live);
      setLiveItems((current) => [...current.filter((item) => item.bookId !== bookId || item.format !== format), live]);
    } catch {
      const resolved = getCartProductVariant(bookId, format);
      if (!resolved) {
        toast.error("Couldn't check stock. Please try again.");
        return false;
      }
      ({ price, stock, status } = resolved.variant);
    } finally {
      adding.current.delete(key);
    }

    const limit = status === "pre-order" ? 10 : status === "out-of-stock" ? 0 : stock;
    if (limit < 1) {
      toast.error("That edition is no longer available.");
      return false;
    }
    const line = { bookId, format, quantity: 1, priceAtAdd: price };
    const requestedQuantity = Math.min(Math.max(1, Math.floor(quantity) || 1), limit);
    setSnapshot((current) => {
      const existing = current.lines.find((item) => item.bookId === bookId && item.format === format);
      if (existing) {
        return {
          ...current,
          lines: current.lines.map((item) => item.bookId === bookId && item.format === format
            ? { ...item, quantity: Math.min(limit, replace ? requestedQuantity : item.quantity + requestedQuantity), priceAtAdd: price }
            : item),
        };
      }
      if (current.lines.length >= 100) {
        toast.error("Your cart has reached its item limit.");
        return current;
      }
      return { ...current, lines: [...current.lines, { ...line, quantity: requestedQuantity }] };
    });
    setDrawerOpen(true);
    return true;
  }, [refreshAvailability]);

  const updateQuantity = useCallback((bookId: string, format: Format, quantity: number) => {
    const line = snapshot.lines.find((item) => item.bookId === bookId && item.format === format);
    if (!line) return;
    const limit = Math.min(99, availableStock(line));
    if (limit < 1) return;
    const nextQuantity = Math.min(Math.max(1, Math.floor(quantity) || 1), limit);
    setSnapshot((current) => ({
      ...current,
      lines: current.lines.map((item) => item.bookId === bookId && item.format === format
        ? { ...item, quantity: nextQuantity }
        : item),
    }));
  }, [availableStock, snapshot.lines]);

  const removeLine = useCallback((line: CartLine) => {
    const removed = snapshot.lines.find((item) => item.bookId === line.bookId && item.format === line.format);
    setSnapshot((current) => ({
      ...current,
      lines: current.lines.filter((item) => item.bookId !== line.bookId || item.format !== line.format),
      couponCode: current.lines.length <= 1 ? null : current.couponCode,
    }));
    return removed;
  }, [snapshot.lines]);

  const restoreLine = useCallback((line: CartLine) => {
    const resolved = getCartProductVariant(line.bookId, line.format);
    const maxQty = resolved ? cartQuantityLimit(resolved.variant) : 99;
    setSnapshot((current) => {
      const existing = current.lines.find((item) => item.bookId === line.bookId && item.format === line.format);
      if (existing) {
        return {
          ...current, lines: current.lines.map((item) => item.bookId === line.bookId && item.format === line.format
            ? { ...item, quantity: Math.min(maxQty || item.quantity + line.quantity, item.quantity + line.quantity) }
            : item)
        };
      }
      return { ...current, lines: [...current.lines, { ...line, quantity: Math.min(maxQty || line.quantity, line.quantity) }] };
    });
  }, []);

  const saveForLater = useCallback((line: CartLine) => {
    setSnapshot((current) => {
      const nextLines = current.lines.filter((item) => item.bookId !== line.bookId || item.format !== line.format);
      return {
        ...current,
        lines: nextLines,
        couponCode: nextLines.length === 0 ? null : current.couponCode,
        savedLines: current.savedLines.some((item) => item.bookId === line.bookId && item.format === line.format)
          ? current.savedLines
          : [...current.savedLines, line],
        wishlist: current.wishlist.includes(line.bookId) ? current.wishlist : [...current.wishlist, line.bookId],
      };
    });
  }, []);

  const restoreSaved = useCallback((line: CartLine) => {
    const resolved = getCartProductVariant(line.bookId, line.format);
    const maxQty = resolved ? cartQuantityLimit(resolved.variant) : 99;
    setSnapshot((current) => ({
      ...current,
      savedLines: current.savedLines.filter((item) => item.bookId !== line.bookId || item.format !== line.format),
      lines: current.lines.some((item) => item.bookId === line.bookId && item.format === line.format)
        ? current.lines.map((item) => item.bookId === line.bookId && item.format === line.format
          ? { ...item, quantity: Math.min(maxQty || item.quantity + line.quantity, item.quantity + line.quantity) }
          : item)
        : [...current.lines, { ...line, quantity: Math.min(maxQty || line.quantity, line.quantity) }],
    }));
  }, []);

  const removeSaved = useCallback((line: CartLine) => {
    setSnapshot((current) => ({
      ...current,
      savedLines: current.savedLines.filter((item) => item.bookId !== line.bookId || item.format !== line.format),
    }));
  }, []);

  const updatePrice = useCallback((line: CartLine, price: number) => {
    setSnapshot((current) => ({
      ...current,
      lines: current.lines.map((item) => item.bookId === line.bookId && item.format === line.format
        ? { ...item, priceAtAdd: price }
        : item),
    }));
  }, []);

  const toggleWish = useCallback((id: string) => {
    setSnapshot((current) => ({
      ...current,
      wishlist: current.wishlist.includes(id)
        ? current.wishlist.filter((item) => item !== id)
        : [...current.wishlist, id],
    }));
  }, []);

  const applyCoupon = useCallback(async (code: string): Promise<CouponApplyResult> => {
    const normalized = code.trim().toUpperCase();
    if (!normalized) {
      setCouponMessage("Enter a coupon code.");
      return { ok: false, message: "Enter a coupon code." };
    }
    if (snapshot.couponCodes.includes(normalized)) {
      const msg = "That coupon is already applied.";
      setCouponMessage(msg);
      return { ok: false, message: msg };
    }
    try {
      const result = await previewCoupon({ data: { code: normalized, subtotalPkr: subtotal } });
      if (!result.ok) {
        setCouponMessage(result.message);
        return { ok: false, message: result.message };
      }
      setSnapshot((current) => {
        const nextCodes = current.couponCodes.includes(result.code)
          ? current.couponCodes
          : [...current.couponCodes, result.code];
        return { ...current, couponCode: nextCodes[0] ?? null, couponCodes: nextCodes };
      });
      setCouponMessage(`${result.code} applied.`);
      return { ok: true };
    } catch {
      const message = "We couldn’t check that code right now. Try again.";
      setCouponMessage(message);
      return { ok: false, message };
    }
  }, [previewCoupon, snapshot.couponCodes, subtotal]);

  const removeCoupon = useCallback((code: string) => {
    const normalized = code.trim().toUpperCase();
    setSnapshot((current) => {
      const nextCodes = current.couponCodes.filter((c) => c !== normalized);
      return { ...current, couponCode: nextCodes[0] ?? null, couponCodes: nextCodes };
    });
    setCouponMessage("");
  }, []);

  const clearCoupon = useCallback(() => {
    setSnapshot((current) => ({ ...current, couponCode: null, couponCodes: [] }));
    setCouponMessage("");
  }, []);

  const clearCart = useCallback(() => {
    setSnapshot((current) => ({ ...current, lines: [], couponCode: null, couponCodes: [], orderNote: "" }));
    setAppliedCoupons([]);
    setCouponDiscount(0);
    setCouponMessage("");
  }, []);

  const setOrderNote = useCallback((orderNote: string) => {
    setSnapshot((current) => ({ ...current, orderNote: orderNote.slice(0, 500) }));
  }, []);

  const value = useMemo<CartContextValue>(() => ({
    lines: snapshot.lines,
    savedLines: snapshot.savedLines,
    count,
    subtotal,
    wishlist,
    couponCode: snapshot.couponCode,
    couponCodes: snapshot.couponCodes,
    appliedCoupons,
    couponDiscount,
    couponMessage,
    orderNote: snapshot.orderNote,
    liveItems,
    inventoryError,
    isReady,
    drawerOpen,
    setDrawerOpen,
    add,
    updateQuantity,
    removeLine,
    restoreLine,
    saveForLater,
    restoreSaved,
    removeSaved,
    updatePrice,
    toggleWish,
    clearCart,
    setOrderNote,
    applyCoupon,
    removeCoupon,
    clearCoupon,
    availableStock,
    refreshStock,
  }), [
    snapshot, count, subtotal, wishlist, appliedCoupons, couponDiscount, couponMessage, liveItems,
    inventoryError, isReady, drawerOpen, add, updateQuantity, removeLine, restoreLine,
    saveForLater, restoreSaved, removeSaved, updatePrice, toggleWish, clearCart,
    setOrderNote, applyCoupon, removeCoupon, clearCoupon, availableStock, refreshStock,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be inside CartProvider");
  return context;
}