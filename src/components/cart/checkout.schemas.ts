import { z } from "zod";

export const provinces = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu and Kashmir",
] as const;

export const cityProvince: Record<string, string> = {
  Karachi: "Sindh", Hyderabad: "Sindh", Lahore: "Punjab", Rawalpindi: "Punjab", Faisalabad: "Punjab",
  Multan: "Punjab", Sialkot: "Punjab", Islamabad: "Islamabad Capital Territory",
  Peshawar: "Khyber Pakhtunkhwa", Quetta: "Balochistan",
};

function checkCity(address: { city: string; province: string }, context: z.RefinementCtx) {
  if (address.city && cityProvince[address.city] !== address.province) {
    context.addIssue({ code: "custom", path: ["shippingAddress", "city"], message: "Choose a delivery city in this province." });
  }
}

export function normalizePakistanPhone(value: string) {
  return value.replace(/[\s()-]/g, "");
}

export function isValidPakistanPhone(value: string) {
  const normalized = normalizePakistanPhone(value);
  // Accept 03XXXXXXXXX (11 digits) or +923XXXXXXXXX
  return /^(?:\+92|0)3\d{9}$/.test(normalized);
}

/** Allow only digits and common phone formatting characters while typing. */
export function sanitizePhoneInput(value: string) {
  return value.replace(/[^\d+\s()-]/g, "").slice(0, 16);
}

/** Digits only, max 5 for Pakistani postal codes. */
export function sanitizePostalCodeInput(value: string) {
  return value.replace(/\D/g, "").slice(0, 5);
}

/** Letters, digits, spaces, hyphens, apostrophes, periods — typical name characters. */
export function sanitizeNameInput(value: string) {
  return value.replace(/[^a-zA-Z0-9\u00C0-\u024F\u0400-\u04FF\s'.-]/g, "").slice(0, 100);
}

/** Reasonable email character set while typing. */
export function sanitizeEmailInput(value: string) {
  return value.replace(/[^\w.@+-]/g, "").slice(0, 255);
}

const emailSchema = z.string().trim().max(255).refine(
  (value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
  "Enter a valid email address.",
);

export const pakistanPhoneSchema = z
  .string()
  .trim()
  .min(1, "Enter your mobile number.")
  .refine(isValidPakistanPhone, "Enter a Pakistani mobile number, such as 0300 1234567 (11 digits).");

export const addressSchema = z.object({
  line1: z.string().trim().min(5, "Enter your street address.").max(180),
  line2: z.string().trim().max(180),
  city: z.string().trim().min(2, "Choose or enter a city.").max(100),
  province: z.enum(provinces),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "Enter a 5-digit postal code."),
});

const billingAddressDraftSchema = z.object({
  line1: z.string().max(180),
  line2: z.string().max(180),
  city: z.string().max(100),
  province: z.string(),
  postalCode: z.string().max(10),
});

export const checkoutFormSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(100)
    .regex(
      /^[a-zA-Z0-9\u00C0-\u024F\u0400-\u04FF\s'.-]+$/,
      "Name can only contain letters, numbers, spaces, hyphens, and apostrophes.",
    ),
  email: emailSchema,
  phone: pakistanPhoneSchema,
  shippingAddress: addressSchema,
  billingSameAsShipping: z.boolean(),
  billingAddress: billingAddressDraftSchema,
  deliveryMethod: z.enum(["standard", "express"]),
  paymentMethod: z.enum(["cod", "easypaisa", "stripe", "cash_on_delivery"]),
  deliveryNotes: z.string().trim().max(500),
  orderNote: z.string().trim().max(500),
  termsAccepted: z
    .boolean()
    .refine((v) => v === true, { message: "Accept the order and return terms to continue." }),
}).superRefine((values, context) => {
  checkCity(values.shippingAddress, context);
  if (values.billingSameAsShipping) return;
  const billing = values.billingAddress;
  if (billing.line1.trim().length < 5) context.addIssue({ code: "custom", path: ["billingAddress", "line1"], message: "Enter your billing street address." });
  if (billing.city.trim().length < 2) context.addIssue({ code: "custom", path: ["billingAddress", "city"], message: "Enter your billing city." });
  if (!provinces.includes(billing.province as (typeof provinces)[number])) context.addIssue({ code: "custom", path: ["billingAddress", "province"], message: "Choose a province." });
  if (!/^\d{5}$/.test(billing.postalCode.trim())) context.addIssue({ code: "custom", path: ["billingAddress", "postalCode"], message: "Enter a 5-digit postal code." });
});

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

export const orderSubmissionSchema = z.object({
  idempotencyKey: z.string().uuid(),
  contact: z.object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(/^[a-zA-Z0-9\u00C0-\u024F\u0400-\u04FF\s'.-]+$/),
    email: emailSchema,
    phone: pakistanPhoneSchema,
  }),
  shippingAddress: addressSchema,
  billingSameAsShipping: z.boolean(),
  billingAddress: addressSchema.optional(),
  deliveryMethod: z.enum(["standard", "express"]),
  paymentMethod: z.enum(["cod", "easypaisa", "stripe", "cash_on_delivery"]),
  deliveryNotes: z.string().trim().max(500),
  orderNote: z.string().trim().max(500),
  couponCode: z.string().trim().max(200).optional().default(""),
  couponCodes: z.array(z.string().trim().max(40)).max(10).optional(),
  termsAccepted: z.literal(true),
  website: z.string().max(0),
  startedAt: z.number().int().positive(),
  items: z.array(z.object({
    bookId: z.string().min(1).max(120),
    format: z.enum(["paperback", "hardcover"]),
    quantity: z.number().int().min(1).max(99),
    priceAtAdd: z.number().finite().positive(),
  })).min(1).max(100),
}).superRefine((values, context) => {
  checkCity(values.shippingAddress, context);
  if (!values.billingSameAsShipping && !values.billingAddress) {
    context.addIssue({ code: "custom", path: ["billingAddress"], message: "Enter a billing address." });
  }
  const keys = values.items.map((item) => `${item.bookId}:${item.format}`);
  if (new Set(keys).size !== keys.length) {
    context.addIssue({ code: "custom", path: ["items"], message: "A book format can appear only once in the cart." });
  }
});

export type OrderSubmission = z.infer<typeof orderSubmissionSchema>;