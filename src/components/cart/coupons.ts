export type CouponRule = {
  code: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  minimumSpendPkr: number;
  maximumUses: number;
  usedCount?: number;
  expiresAt: string;
  active: boolean;
};

export type AppliedCouponBreakdown = {
  code: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  discountPkr: number;
};

export type CouponCheck =
  | { ok: true; code: string; discountPkr: number; rule: CouponRule }
  | { ok: false; reason: "invalid" | "expired" | "usage-limit" | "duplicate" | "database-error" }
  | { ok: false; reason: "minimum-spend"; minimumSpendPkr: number; remainingPkr: number };

export function evaluateCouponRule(
  rule: CouponRule | null | undefined,
  subtotalPkr: number,
  usedCount = rule?.usedCount ?? 0,
  now = new Date(),
): CouponCheck {
  if (!rule || !rule.active) return { ok: false, reason: "invalid" };
  if (rule.expiresAt && Date.parse(rule.expiresAt) <= now.getTime()) {
    return { ok: false, reason: "expired" };
  }
  if (usedCount >= rule.maximumUses) return { ok: false, reason: "usage-limit" };
  if (subtotalPkr < rule.minimumSpendPkr) {
    return {
      ok: false,
      reason: "minimum-spend",
      minimumSpendPkr: rule.minimumSpendPkr,
      remainingPkr: rule.minimumSpendPkr - subtotalPkr,
    };
  }

  const discountPkr =
    rule.discountType === "percent"
      ? Math.floor((subtotalPkr * rule.discountValue) / 100)
      : Math.min(subtotalPkr, rule.discountValue);

  return { ok: true, code: rule.code, discountPkr, rule };
}

/**
 * Stack multiple valid coupons:
 * - Deduplicates by code (case-insensitive)
 * - Applies percentage coupons first (compounded sequentially), then fixed amounts
 * - Never lets the total go below 0
 */
export function calculateStackedCoupons(
  rules: CouponRule[],
  subtotalPkr: number,
): { totalDiscountPkr: number; breakdown: AppliedCouponBreakdown[] } {
  const seen = new Set<string>();
  const unique: CouponRule[] = [];
  for (const r of rules) {
    const code = r.code.trim().toUpperCase();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    unique.push({ ...r, code });
  }

  const percentRules = unique.filter((r) => r.discountType === "percent");
  const fixedRules = unique.filter((r) => r.discountType === "fixed");

  let remaining = Math.max(0, subtotalPkr);
  const breakdown: AppliedCouponBreakdown[] = [];

  for (const r of percentRules) {
    const disc = Math.min(remaining, Math.floor((remaining * r.discountValue) / 100));
    remaining = Math.max(0, remaining - disc);
    breakdown.push({
      code: r.code,
      discountType: "percent",
      discountValue: r.discountValue,
      discountPkr: disc,
    });
  }

  for (const r of fixedRules) {
    const disc = Math.min(remaining, Math.max(0, Math.round(r.discountValue)));
    remaining = Math.max(0, remaining - disc);
    breakdown.push({
      code: r.code,
      discountType: "fixed",
      discountValue: r.discountValue,
      discountPkr: disc,
    });
  }

  return {
    totalDiscountPkr: Math.max(0, subtotalPkr - remaining),
    breakdown,
  };
}

export function couponErrorMessage(check: Extract<CouponCheck, { ok: false }>) {
  switch (check.reason) {
    case "invalid":
      return "That coupon code isn’t valid.";
    case "expired":
      return "That coupon has expired.";
    case "usage-limit":
      return "That coupon has reached its use limit.";
    case "duplicate":
      return "That coupon is already applied.";
    case "database-error":
      return "Could not verify coupons right now. Please try again.";
    case "minimum-spend":
      return `Add ${formatPkr(check.remainingPkr)} more to use this coupon.`;
  }
}

function formatPkr(amount: number) {
  return `Rs. ${Math.round(amount).toLocaleString("en-PK")}`;
}
