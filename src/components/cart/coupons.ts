export type CouponRule = {
  code: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  minimumSpendPkr: number;
  maximumUses: number;
  expiresAt: string;
  active: boolean;
};

export type CouponCheck =
  | { ok: true; code: string; discountPkr: number; rule: CouponRule }
  | { ok: false; reason: "invalid" | "expired" | "usage-limit" }
  | { ok: false; reason: "minimum-spend"; minimumSpendPkr: number; remainingPkr: number };

const farFuture = "2099-12-31T23:59:59.000Z";

/**
 * Built-in demo coupons (checkout works without Mongo).
 * Also mirrored in admin seed list so the back office shows the same codes.
 */
export const mockCoupons: Record<string, CouponRule> = {
  READ10: {
    code: "READ10",
    discountType: "percent",
    discountValue: 10,
    minimumSpendPkr: 2000,
    maximumUses: 500,
    expiresAt: farFuture,
    active: true,
  },
  BOOK500: {
    code: "BOOK500",
    discountType: "fixed",
    discountValue: 500,
    minimumSpendPkr: 3500,
    maximumUses: 300,
    expiresAt: farFuture,
    active: true,
  },
  WELCOME10: {
    code: "WELCOME10",
    discountType: "percent",
    discountValue: 10,
    minimumSpendPkr: 1500,
    maximumUses: 1000,
    expiresAt: farFuture,
    active: true,
  },
  AUTUMN15: {
    code: "AUTUMN15",
    discountType: "percent",
    discountValue: 15,
    minimumSpendPkr: 2500,
    maximumUses: 200,
    expiresAt: farFuture,
    active: true,
  },
  BOOKCLUB20: {
    code: "BOOKCLUB20",
    discountType: "percent",
    discountValue: 20,
    minimumSpendPkr: 4000,
    maximumUses: 50,
    expiresAt: farFuture,
    active: true,
  },
  OLDREAD: {
    code: "OLDREAD",
    discountType: "percent",
    discountValue: 10,
    minimumSpendPkr: 0,
    maximumUses: 100,
    expiresAt: "2020-01-01T00:00:00.000Z",
    active: true,
  },
};

export function evaluateCoupon(
  code: string,
  subtotalPkr: number,
  usedCount = 0,
  now = new Date(),
): CouponCheck {
  const normalized = code.trim().toUpperCase();
  const rule = mockCoupons[normalized];
  if (!rule || !rule.active) return { ok: false, reason: "invalid" };
  if (Date.parse(rule.expiresAt) <= now.getTime()) return { ok: false, reason: "expired" };
  if (usedCount >= rule.maximumUses) return { ok: false, reason: "usage-limit" };
  if (subtotalPkr < rule.minimumSpendPkr) {
    return { ok: false, reason: "minimum-spend", minimumSpendPkr: rule.minimumSpendPkr, remainingPkr: rule.minimumSpendPkr - subtotalPkr };
  }

  const discountPkr = rule.discountType === "percent"
    ? Math.floor((subtotalPkr * rule.discountValue) / 100)
    : Math.min(subtotalPkr, rule.discountValue);
  return { ok: true, code: rule.code, discountPkr, rule };
}

export function couponErrorMessage(check: Extract<CouponCheck, { ok: false }>) {
  switch (check.reason) {
    case "invalid": return "That coupon code isn’t valid.";
    case "expired": return "That coupon has expired.";
    case "usage-limit": return "That coupon has reached its use limit.";
    case "minimum-spend": return `Add ${formatPkr(check.remainingPkr)} more to use this coupon.`;
  }
}

function formatPkr(amount: number) {
  return `Rs. ${Math.round(amount).toLocaleString("en-PK")}`;
}