/** Free standard delivery threshold in PKR */
export const FREE_SHIPPING_OVER = 3500;

/** Standard delivery charge (PKR) when under threshold */
export const STANDARD_SHIPPING = 250;

/** Express delivery charge (PKR) */
export const EXPRESS_SHIPPING = 500;

export const CURRENCY = "PKR";

export const formatPrice = (n: number) =>
  `Rs. ${Math.round(n).toLocaleString("en-PK")}`;

export const PAGE_SIZE = 24;

export const LANGUAGES = ["English", "Urdu", "French", "Spanish", "German"] as const;

/** Extra price (PKR) for the hardcover edition over the paperback. */
export const HARDCOVER_EXTRA = 600;
