import { initiateCodPayment } from "./cod";
import { initiateEasypaisaPayment } from "./easypaisa";
import { initiateStripePayment } from "./stripe";
import { PAYMENT_METHODS } from "./methods";
import type { InitiatePaymentInput, InitiatePaymentResult, PaymentMethodCode } from "./types";

export type { PaymentMethodCode, PaymentStatus, InitiatePaymentInput, InitiatePaymentResult } from "./types";
export { PAYMENT_METHODS } from "./methods";
export { initiateCodPayment } from "./cod";
export { initiateEasypaisaPayment, verifyEasypaisaCallback } from "./easypaisa";
export { initiateStripePayment, retrieveStripePaymentIntent, isStripeConfigured } from "./stripe";

export async function initiatePayment(
  method: PaymentMethodCode,
  input: InitiatePaymentInput,
): Promise<InitiatePaymentResult> {
  switch (method) {
    case "cod":
      return initiateCodPayment(input);
    case "easypaisa":
      return initiateEasypaisaPayment(input);
    case "stripe":
      return initiateStripePayment(input);
    default:
      return { ok: false, error: "UNKNOWN_METHOD", message: "Unsupported payment method." };
  }
}
