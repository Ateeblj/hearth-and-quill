import type { InitiatePaymentInput, InitiatePaymentResult } from "./types";

/** Cash on Delivery — no online capture; paid on delivery. */
export async function initiateCodPayment(
  input: InitiatePaymentInput,
): Promise<InitiatePaymentResult> {
  return {
    ok: true,
    method: "cod",
    status: "pending",
    reference: `COD-${input.orderNumber}`,
    message: "Pay in cash when your books arrive.",
  };
}
