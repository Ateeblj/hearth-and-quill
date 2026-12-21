/**
 * Legacy payment provider labels used by checkout UI.
 * Real initiation lives in src/lib/payments/.
 */
import type { PaymentMethodCode } from "@/lib/payments";

export type PaymentMethodId = "cash_on_delivery" | "easypaisa" | "stripe" | "bank_transfer" | "mobile_wallet" | "hosted_card";

export type PaymentRequest = {
  orderNumber: string;
  totalPkr: number;
  phone: string;
};

export type PaymentResult = {
  status: "pending" | "awaiting_payment" | "paid";
  reference?: string;
};

export interface PaymentProvider {
  readonly id: PaymentMethodId;
  readonly label: string;
  readonly enabled: boolean;
  createPayment(request: PaymentRequest): Promise<PaymentResult>;
}

export const cashOnDeliveryProvider: PaymentProvider = {
  id: "cash_on_delivery",
  label: "Cash on Delivery",
  enabled: true,
  async createPayment(req) {
    return { status: "pending", reference: `COD-${req.orderNumber}` };
  },
};

export const easypaisaProvider: PaymentProvider = {
  id: "easypaisa",
  label: "EasyPaisa",
  enabled: true,
  async createPayment(req) {
    return { status: "awaiting_payment", reference: `EP-${req.orderNumber}` };
  },
};

export const stripeProvider: PaymentProvider = {
  id: "stripe",
  label: "Card (Stripe)",
  enabled: true,
  async createPayment(req) {
    return { status: "awaiting_payment", reference: `pi_${req.orderNumber}` };
  },
};

export const activePaymentProviders: readonly PaymentProvider[] = [
  cashOnDeliveryProvider,
  easypaisaProvider,
  stripeProvider,
];

/** Map form values to internal payment codes stored on Order. */
export function toPaymentCode(method: string): PaymentMethodCode {
  if (method === "cash_on_delivery" || method === "cod") return "cod";
  if (method === "easypaisa") return "easypaisa";
  if (method === "stripe" || method === "hosted_card") return "stripe";
  return "cod";
}

export function paymentLabel(code: string): string {
  switch (code) {
    case "cod":
    case "cash_on_delivery":
      return "Cash on Delivery";
    case "easypaisa":
      return "EasyPaisa";
    case "stripe":
      return "Card";
    default:
      return code;
  }
}
