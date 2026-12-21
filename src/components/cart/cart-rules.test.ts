import { describe, expect, it } from "vitest";
import { cartQuantityLimit } from "@/components/cart/cart-model";
import { couponErrorMessage, evaluateCoupon } from "@/components/cart/coupons";
import { shippingCharge } from "@/components/cart/pricing";
import { isValidPakistanPhone } from "@/components/cart/checkout.schemas";
import { FREE_SHIPPING_OVER } from "@/components/home/data";

describe("cart and checkout rules", () => {
  it("caps a book quantity at its live stock", () => {
    expect(cartQuantityLimit({ type: "paperback", price: 24, isbn: "", stock: 8, status: "in-stock" }, 2)).toBe(2);
  });

  it("calculates a percentage coupon from the current subtotal", () => {
    const result = evaluateCoupon("READ10", 2000);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.discountPkr).toBe(200);
  });

  it("applies a fixed-value coupon only at its minimum spend", () => {
    const belowMinimum = evaluateCoupon("BOOK500", 3499);
    expect(belowMinimum).toEqual({ ok: false, reason: "minimum-spend", minimumSpendPkr: 3500, remainingPkr: 1 });
    const eligible = evaluateCoupon("BOOK500", 3500);
    expect(eligible.ok && eligible.discountPkr).toBe(500);
  });

  it("rejects expired and fully used coupons", () => {
    expect(evaluateCoupon("OLDREAD", 4000)).toEqual({ ok: false, reason: "expired" });
    expect(evaluateCoupon("READ10", 4000, 500)).toEqual({ ok: false, reason: "usage-limit" });
  });

  it("keeps standard delivery free from the Rs. 3,500 threshold", () => {
    expect(FREE_SHIPPING_OVER).toBe(3500);
    expect(shippingCharge(3500, "standard")).toBe(0);
    expect(shippingCharge(3499, "standard")).toBe(250);
    expect(shippingCharge(3500, "express")).toBe(500);
  });

  it("accepts Pakistan mobile formats for COD confirmation", () => {
    expect(isValidPakistanPhone("0300 1234567")).toBe(true);
    expect(isValidPakistanPhone("+92 300 1234567")).toBe(true);
    expect(isValidPakistanPhone("021 1234567")).toBe(false);
  });

  it("shows the remaining amount rather than the full coupon minimum", () => {
    const result = evaluateCoupon("BOOK500", 3499);
    if (!result.ok) expect(couponErrorMessage(result)).toBe("Add Rs. 1 more to use this coupon.");
  });
});