export type PaymentMethodCode = "cod" | "easypaisa" | "stripe";

export type PaymentStatus = "pending" | "awaiting_payment" | "paid" | "failed" | "refunded";

export type InitiatePaymentInput = {
  orderNumber: string;
  orderId: string;
  totalPkr: number;
  currency?: string;
  customer: {
    name: string;
    email: string;
    phone: string;
  };
  returnUrl?: string;
};

export type InitiatePaymentResult =
  | {
      ok: true;
      method: PaymentMethodCode;
      status: PaymentStatus;
      clientSecret?: string;
      redirectUrl?: string;
      reference?: string;
      message?: string;
    }
  | {
      ok: false;
      error: string;
      message: string;
    };
