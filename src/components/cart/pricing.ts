import { FREE_SHIPPING_OVER, STANDARD_SHIPPING, EXPRESS_SHIPPING } from "@/lib/constants";

export type DeliveryMethod = "standard" | "express";

export function shippingCharge(subtotal: number, method: DeliveryMethod, discount = 0): number {
  if (method === "express") return EXPRESS_SHIPPING;
  return Math.max(0, subtotal - discount) >= FREE_SHIPPING_OVER ? 0 : STANDARD_SHIPPING;
}

export function orderTotal(subtotal: number, discount: number, method: DeliveryMethod): number {
  return Math.max(0, subtotal - discount + shippingCharge(subtotal, method, discount));
}
