/**
 * EasyPaisa payment initiation.
 *
 * Production: integrate with JazzCash/EasyPaisa merchant API (MA/OTC or mobile account).
 * Here we support:
 *  - Real credentials via env (EASYPAISA_STORE_ID, EASYPAISA_HASH_KEY, EASYPAISA_API_URL)
 *  - Sandbox/mock mode when credentials are missing (safe for local dev)
 */
import { createHash, randomBytes } from "node:crypto";
import type { InitiatePaymentInput, InitiatePaymentResult } from "./types";

function configured(): boolean {
  return Boolean(
    process.env.EASYPAISA_STORE_ID &&
      process.env.EASYPAISA_HASH_KEY &&
      process.env.EASYPAISA_API_URL,
  );
}

function buildHash(parts: string[], key: string): string {
  const raw = parts.join("") + key;
  return createHash("sha256").update(raw).digest("hex").toUpperCase();
}

export async function initiateEasypaisaPayment(
  input: InitiatePaymentInput,
): Promise<InitiatePaymentResult> {
  const amount = Math.round(input.totalPkr);
  if (amount < 1) {
    return { ok: false, error: "INVALID_AMOUNT", message: "Order total is too low for EasyPaisa." };
  }

  // --- Sandbox / mock when not configured ---
  if (!configured()) {
    const ref = `EP-MOCK-${input.orderNumber}-${randomBytes(3).toString("hex")}`;
    console.log(
      `[easypaisa:mock] Initiate payment for ${input.orderNumber} amount Rs.${amount} → ${ref}`,
    );
    return {
      ok: true,
      method: "easypaisa",
      status: "awaiting_payment",
      reference: ref,
      // In mock mode, client can "complete" via confirm endpoint
      message:
        "EasyPaisa sandbox mode: order created. Complete payment from account or use confirm endpoint.",
      redirectUrl: input.returnUrl
        ? `${input.returnUrl}${input.returnUrl.includes("?") ? "&" : "?"}ep_ref=${ref}&order=${input.orderNumber}`
        : undefined,
    };
  }

  // --- Production-shaped request (adapt to your EasyPaisa product docs) ---
  const storeId = process.env.EASYPAISA_STORE_ID!;
  const hashKey = process.env.EASYPAISA_HASH_KEY!;
  const apiUrl = process.env.EASYPAISA_API_URL!;
  const orderId = input.orderNumber;
  const timestamp = new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
  const hash = buildHash([storeId, orderId, String(amount), timestamp], hashKey);

  try {
    const res = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeId,
        orderId,
        transactionAmount: amount,
        transactionType: "MA", // mobile account — adjust per product
        mobileAccountNo: input.customer.phone.replace(/\D/g, "").slice(-11),
        emailAddress: input.customer.email,
        tokenExpiry: timestamp,
        hash,
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error("[easypaisa] API error", res.status, body);
      return {
        ok: false,
        error: "EASYPAISA_API",
        message: "EasyPaisa could not start the payment. Try another method.",
      };
    }

    const data = (await res.json()) as {
      responseCode?: string;
      transactionId?: string;
      transactionUrl?: string;
    };

    if (data.responseCode && data.responseCode !== "0000" && data.responseCode !== "00") {
      return {
        ok: false,
        error: "EASYPAISA_DECLINED",
        message: "EasyPaisa declined to start this payment.",
      };
    }

    return {
      ok: true,
      method: "easypaisa",
      status: "awaiting_payment",
      reference: data.transactionId || orderId,
      redirectUrl: data.transactionUrl,
      message: "Complete payment in EasyPaisa.",
    };
  } catch (err) {
    console.error("[easypaisa]", err);
    return {
      ok: false,
      error: "EASYPAISA_NETWORK",
      message: "Could not reach EasyPaisa. Please try again.",
    };
  }
}

/** Mark EasyPaisa payment complete (webhook or client confirm in sandbox). */
export function verifyEasypaisaCallback(params: {
  orderNumber: string;
  reference?: string;
  status?: string;
}): { paid: boolean; reference?: string } {
  // Production: verify signature from EasyPaisa IPN
  if (params.status === "paid" || params.status === "success" || !params.status) {
    return { paid: true, reference: params.reference };
  }
  return { paid: false, reference: params.reference };
}
